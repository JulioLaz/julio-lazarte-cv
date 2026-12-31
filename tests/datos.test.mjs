// Pruebas de datos corruptos y de contrato. Uso: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import ts from 'typescript';

const fuente = fs.readFileSync('src/app/datos/cv.model.ts', 'utf8');
const js = ts.transpileModule(fuente, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { normalizarCv, urlSegura, rutaLocal } = await import('data:text/javascript,' + encodeURIComponent(js));
const real = JSON.parse(fs.readFileSync('src/assets/cv.json', 'utf8'));

function validar(contenido) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cv-')), 'cv.json');
  fs.writeFileSync(f, contenido);
  return spawnSync(process.execPath, ['scripts/validar-cv.mjs', f], { encoding: 'utf8' });
}

test('01 raíz que no es un objeto: devuelve un CV vacío utilizable', () => {
  for (const x of [null, undefined, 7, 'x', [], true]) {
    const cv = normalizarCv(x);
    assert.equal(cv.proyectos.length, 0);
    assert.equal(cv.persona.apellido, 'Lazarte');
  }
});
test('02 secciones con tipo equivocado quedan vacías', () => {
  assert.deepEqual(normalizarCv({ proyectos: 'hola', experiencia: {}, cursos: 4 }).proyectos, []);
});
test('03 filas nulas o sin nombre se descartan sin afectar al resto', () => {
  const r = normalizarCv({ proyectos: [null, 3, {}, { id: 1, proyectos: '  ' }, { id: 2, proyectos: 'Bueno' }] }).proyectos;
  assert.deepEqual(r.map((p) => p.nombre), ['Bueno']);
});
test('04 ids repetidos o ausentes: todos quedan únicos', () => {
  const r = normalizarCv({ proyectos: [{ id: 1, proyectos: 'a' }, { id: 1, proyectos: 'b' }, { proyectos: 'c' }, { id: -1, proyectos: 'd' }] }).proyectos;
  assert.equal(new Set(r.map((p) => p.id)).size, 4);
});
test('05 URL javascript:, data: o mal escrita nunca llega a un enlace', () => {
  for (const u of ['javascript:alert(1)', 'data:text/html,x', 'www.sin-protocolo.com', '', null, {}]) assert.equal(urlSegura(u), '');
  assert.equal(urlSegura(' https://a.com '), 'https://a.com');
});
test('06 la portada de un video solo puede ser un archivo propio de assets', () => {
  assert.equal(rutaLocal('assets/proyectos/a.webp'), 'assets/proyectos/a.webp');
  for (const x of ['https://otro.com/a.webp', 'assets/../secreto.webp', '/assets/a.webp', 'javascript:1', null]) assert.equal(rutaLocal(x), '', String(x));
});
test('07 fechas imposibles: se omite el inicio, no se inventa', () => {
  const [e] = normalizarCv({ educacion: [{ titlee: 'x', starte: '2020', ende: '2007' }] }).educacion;
  assert.deepEqual([e.inicio, e.fin], [null, 2007]);
});
test('08 la edad y la fecha de nacimiento no se publican', () => {
  for (const f of ['src/assets/cv.json', 'src/assets/cv_reducido.json', 'src/app/app.component.html', 'src/app/app.component.ts'])
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\bedad\b|1978-02-16/i, f);
});
test('09 el validador frena JSON truncado, secciones vacías y URL inválidas, y acepta el real', () => {
  assert.equal(validar('{"persona": [').status, 1);
  assert.match(validar(JSON.stringify({ ...real, proyectos: [] })).stderr, /proyectos/);
  assert.match(validar(JSON.stringify({ ...real, proyectos: [{ id: 1, proyectos: 'a', app: 'javascript:1' }] })).stderr, /app/);
  assert.equal(validar(JSON.stringify(real)).status, 0);
});
test('10 contrato: ningún registro del cv.json real se pierde al normalizar', () => {
  const cv = normalizarCv(real);
  const pares = { proyectos: 'proyectos', experiencia: 'experiencia', educacion: 'educacion', cursos: 'cursos', servicios: 'servicios', metricas: 'metricas', stack: 'stack', idiomas: 'idiomas' };
  for (const [a, b] of Object.entries(pares)) assert.equal(cv[b].length, real[a].length, a);
});
