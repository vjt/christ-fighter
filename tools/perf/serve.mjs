// The server of the measures: what tools/serve.mjs gives, the way the published game gets it. HTTP/2 over TLS, text compressed, everything
// kept by the browser but the page. So the order and the number of round trips on a slow line are those of a player, not of a test.
import fs from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import os from 'node:os';
import path from 'node:path';
import { createHash, X509Certificate } from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { pipeline, Readable } from 'node:stream';
import { modulesOf } from '../modules.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.m4a': 'audio/mp4',
  '.glb': 'model/gltf-binary',
};
const TEXT = new Set(['.html', '.js', '.css', '.json', '.webmanifest']);

// A body goes out in pieces, each when the one before has left us: so files that are on their way together share the line, and one that the browser gives up leaves it, as with the published
// game. Given to node whole, all of a file is on the wire at once, and what is asked for after it waits behind it, given up or not (measured against the live server: giveup.mjs).
const PIECE = 16_384;
function* pieces(body) { for (let i = 0; i < body.length; i += PIECE) yield body.subarray(i, i + PIECE); }
const send = (res, body) => { pipeline(Readable.from(pieces(body), { objectMode: false, highWaterMark: PIECE }), res, () => { /* the browser has given it up */ }); };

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
// `secure: false`: HTTP/1.1 without a certificate, for what is asked of the browser's cache: with a certificate made here it keeps less than it does for a real one.
// Returns { url, protocol, close(), name(on) }: with name(true) the page names all its modules (rel=modulepreload), which it does not do yet: a trial of what that is worth.
export async function serve(root, { film = 0, secure = true, host = '127.0.0.1', port = 0 } = {}) {
  root = path.resolve(root);
  const kept = new Map(); // by file: { body, head }
  const standIn = path.join(root, 'test/browser/film.mp4'), page = path.join(root, 'index.html');
  let named = false;
  function read(file) {
    if (kept.has(file)) return kept.get(file);
    let body;
    try { body = fs.readFileSync(file); } catch {
      if (file !== path.join(root, 'assets/intro.mp4')) return null;
      body = fs.readFileSync(standIn); if (film > body.length) body = Buffer.concat([body, Buffer.alloc(film - body.length)]);
    }
    if (file === page && named) body = Buffer.from(String(body).replace('</head>', `${modulesOf(root, 'src/main.js').map((m) => `<link rel="modulepreload" href="${m}">`).join('\n')}\n</head>`));
    const ext = path.extname(file), head = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'max-age=2592000' };
    if (TEXT.has(ext) || (process.env.PACKS && ext === '.glb')) { body = zlib.gzipSync(body, { level: 6 }); head['content-encoding'] = 'gzip'; head.vary = 'Accept-Encoding'; } else head['accept-ranges'] = 'bytes';
    const one = { body, head }; if (ext !== '.html') kept.set(file, one); return one; // a page can be published anew while we serve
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
    if (!part || Number(part[1]) >= body.length) { res.writeHead(200, { ...head, 'content-length': body.length }); send(res, body); return; }
    const from = Number(part[1]), to = Math.min(part[2] ? Number(part[2]) : Infinity, body.length - 1);
    res.writeHead(206, { ...head, 'content-length': to - from + 1, 'content-range': `bytes ${from}-${to}/${body.length}` }); send(res, body.subarray(from, to + 1));
  }
  const tls = secure ? certificate() : null, server = tls ? http2.createSecureServer({ ...tls, allowHTTP1: true }, answer) : http.createServer(answer);
  await new Promise((r) => { server.listen(port, host, r); });
  const spki = tls ? createHash('sha256').update(new X509Certificate(tls.cert).publicKey.export({ type: 'spki', format: 'der' })).digest('base64') : null;
  return { spki, url: `${tls ? 'https' : 'http'}://127.0.0.1:${server.address().port}/`, protocol: tls ? 'h2' : 'http/1.1', name(on) { named = on; }, close: () => new Promise((r) => { server.close(r); server.closeAllConnections?.(); }) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(process.argv[2] || '.', { film: Number(process.argv[3] || 0) });
  console.log(s.url, s.protocol);
}
