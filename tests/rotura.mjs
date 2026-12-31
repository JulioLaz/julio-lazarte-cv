// 20 intentos de romper la app compilada en un navegador real (los 10 de datos están en datos.test.mjs).
// Uso: npm run build && npm run test:rotura     Requiere Chrome o Edge (o CHROME_PATH).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { servir } from './servidor.mjs';

const ejecutable = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!ejecutable) throw new Error('No se encontró Chrome ni Edge; definí CHROME_PATH');
const cv = JSON.parse(fs.readFileSync('src/assets/cv.json', 'utf8'));
const PC = { width: 1280, height: 800 };
const MOVIL = { width: 375, height: 812, isMobile: true, hasTouch: true };
const { url, cerrar } = await servir();
const navegador = await puppeteer.launch({ executablePath: ejecutable, headless: true, args: ['--mute-audio'] });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const casos = [];
const caso = (nombre, opciones, fn) => casos.push({ nombre, fn: fn ?? opciones, o: fn ? opciones : {} });
const texto = (p) => p.evaluate(() => document.body.innerText);
const hidratada = (p) => p.waitForFunction(() => document.querySelector('[ng-version]') && !document.querySelector('[ngh]'), { timeout: 15000 });
/** Abre todo y baja hasta el final para que se pidan también las imágenes diferidas. */
async function recorrer(p) {
  await p.evaluate(async () => {
    document.querySelectorAll('details').forEach((d) => (d.open = true));
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await espera(500);
}
const clicTexto = (p, sel, t) => p.evaluate((s, x) => [...document.querySelectorAll(s)].find((e) => e.textContent.includes(x)).click(), sel, t);

caso('11 JavaScript desactivado: CV completo, todos los proyectos y contacto', { js: false }, async (p) => {
  const r = await p.evaluate(() => ({ n: document.querySelectorAll('.proyecto').length, m: document.querySelectorAll('a[href^="mailto:"]').length }));
  assert.equal(r.n, cv.proyectos.length);
  assert.ok(r.m >= 2);
});
caso('12 falla la descarga del JavaScript', { bloquear: /\.js$/ }, async (p) => assert.match(await texto(p), /Cucher Mercados/));
caso('13 falla la hoja de estilos: el contenido sigue legible', { bloquear: /\.css$/ }, async (p) => assert.match(await texto(p), /Cucher Mercados/));
caso('14 fallan todas las imágenes: iniciales, ningún icono roto', { bloquear: /\.(webp|png)$/ }, async (p) => {
  await hidratada(p);
  await recorrer(p);
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('app-imagen img')].filter((i) => i.complete && !i.naturalWidth).length), 0);
  assert.ok(await p.evaluate(() => document.querySelectorAll('.iniciales').length) > 8, 'no se recorrieron las imágenes');
});
caso('15 todos los servidores externos caídos: cero peticiones externas', async (p, ctx) => {
  await hidratada(p);
  await recorrer(p);
  assert.ok(ctx.pedidas.filter((u) => u.includes('/assets/img/')).length > 8, 'no se recorrieron las imágenes');
  assert.deepEqual(ctx.pedidas.filter((u) => /^http/.test(u) && !u.startsWith(url)), []);
});
caso('16 /assets/cv.json inaccesible: la app no depende de esa petición', { bloquear: /cv\.json/ }, async (p, ctx) => {
  await hidratada(p);
  assert.equal(ctx.pedidas.filter((u) => u.includes('cv.json')).length, 0);
});
caso('17 se corta la red después de cargar: el archivo de proyectos y el menú funcionan', async (p) => {
  await hidratada(p);
  await p.setOfflineMode(true);
  await clicTexto(p, 'summary', 'proyectos más');
  assert.ok(await p.$('details.mas[open] .archivo li'));
  await p.click('.barra nav a[href="#trayectoria"]');
  await p.waitForFunction(() => Math.abs(document.getElementById('trayectoria').getBoundingClientRect().top) < 150, { timeout: 5000 });
});
caso('18 red de 50 kB/s con 400 ms de latencia: texto visible antes de 3 s', { red: { latency: 400, down: 50000 } }, async (p) => {
  const fcp = await p.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0].startTime);
  assert.ok(fcp < 3000, `FCP ${fcp}`);
});
caso('19 rutas antiguas /about y /carousel', async (p) => {
  for (const r of ['/about', '/carousel']) { await p.goto(url + r); await hidratada(p); assert.match(await texto(p), /Cucher Mercados/); }
});
caso('20 ruta inexistente, ruta hostil y ancla inexistente', async (p) => {
  for (const r of ['/no/existe', '/%E0%A4%A', '/<script>alert(1)</script>', '/#nada']) { await p.goto(url + r); assert.match(await texto(p), /Cucher Mercados/); }
});
caso('21 200 clics seguidos en los desplegables: sin duplicados ni errores', async (p) => {
  await hidratada(p);
  await p.evaluate(() => { const s = document.querySelectorAll('summary'); for (let i = 0; i < 200; i++) s[i % s.length].click(); });
  await espera(200);
  assert.equal((await p.$$('.proyecto')).length, cv.proyectos.length);
});
caso('22 clic antes de que Angular termine de cargar', async (p) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await clicTexto(p, 'summary', 'proyectos más');
  await hidratada(p);
  assert.ok(await p.$('details.mas[open]'));
});
caso('23 portapapeles denegado: muestra la dirección', async (p) => {
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denegado')) } }));
  await hidratada(p);
  await clicTexto(p, 'button', 'Copiar dirección');
  await p.waitForFunction((e) => document.querySelector('#contacto .nota').textContent.includes('No se pudo copiar') && document.querySelector('#contacto .nota').textContent.includes(e), {}, cv.persona[0].email);
});
caso('24 navegador sin síntesis de voz: carga igual y no ofrece audio', { antes: () => { delete window.speechSynthesis; Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } }, async (p) => {
  await hidratada(p);
  assert.ok(await p.$('.foto img'));
  assert.ok(!/escuchar|audio/i.test(await texto(p)));
});
caso('25 navegador sin IntersectionObserver', { antes: () => { delete window.IntersectionObserver; } }, async (p) => {
  await hidratada(p);
  await clicTexto(p, 'summary', 'proyectos más');
  assert.ok(await p.$('details.mas[open]'));
});
caso('26 25 pestañas a la vez', { vacia: true }, async () => {
  const c = await navegador.createBrowserContext();
  const r = await Promise.all(Array.from({ length: 25 }, async () => { const q = await c.newPage(); await q.goto(url, { timeout: 40000 }); return q.evaluate(() => document.querySelectorAll('.proyecto').length); }));
  await c.close();
  assert.ok(r.every((n) => n === cv.proyectos.length));
});
caso('27 pantallas de 320 a 1920 px: sin desplazamiento horizontal', async (p) => {
  for (const width of [320, 375, 760, 761, 1024, 1920]) {
    await p.setViewport({ width, height: 800 });
    const s = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(s <= 0, `${width}px se pasa por ${s}px`);
  }
});
caso('28 texto al 200 % en móvil: sin desborde horizontal', { vista: MOVIL }, async (p) => {
  await p.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  const s = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(s <= 0, `se pasa por ${s}px`);
});
caso('29 móvil: proyectos, CV y contacto a un toque, y botones de al menos 44 px', { vista: MOVIL }, async (p) => {
  await hidratada(p);
  const r = await p.evaluate(() => {
    const barra = [...document.querySelectorAll('.barra-movil a')];
    const chicos = [...document.querySelectorAll('button, .boton, .barra-movil a, .enlaces a, summary')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim());
    return { href: barra.map((a) => a.href), fijo: barra.every((a) => { const b = a.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), chicos };
  });
  assert.ok(r.fijo && r.href.some((h) => h.startsWith('mailto:')) && r.href.some((h) => h.endsWith('.pdf')) && r.href.some((h) => h.endsWith('#proyectos')));
  assert.deepEqual(r.chicos, []);
  await p.tap('.barra-movil a[href="#proyectos"]');
  await p.waitForFunction(() => { const t = document.getElementById('proyectos').getBoundingClientRect().top; return t > -80 && t < 150; }, { timeout: 5000 });
});
caso('30 contrato: siguen presentes todos los enlaces de proyectos y los PDF; ningún enlace inseguro', { js: false }, async (p) => {
  const hrefs = new Set(await p.evaluate(() => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href'))));
  const videos = new Set(await p.evaluate(() => [...document.querySelectorAll('video')].map((v) => v.getAttribute('src'))));
  const propio = (u) => u.replace('https://cv-lazarte-julio.web.app/', '');
  const esperados = cv.proyectos.flatMap((x) => [x.url_proyecto, x.url_presentacion, x.youtube, x.demo_caida ? '' : x.app]).filter(Boolean);
  assert.deepEqual(esperados.filter((h) => !hrefs.has(h) && !videos.has(propio(h))), []);
  const pdfs = ['assets/cv/CV_Julio_Lazarte_ES.pdf', 'assets/cv/CV_Julio_Lazarte_EN.pdf'];
  for (const f of pdfs) {
    assert.ok(hrefs.has(f), 'falta el enlace a ' + f);
    assert.equal(fs.readFileSync('dist/cv_json/' + f).subarray(0, 5).toString(), '%PDF-', f);
  }
  assert.ok([...hrefs].every((h) => /^(https?:|mailto:|#)/.test(h) || pdfs.includes(h)));
});

async function correr({ nombre, fn, o }) {
  const ctx = { pedidas: [], errores: [] };
  const contexto = await navegador.createBrowserContext();
  try {
    const p = await contexto.newPage();
    p.on('pageerror', (e) => ctx.errores.push(e.message));
    p.on('request', (r) => ctx.pedidas.push(r.url()));
    await p.setViewport(o.vista ?? PC);
    if (o.js === false) await p.setJavaScriptEnabled(false);
    if (o.antes) await p.evaluateOnNewDocument(o.antes);
    if (o.red) { const s = await p.createCDPSession(); await s.send('Network.enable'); await s.send('Network.emulateNetworkConditions', { offline: false, latency: o.red.latency, downloadThroughput: o.red.down, uploadThroughput: o.red.down }); }
    if (o.bloquear) { await p.setRequestInterception(true); p.on('request', (r) => (o.bloquear.test(r.url()) ? r.abort() : r.continue())); }
    if (!o.vacia) await p.goto(url, { waitUntil: 'load', timeout: 40000 });
    await fn(p, ctx);
    assert.deepEqual(ctx.errores, [], 'errores de JavaScript');
    console.log(`ok     ${nombre}`);
    return true;
  } catch (e) {
    console.log(`FALLA  ${nombre}\n       ${String(e.message).slice(0, 500)}`);
    return false;
  } finally {
    await contexto.close();
  }
}

// De a 4 en paralelo; la de 25 pestañas va sola para no alterar a las demás.
const pesados = casos.filter((c) => c.o.vacia);
const cola = casos.filter((c) => !c.o.vacia);
const resultados = [];
await Promise.all(Array.from({ length: 4 }, async () => { for (let c; (c = cola.shift()); ) resultados.push(await correr(c)); }));
for (const c of pesados) resultados.push(await correr(c));
await navegador.close();
cerrar();
const bien = resultados.filter(Boolean).length;
console.log(`\n${bien}/${resultados.length} superadas`);
process.exit(bien === resultados.length ? 0 : 1);
