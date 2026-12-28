// Descarga las imágenes de cv.json, las convierte a WebP y genera el mapa URL original -> archivo local.
// Uso: npm run imagenes   (solo procesa las nuevas; con -- --todo las rehace)
import fs from 'node:fs';
import crypto from 'node:crypto';
import sharp from 'sharp';

const DIR = 'src/assets/img';
const MAPA = 'src/app/datos/imagenes.json';
const CAMPOS = { imge: 160, img_curso: 480, imgurl: 96, img_proyecto: 640 };
const cv = JSON.parse(fs.readFileSync('src/assets/cv.json', 'utf8'));
const mapa = !process.argv.includes('--todo') && fs.existsSync(MAPA) ? JSON.parse(fs.readFileSync(MAPA, 'utf8')) : {};
fs.mkdirSync(DIR, { recursive: true });

const pedidos = new Map();
for (const seccion of Object.values(cv))
  for (const item of seccion)
    for (const [campo, ancho] of Object.entries(CAMPOS)) if (item[campo]) pedidos.set(item[campo], ancho);
for (const url of Object.keys(mapa)) if (!pedidos.has(url)) delete mapa[url];

// Wikimedia dejó de servir miniaturas de tamaño arbitrario: se pide el archivo original.
const original = (u) =>
  u.includes('upload.wikimedia.org') && u.includes('/thumb/')
    ? u.split('?')[0].replace('/thumb/', '/').replace(/\/[^/]+$/, '')
    : u;
// Logos que ya están en el repo y no hace falta pedir.
const EN_REPO = { 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/Linkedin.svg/300px-Linkedin.svg.png': 'src/assets/linkedin.png' };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function descargar(url) {
  if (EN_REPO[url]) return fs.readFileSync(EN_REPO[url]);
  for (let intento = 0; ; intento++) {
    const r = await fetch(original(url), { headers: { 'user-agent': 'cv-image-builder/1.0' }, signal: AbortSignal.timeout(30000) });
    // Imgur responde 200 con un cartel cuando la imagen fue borrada.
    if (r.status === 404 || r.status === 410 || r.url.endsWith('/removed.png')) return null;
    if (r.ok && /image/.test(r.headers.get('content-type') ?? '')) return Buffer.from(await r.arrayBuffer());
    if (r.status !== 429 || intento >= 4) throw new Error(`HTTP ${r.status}`);
    await espera(Math.min(15000, 1000 * (Number(r.headers.get('retry-after')) || 2 ** intento)));
  }
}

function guardar(buf, sufijo = '') {
  const nombre = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12) + sufijo + '.webp';
  fs.writeFileSync(`${DIR}/${nombre}`, buf);
  return `assets/img/${nombre}`;
}

/** Muchos GIF empiezan en negro: se usa como portada el cuadro con más contenido. */
async function mejorCuadro(buf, paginas) {
  let mejor = { page: 0, entropia: -1 };
  const n = Math.min(paginas, 12);
  for (let i = 0; i < n; i++) {
    const page = Math.floor((i * paginas) / n);
    const { entropy } = await sharp(buf, { page }).stats();
    if (entropy > mejor.entropia) mejor = { page, entropia: entropy };
  }
  return mejor.page;
}

const fallos = [];
const inexistentes = [];
async function procesar(url) {
  if (url in mapa) return;
  try {
    const buf = await descargar(url);
    if (!buf) {
      mapa[url] = null; // ya no existe: se muestran las iniciales sin volver a pedirla
      inexistentes.push(url);
      return;
    }
    const meta = await sharp(buf, { animated: true }).metadata();
    const { data, info } = await sharp(buf, meta.format === 'svg' ? { density: 200 } : { page: meta.pages > 1 ? await mejorCuadro(buf, meta.pages) : 0 })
      .resize({ width: pedidos.get(url), withoutEnlargement: true })
      .webp({ quality: 74 })
      .toBuffer({ resolveWithObject: true });
    const entrada = { src: guardar(data), w: info.width, h: info.height };
    if ((meta.pages ?? 1) > 1) {
      const anim = await sharp(buf, { animated: true })
        .resize({ width: Math.min(480, meta.width) })
        .webp({ quality: 45, effort: 4 })
        .toBuffer();
      entrada.anim = guardar(anim, '-anim');
    }
    mapa[url] = entrada;
  } catch (e) {
    fallos.push(`${e.message}  ${url}`);
  }
}

// En paralelo entre sitios, de a una dentro de Wikimedia para respetar su límite.
const urls = [...pedidos.keys()];
const wiki = urls.filter((u) => u.includes('wikimedia'));
const resto = urls.filter((u) => !u.includes('wikimedia'));
async function cola(lista, pausa = 0) {
  for (let u; (u = lista.shift()); ) {
    await procesar(u);
    if (pausa) await espera(pausa);
  }
}
await Promise.all([cola(wiki, 700), ...Array.from({ length: 4 }, () => cola(resto))]);

// Foto de portada: imagen fija para el primer render y animación aparte.
await sharp('src/assets/julio.gif').webp({ quality: 82 }).toFile(`${DIR}/julio.webp`);
await sharp('src/assets/julio.gif', { animated: true }).webp({ quality: 60, loop: 1 }).toFile(`${DIR}/julio-anim.webp`);

const ordenado = Object.fromEntries(Object.entries(mapa).sort(([a], [b]) => (a < b ? -1 : 1)));
// Archivos generados que ya nadie usa.
const usados = new Set(Object.values(mapa).filter(Boolean).flatMap((m) => [m.src, m.anim]).filter(Boolean).map((r) => r.split('/').pop()));
for (const f of fs.readdirSync(DIR)) if (/^[0-9a-f]{12}(-anim)?\.webp$/.test(f) && !usados.has(f)) fs.unlinkSync(`${DIR}/${f}`);
fs.writeFileSync(MAPA, JSON.stringify(ordenado, null, 1) + '\n');
console.log(`${Object.values(mapa).filter(Boolean).length}/${pedidos.size} imágenes listas`);
if (inexistentes.length) console.log('Ya no existen (se muestran las iniciales):\n  ' + inexistentes.join('\n  '));
if (fallos.length) console.log('Fallaron, volver a ejecutar (mientras tanto se usa la URL original):\n  ' + fallos.join('\n  '));
