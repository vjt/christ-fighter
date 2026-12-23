// Static server, zero dependencies. Usage: node tools/serve.mjs [port] [root]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || 8137);
const root = path.resolve(process.argv[3] || '.');

// The films are not in the repository: who has no copy of his own sees the stand-in of the tests.
const STAND_IN = path.join(root, 'test/browser/film.mp4'), isFilm = (file) => /^assets\/(intro|endings\/\w+)\.mp4$/.test(path.relative(root, file));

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
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
};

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
  let file = path.resolve(root, '.' + rel);
  if (file !== root && !file.startsWith(root + path.sep)) return send404(res);
  fs.stat(file, (err, st) => {
    if (err && isFilm(file)) file = STAND_IN;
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
