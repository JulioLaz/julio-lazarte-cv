// Genera el CV en PDF (español e inglés) desde src/assets/cv.json. Uso: npm run pdf
// El inglés se toma de scripts/cv.en.json. El teléfono no está en el código: se lee de la variable
// CV_TELEFONO o de ../telefono.txt (fuera del repo).
// Salida: src/assets/cv/ (los que publica la web), o la carpeta que se pase como argumento.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ejecutable = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p));
if (!ejecutable) throw new Error('No se encontró Chrome ni Edge; definí CHROME_PATH');

const salida = path.resolve(process.argv[2] ?? 'src/assets/cv');
const telefono = (process.env.CV_TELEFONO ?? (fs.existsSync('../telefono.txt') ? fs.readFileSync('../telefono.txt', 'utf8') : '')).trim();
if (!telefono) console.warn('AVISO: sin teléfono (CV_TELEFONO o ../telefono.txt); los PDF salen sin él.');
const base = JSON.parse(fs.readFileSync('src/assets/cv.json', 'utf8'));
const en = JSON.parse(fs.readFileSync('scripts/cv.en.json', 'utf8'));

const WEB = 'https://cv-lazarte-julio.web.app/';
const TEXTOS = {
  es: { archivo: 'CV_Julio_Lazarte_ES', perfil: 'Perfil', experiencia: 'Experiencia', mas: 'Más experiencia', casos: 'Productos propios, de punta a punta', internos: 'Proyectos internos', ml: 'Ciencia de datos y machine learning', stack: 'Stack', formacion: 'Formación', idiomas: 'Idiomas', antes: 'Experiencia anterior', demo: 'Demo en vivo', video: 'Video', privado: 'En producción · acceso a pedido', web: 'CV web con videos', actual: 'actualidad', remoto: 'trabajo remoto' },
  en: { archivo: 'CV_Julio_Lazarte_EN', perfil: 'Profile', experiencia: 'Experience', mas: 'More experience', casos: 'End-to-end products I built', internos: 'Internal projects', ml: 'Data science & machine learning', stack: 'Skills', formacion: 'Education', idiomas: 'Languages', antes: 'Earlier experience', demo: 'Live demo', video: 'Video', privado: 'In production · access on request', web: 'Online CV with videos', actual: 'present', remoto: 'remote' },
};

/** Copia cv.json y le pone encima los textos en inglés, por id. */
function enIngles() {
  const d = structuredClone(base);
  Object.assign(d.persona[0], en.persona);
  for (const seccion of ['metricas', 'proyectos', 'experiencia', 'educacion', 'stack', 'idiomas'])
    for (const item of d[seccion]) {
      const t = en[seccion]?.[item.id];
      if (!t) continue;
      const { problema, hechos, prueba, ...resto } = t;
      Object.assign(item, resto);
      if (item.caso) Object.assign(item.caso, { problema, hechos, prueba });
    }
  return d;
}

const e = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const enlace = (url, texto) => `<a href="${e(url)}">${e(texto)}</a>`;
const periodo = (x, t) => {
  if (x.periodo) return x.periodo;
  const fin = /^(present|presente)$/i.test(x.ende ?? '') ? t.actual : x.ende;
  return !x.starte || Number(x.starte) > Number(x.ende) || x.starte === fin ? `${fin}` : `${x.starte} – ${fin}`;
};

function html(d, idioma) {
  const t = TEXTOS[idioma];
  const p = d.persona[0];
  const casos = d.proyectos.filter((x) => x.caso);
  const ml = d.proyectos.filter((x) => x.seleccion);
  const [actual, ...demas] = d.experiencia.filter((x) => !x.anterior);
  const antes = d.experiencia.filter((x) => x.anterior);
  const foto = idioma === 'es' ? `<img src="data:image/webp;base64,${fs.readFileSync('src/assets/img/julio-retrato.webp').toString('base64')}" alt="">` : '';

  const puesto = (x) => `<div class="puesto">
    <div class="fila"><h3>${e(x.cargoe)}</h3><span>${e(periodo(x, t))}</span></div>
    <p class="donde">${e(x.nombree)}${x.citye ? ' · ' + e(x.citye) : ''}</p>
    ${x.logros?.length ? `<ul>${x.logros.map((l) => `<li>${e(l)}</li>`).join('')}</ul>` : `<p>${e(x.descripcione)}</p>`}
  </div>`;

  return `<!doctype html><html lang="${idioma}"><head><meta charset="utf-8"><title>Julio Lazarte – CV</title><style>
  @page { size: A4; margin: 11mm 13mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font: 9.4pt/1.42 'Segoe UI', sans-serif; color: #10252b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  a { color: #12653a; text-decoration: none; }
  ul { list-style: none; }
  li { position: relative; padding-left: 9pt; }
  li::before { content: ''; position: absolute; left: 0; top: .6em; width: 3.5pt; height: 3.5pt; background: #57c57e; }
  header { display: flex; gap: 14pt; align-items: center; background: #0f2e38; color: #fff; border-radius: 8pt; padding: 13pt 16pt; }
  header > div { flex: 1; }
  header img { width: 82pt; height: 82pt; border-radius: 8pt; }
  h1 { font-size: 21pt; line-height: 1.1; letter-spacing: -.02em; }
  .rol { color: #57c57e; font-weight: 600; font-size: 11pt; }
  .titular { font-size: 11pt; margin: 4pt 0 6pt; }
  .contacto { font-size: 8.6pt; color: #c8dbd7; }
  .contacto a { color: #fff; }
  .metricas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10pt; margin-top: 9pt; }
  .metricas div { border-top: 2pt solid #57c57e; padding-top: 4pt; }
  .metricas strong { display: block; font-size: 15pt; line-height: 1.2; color: #12653a; }
  .metricas span { display: block; font-size: 8pt; line-height: 1.3; color: #4a6268; }
  h2 { font-size: 11.5pt; text-transform: uppercase; letter-spacing: .06em; border-bottom: 1pt solid #d5e1db; padding-bottom: 2pt; margin: 11pt 0 6pt; }
  h3 { font-size: 10.2pt; line-height: 1.3; }
  h4 { font-size: 9.4pt; margin: 5pt 0 3pt; }
  .fila { display: flex; justify-content: space-between; align-items: baseline; gap: 10pt; }
  .fila > span { font-size: 8.6pt; color: #4a6268; white-space: nowrap; }
  .donde, .gris { color: #4a6268; }
  .puesto, .caso, .item { break-inside: avoid; }
  .puesto + .puesto { margin-top: 7pt; }
  .internos { display: grid; grid-template-columns: 1fr 1fr; gap: 5pt 12pt; }
  .internos p { font-size: 8.8pt; line-height: 1.38; }
  .caso + .caso { margin-top: 7pt; }
  .caso .problema { color: #12653a; font-weight: 600; }
  .pie-caso { font-size: 8.4pt; color: #4a6268; }
  .pagina { break-before: page; }
  .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16pt; }
  .item { margin-bottom: 5pt; }
  .grupo { margin-bottom: 4pt; }
</style></head><body>
  <header>
    <div>
      <h1>${e(p.nombre)} ${e(p.apellido)}</h1>
      <p class="rol">${e(p.title)}</p>
      <p class="titular">${e(p.titular)}</p>
      <p class="contacto">${e(p.city)} · ${t.remoto}${telefono ? ' · ' + e(telefono) : ''} · ${enlace('mailto:' + p.email, p.email)}<br>
      ${enlace('https://www.linkedin.com/in/juliodatascientist', 'linkedin.com/in/juliodatascientist')} · ${enlace('https://github.com/JulioLaz', 'github.com/JulioLaz')} · ${enlace(WEB, 'cv-lazarte-julio.web.app')}</p>
    </div>
    ${foto}
  </header>
  <div class="metricas">${d.metricas.map((m) => `<div><strong>${e(m.valor)}</strong><span>${e(m.texto)}</span></div>`).join('')}</div>

  <h2>${t.perfil}</h2>
  ${p.about_me.split('\n').map((x) => `<p>${e(x)}</p>`).join('')}

  <h2>${t.experiencia}</h2>
  ${puesto(actual)}
  <h4>${t.internos}</h4>
  <div class="internos">${actual.internos.map((i) => `<p><strong>${e(i.titulo)}.</strong> ${e(i.texto)}</p>`).join('')}</div>

  <section>
    <h2>${t.casos}</h2>
    ${casos.map((x) => `<div class="caso">
      <div class="fila"><h3>${e(x.proyectos)}</h3><span>${x.caso.privado ? t.privado : enlace(x.app, t.demo)} · ${enlace(x.youtube, t.video)}</span></div>
      <p class="problema">${e(x.caso.problema)}</p>
      <ul>${x.caso.hechos.slice(0, 2).map((h) => `<li>${e(h)}</li>`).join('')}</ul>
      <p class="pie-caso">${e(x.caso.prueba)} · ${x.caso.stack.map(e).join(', ')}</p>
    </div>`).join('')}

  </section>

  <section class="pagina">
    <h2 style="margin-top:0">${t.mas}</h2>
    ${demas.map(puesto).join('')}

    <h2>${t.ml}</h2>
    <div class="dos">${ml.map((x) => `<p class="item"><strong>${x.url_proyecto ? enlace(x.url_proyecto, x.proyectos) : e(x.proyectos)}.</strong> ${e(x.descripcion)}</p>`).join('')}</div>

    <h2>${t.stack}</h2>
    ${d.stack.map((g) => `<p class="grupo"><strong>${e(g.titulo)}:</strong> ${g.items.map(e).join(', ')}</p>`).join('')}
    <p class="grupo"><strong>${t.idiomas}:</strong> ${d.idiomas.map((i) => e(i.nombre)).join(' · ')}</p>

    <h2>${t.formacion}</h2>
    <div class="dos">${d.educacion.filter((x) => x.principal).map((x) => `<p class="item"><strong>${e(x.titlee)}</strong><br><span class="gris">${e(x.schoole)} · ${e(periodo(x, t))}</span></p>`).join('')}</div>

    <h2>${t.antes}</h2>
    <p class="gris">${antes.map((x) => `${e(x.cargoe)}, ${e(x.nombree)} (${e(periodo(x, t))})`).join(' · ')}</p>
  </section>
</body></html>`;
}

fs.mkdirSync(salida, { recursive: true });
const navegador = await puppeteer.launch({ executablePath: ejecutable, headless: true });
try {
  for (const [idioma, datos] of [['es', base], ['en', enIngles()]]) {
    const pagina = await navegador.newPage();
    await pagina.setContent(html(datos, idioma), { waitUntil: 'load' });
    const archivo = path.join(salida, TEXTOS[idioma].archivo + '.pdf');
    await pagina.pdf({ path: archivo, preferCSSPageSize: true, printBackground: true, tagged: true });
    console.log(archivo);
    await pagina.close();
  }
} finally {
  await navegador.close();
}
