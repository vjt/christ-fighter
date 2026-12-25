// Static server, zero dependencies. Usage: node tools/serve.mjs [port] [root]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || 8137);
const root = path.resolve(process.argv[3] || '.');

// The films are not in the repository: who has no copy of his own sees the stand-in of the tests.
const standIn = (file) => { const [, , ext] = /^assets\/(intro|endings\/\w+)\.(mp4|vtt)$/.exec(path.relative(root, file)) ?? []; return ext ? path.join(root, `test/browser/film.${ext}`) : file; }; // what is said in them too

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
};

const NOBODY = '{"ladder":{},"duel":{}}'; // the board of the scores, which has a server of its own (server/scores.mjs): here nobody is on it, and nobody goes

function send404(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
  res.end('not found');
}

const server = http.createServer((req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send404(res);
  }
  if (rel === '/scores') { res.writeHead(req.method === 'GET' ? 200 : 503, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(req.method === 'GET' ? NOBODY : ''); return; }
  if (rel.startsWith('/conta/')) { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); return; } // what counts the matches (src/app/count.js) has nothing behind it
  let file = path.resolve(root, '.' + rel);
  if (file !== root && !file.startsWith(root + path.sep)) return send404(res);
  fs.stat(file, (err, st) => {
    if (err) file = standIn(file);
    if (!err && st.isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (err2, data) => {
      if (err2) return send404(res);
      const head = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
      const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); // Safari asks for a film in parts, or plays none
      if (!part || Number(part[1]) >= data.length) { res.writeHead(200, head); res.end(data); return; }
      const from = Number(part[1]), to = Math.min(part[2] ? Number(part[2]) : Infinity, data.length - 1);
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${from}-${to}/${data.length}` });
      res.end(data.subarray(from, to + 1));
    });
  });
});

server.listen(port, '127.0.0.1');
