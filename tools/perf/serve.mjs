// The server of the measures: what tools/serve.mjs gives, the way the published game gets it. HTTP/2 over TLS, text compressed, everything
// kept by the browser but the page. So the order and the number of round trips on a slow line are those of a player, not of a test.
import fs from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.m4a': 'audio/mp4',
  '.glb': 'model/gltf-binary',
};
const TEXT = new Set(['.html', '.js', '.css', '.json', '.webmanifest']);

// A certificate for 127.0.0.1 that lasts two days, made here: null where there is no openssl.
function certificate() {
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-cert-'));
    execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1',
      '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', `${dir}/key.pem`, '-out', `${dir}/cert.pem`], { stdio: 'ignore' });
    return { key: fs.readFileSync(`${dir}/key.pem`), cert: fs.readFileSync(`${dir}/cert.pem`) };
  } catch { return null; }
}

// `root`: what is served. `film`: how many bytes the film has where the game is published; the stand-in of the tests is made as long as that.
// Returns { url, protocol, close() }.
export async function serve(root, { film = 0 } = {}) {
  root = path.resolve(root);
  const kept = new Map(); // by file: { body, head }
  const standIn = path.join(root, 'test/browser/film.mp4');
  function read(file) {
    if (kept.has(file)) return kept.get(file);
    let body;
    try { body = fs.readFileSync(file); } catch {
      if (file !== path.join(root, 'assets/intro.mp4')) return null;
      body = fs.readFileSync(standIn); if (film > body.length) body = Buffer.concat([body, Buffer.alloc(film - body.length)]);
    }
    const ext = path.extname(file), head = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'max-age=2592000' };
    if (TEXT.has(ext)) { body = zlib.gzipSync(body, { level: 6 }); head['content-encoding'] = 'gzip'; head.vary = 'Accept-Encoding'; } else head['accept-ranges'] = 'bytes';
    const one = { body, head }; kept.set(file, one); return one;
  }
  function answer(req, res) {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(404); res.end(); return; }
    if (rel === '/blank') { res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-store' }); res.end('<!doctype html><title>blank</title>'); return; } // a page of this origin with nothing on it
    let file = path.resolve(root, `.${rel}`);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(404); res.end(); return; }
    if (rel.endsWith('/')) file = path.join(file, 'index.html');
    const one = read(file);
    if (!one) { res.writeHead(404, { 'cache-control': 'no-store' }); res.end(); return; }
    const { body, head } = one, part = head['accept-ranges'] && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (!part || Number(part[1]) >= body.length) { res.writeHead(200, { ...head, 'content-length': body.length }); res.end(body); return; }
    const from = Number(part[1]), to = Math.min(part[2] ? Number(part[2]) : Infinity, body.length - 1);
    res.writeHead(206, { ...head, 'content-length': to - from + 1, 'content-range': `bytes ${from}-${to}/${body.length}` }); res.end(body.subarray(from, to + 1));
  }
  const tls = certificate(), server = tls ? http2.createSecureServer({ ...tls, allowHTTP1: true }, answer) : http.createServer(answer);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return { url: `${tls ? 'https' : 'http'}://127.0.0.1:${server.address().port}/`, protocol: tls ? 'h2' : 'http/1.1', close: () => new Promise((r) => { server.close(r); server.closeAllConnections?.(); }) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(process.argv[2] || '.', { film: Number(process.argv[3] || 0) });
  console.log(s.url, s.protocol);
}
