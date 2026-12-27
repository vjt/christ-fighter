import { lineOf } from '../../tools/files.mjs';

// What a browser has for who plays without a network, as far as src/app/offline.js and sw.js ask it: the caches, and the workers. `room`: how many bytes fit in all of them.
export function shelf({ room = Infinity } = {}) {
  const all = new Map(), url = (what) => new Request(what, what.url ? {} : undefined).url, full = () => Object.assign(new Error('no room'), { name: 'QuotaExceededError' });
  const size = () => [...all.values()].flatMap((c) => [...c.values()]).reduce((n, one) => n + one.body.byteLength, 0);
  const copy = ({ body, headers }) => new Response(body, { headers });
  const cacheOf = (kept) => ({
    async match(what) { const one = kept.get(url(what)); return one && copy(one); },
    async put(what, r) { const body = await r.arrayBuffer(); if (size() + body.byteLength > caches.room) throw full(); kept.set(url(what), { body, headers: new Headers(r.headers) }); caches.log.push(url(what)); },
    async delete(what) { return kept.delete(url(what)); },
    async keys() { return [...kept.keys()].map((u) => new Request(u)); },
  });
  const caches = {
    room, log: [], // every address, as it was put there
    async match(what, { cacheName }) { const kept = all.get(cacheName); return kept && cacheOf(kept).match(what); },
    async open(name) { if (!all.has(name)) all.set(name, new Map()); return cacheOf(all.get(name)); },
    async delete(name) { return all.delete(name); },
    names: () => [...all.keys()], in: (name) => [...(all.get(name)?.keys() ?? [])].sort(), text: (name, u) => { const one = all.get(name)?.get(u); return one && new TextDecoder().decode(one.body); },
  };
  const workers = {
    asked: [], registration: null, refuses: false, get ready() { return workers.registration ? Promise.resolve(workers.registration) : new Promise(() => {}); },
    async register(file, how) { workers.asked.push([file, how]); if (workers.refuses) throw new TypeError('not here'); return (workers.registration ??= { scope: how.scope, async unregister() { workers.registration = null; return true; } }); },
    async getRegistration() { return workers.registration ?? undefined; },
  };
  return { caches, workers };
}

// The server of a game that is `HOME`. `out(build, files, voices)`: a version is out: { address after b/<build>/ or m/...: what is in it }. `asked`: what was asked for, by its address from the page.
export const HOME = 'https://x.y/game/';
export function server() {
  const files = new Map([['', '']]), s = {
    files, asked: [], net: true, refuses: () => false, breaks: () => 0, // `refuses(path)`: the answer is 503; `breaks(path)`: after how many bytes the net breaks off, 0 if it does not
    out(build, its, voices = null) {
      const put = (path, body) => { files.set(path, body); return lineOf(path, Buffer.from(body)); }, list = Object.entries(its).map(([f, body]) => put(f.startsWith('m/') ? f : `b/${build}/${f}`, body)); files.set(`b/${build}/files.txt`, `${list.join('\n')}\n`);
      if (voices) files.set(`${voices.at}/voices.txt`, `${Object.entries(voices.files).map(([f, body]) => put(f, body)).join('\n')}\n`);
      files.set('', `<meta name="sb-build" content="${build}">\n${voices ? `<meta name="sb-voices" content="${voices.at}/voices.json">\n` : ''}<meta name="sb-offline" content="yes">`);
    },
    async get(url, { headers = {}, signal, cache } = {}) {
      const path = url.slice(HOME.length), from = Number(/^bytes=(\d+)-$/.exec(headers.Range ?? '')?.[1] ?? 0); s.asked.push(`${path}${from ? ` from ${from}` : ''}${path && cache ? ` ${cache}` : ''}`);
      await null; if (!s.net) throw new TypeError('no network'); if (s.refuses(path)) return new Response('', { status: 503 }); if (!files.has(path)) return new Response('', { status: 404 });
      const all = new TextEncoder().encode(files.get(path)), body = all.slice(from), stop = s.breaks(path), type = path.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
      const flow = new ReadableStream({ start(c) { signal?.addEventListener('abort', () => c.error(new DOMException('', 'AbortError'))); if (stop && body.length > stop) { c.enqueue(body.slice(0, stop)); setImmediate(() => c.error(new TypeError('the net broke off'))); } else { c.enqueue(body); c.close(); } } }, { highWaterMark: 9 });
      return new Response(flow, { status: from ? 206 : 200, headers: { 'content-type': type } });
    },
  };
  return s;
}
