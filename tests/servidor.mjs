// Sirve dist/cv_json como Firebase Hosting: gzip, caché y cualquier ruta desconocida -> index.html.
// Uso directo: node tests/servidor.mjs 4300
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.gif': 'image/gif', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.txt': 'text/plain' };

export function servir(puerto = 0, raiz = 'dist/cv_json') {
  const base = path.resolve(raiz);
  const memoria = new Map();
  const servidor = http.createServer((req, res) => {
    let f;
    try {
      f = path.join(base, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    } catch {
      f = base;
    }
    if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(base, 'index.html');
    if (!memoria.has(f)) memoria.set(f, { crudo: fs.readFileSync(f), gzip: /\.(html|js|css|json|svg|txt)$/.test(f) ? zlib.gzipSync(fs.readFileSync(f)) : null });
    const { crudo, gzip } = memoria.get(f);
    const comprimir = gzip && /gzip/.test(req.headers['accept-encoding'] ?? '');
    const h = { 'Content-Type': TIPOS[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=3600' };
    if (comprimir) h['Content-Encoding'] = 'gzip';
    res.writeHead(200, h).end(comprimir ? gzip : crudo);
  });
  return new Promise((ok) => servidor.listen(puerto, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${servidor.address().port}`, cerrar: () => { servidor.closeAllConnections(); servidor.close(); } })));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) servir(Number(process.argv[2] ?? 4300)).then((s) => console.log(s.url));
