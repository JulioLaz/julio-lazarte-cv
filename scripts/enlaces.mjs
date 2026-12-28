// Comprueba los enlaces de cv.json. Uso: npm run enlaces
// Es informativo: algunos sitios bloquean a los robots, así que conviene abrir a mano lo que marque.
import fs from 'node:fs';

const cv = JSON.parse(fs.readFileSync('src/assets/cv.json', 'utf8'));
const lista = [];
for (const [seccion, items] of Object.entries(cv))
  for (const x of items)
    for (const c of ['url', 'url_proyecto', 'url_presentacion', 'youtube', 'app'])
      if (x[c]) lista.push({ donde: `${seccion}: ${x.proyectos ?? x.titlee}`, url: x[c], marcado: c === 'app' ? x.demo_caida === true : c === 'url' && x.enlace_caido === true });

async function estado(url) {
  const video = /youtu\.be\/([\w-]+)|[?&]v=([\w-]+)/.exec(url);
  const destino = video ? `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${video[1] ?? video[2]}` : url;
  try {
    // 60 s: las demos gratuitas de Render tardan en despertar.
    return (await fetch(destino, { headers: { 'user-agent': 'Mozilla/5.0' }, redirect: 'manual', signal: AbortSignal.timeout(60000) })).status;
  } catch (e) {
    return e.name;
  }
}

let malos = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let x; (x = lista.shift()); ) {
    const s = await estado(x.url);
    const ok = typeof s === 'number' && s < 400;
    if (ok && x.marcado) console.log(`RECUPERADO  ${x.donde}: ya se puede quitar la marca de enlace caído`);
    if (!ok) { malos++; console.log(`${String(s).padEnd(12)}${x.donde}${x.marcado ? ' (ya marcado)' : ''}\n            ${x.url}`); }
  }
}));
console.log(`${malos} enlaces para revisar`);
