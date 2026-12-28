// Revisa cv.json antes de compilar. Un error detiene la compilación; un aviso solo se informa.
import fs from 'node:fs';

const archivo = process.argv[2] ?? 'src/assets/cv.json';
const OBLIGATORIO = {
  persona: 'nombre', servicios: 'titulo', proyectos: 'proyectos', experiencia: 'cargoe', educacion: 'titlee',
  cursos: 'cursos', hard_andsskills: 'nombre', skill_social: 'nombre', idiomas: 'nombre', frases: 'frases',
};
const CAMPOS_URL = ['imge', 'img_curso', 'imgurl', 'img_proyecto', 'url', 'url_proyecto', 'url_presentacion', 'youtube', 'app'];
const errores = [];
const avisos = [];

function esUrl(v) {
  try {
    return /^https?:$/.test(new URL(v).protocol);
  } catch {
    return false;
  }
}

let cv;
try {
  cv = JSON.parse(fs.readFileSync(archivo, 'utf8'));
} catch (e) {
  console.error(`ERROR ${archivo}: ${e.message}`);
  process.exit(1);
}

for (const [seccion, campo] of Object.entries(OBLIGATORIO)) {
  const lista = cv?.[seccion];
  if (!Array.isArray(lista) || !lista.length) {
    errores.push(`falta la sección "${seccion}" o está vacía`);
    continue;
  }
  const ids = new Set();
  lista.forEach((x, i) => {
    const donde = `${seccion}[${i}] ${x?.[campo] ?? ''}`.trim();
    if (typeof x !== 'object' || x === null) {
      errores.push(`${donde}: no es un objeto`);
      return;
    }
    if (typeof x[campo] !== 'string' || !x[campo].trim()) errores.push(`${donde}: falta "${campo}"`);
    if (ids.has(x.id)) avisos.push(`${donde}: id ${x.id} repetido`);
    ids.add(x.id);
    for (const c of CAMPOS_URL) if (x[c] && !esUrl(x[c])) errores.push(`${donde}: "${c}" no es una URL http(s)`);
    if ('porcentaje' in x && !(Number(x.porcentaje) >= 0 && Number(x.porcentaje) <= 100)) errores.push(`${donde}: porcentaje fuera de 0-100`);
    if (Number(x.starte) > Number(x.ende)) avisos.push(`${donde}: empieza en ${x.starte} y termina en ${x.ende}`);
    if (x.estadoe === 'Cursando' && Number(x.ende) < new Date().getFullYear()) avisos.push(`${donde}: figura "Cursando" pero terminó en ${x.ende}`);
  });
}

avisos.forEach((a) => console.warn('AVISO ' + a));
errores.forEach((e) => console.error('ERROR ' + e));
if (errores.length) process.exit(1);
console.log(`cv.json válido (${avisos.length} avisos)`);
