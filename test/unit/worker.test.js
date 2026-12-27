import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { shelf } from '../helpers/shelf.js';

const HOME = 'https://x.y/game/', NAME = 'christ-fighter /game/', SRC = fs.readFileSync('sw.js', 'utf8');
// sw.js as a browser runs it, in a folder of a site. `net(request)`: the server. `ask(path, more)`: what the page gets, or undefined if the worker leaves it to the browser.
async function worker({ net = () => { throw new TypeError('no network'); }, src = SRC, kept = {} } = {}) {
  const on = {}, has = shelf(), asked = [], timers = [], did = [], self = { registration: { scope: HOME, unregister: async () => did.push('unregister') }, clients: { claim: async () => did.push('claim') }, skipWaiting: () => did.push('skipWaiting'), addEventListener: (type, fn) => { on[type] = fn; } };
  if (Object.keys(kept).length) { const c = await has.caches.open(NAME); for (const [path, [body, type]] of Object.entries(kept)) await c.put(HOME + path, new Response(body, { headers: { 'content-type': type } })); }
  vm.runInNewContext(src, { self, caches: has.caches, URL, Response, Promise, Number, Math, String, Infinity, setTimeout: (fn, ms, ...a) => timers.push([ms, () => fn(...a)]), fetch: async (r) => { asked.push(r.url); return net(r); } });
  const waits = (type) => { let p; on[type]?.({ waitUntil: (x) => { p = x; } }); return p; };
  const ask = (path, { method = 'GET', mode = 'cors', headers = {} } = {}) => { let answer; const url = new URL(path, HOME).href; on.fetch?.({ request: { url, method, mode, headers: new Headers(headers) }, respondWith: (p) => { answer = p; } }); return answer; };
  return { on, has, asked, timers, did, waits, ask };
}
const PAGE = { '': ['the page that is here', 'text/html'], 'b/one/src/main.js': ['main', 'text/javascript'], 'm/22/film.mp4': ['0123456789', 'video/mp4'] }, visit = { mode: 'navigate' };
const ok = (body) => () => new Response(body);

test('the page is that of the server, always, if it answers', async () => { const w = await worker({ net: ok('the new one'), kept: PAGE }); for (const path of ['', '?from=chat', 'index.html']) assert.equal(await (await w.ask(path, visit)).text(), 'the new one'); assert.equal(w.asked.length, 3); });
test('and the one that is here if it does not: no network, an error, or silence for five seconds', async () => {
  for (const net of [undefined, () => new Response('', { status: 503 }), () => new Response('', { status: 404 })]) { const w = await worker({ net, kept: PAGE }); assert.equal(await (await w.ask('', visit)).text(), 'the page that is here'); }
  const w = await worker({ net: () => new Promise(() => {}), kept: PAGE }), page = w.ask('', visit); while (!w.timers.length) await new Promise((r) => { setImmediate(r); }); assert.equal(w.timers[0][0], 5000); w.timers[0][1](); assert.equal(await (await page).text(), 'the page that is here');
});
test('a server that sends elsewhere is obeyed; if not all is here yet, the page is only that of the server', async () => {
  const away = { ok: false, type: 'opaqueredirect' }, w = await worker({ net: () => away, kept: PAGE }); assert.equal(await w.ask('', visit), away);
  const half = await worker({ kept: { 'b/one/src/main.js': PAGE['b/one/src/main.js'] } }); await assert.rejects(half.ask('', visit), TypeError); assert.equal(half.timers.length, 0, 'and he waits for it as long as anybody');
});
test('a file of the game that is here is not asked for, also by the address of a second try; one that is not here is', async () => {
  const w = await worker({ net: ok('from the server'), kept: PAGE }), r = await w.ask('b/one/src/main.js'); assert.equal(await r.text(), 'main'); assert.equal(r.headers.get('content-type'), 'text/javascript'); assert.equal(await (await w.ask('b/one/src/main.js?2')).text(), 'main'); assert.deepEqual(w.asked, []);
  assert.equal(await (await w.ask('b/two/src/main.js')).text(), 'from the server'); assert.equal(await (await w.ask('m/99/new.glb')).text(), 'from the server'); assert.deepEqual(w.has.caches.log, Object.keys(PAGE).map((p) => HOME + p), 'and it keeps nothing by itself');
});
test('of a film the part that is asked for', async () => {
  const w = await worker({ kept: PAGE }), part = async (range) => { const r = await w.ask('m/22/film.mp4', { headers: { range } }); return [r.status, await r.text(), r.headers.get('content-range'), r.headers.get('content-length'), r.headers.get('content-type')]; };
  assert.deepEqual(await part('bytes=0-1'), [206, '01', 'bytes 0-1/10', '2', 'video/mp4']); assert.deepEqual(await part('bytes=4-'), [206, '456789', 'bytes 4-9/10', '6', 'video/mp4']); assert.deepEqual(await part('bytes=8-99'), [206, '89', 'bytes 8-9/10', '2', 'video/mp4']);
  assert.deepEqual((await part('bytes=10-')).slice(0, 3), [416, '', 'bytes */10']); assert.deepEqual((await part('bytes=-3')).slice(0, 2), [200, '0123456789'], 'what it does not know how to cut it gives whole');
});
test('nothing else passes through it: the board, what counts, what is sent, the page when the game asks whether it is new, other pages, other sites', async () => {
  const w = await worker({ net: ok('x'), kept: PAGE });
  for (const [path, more] of [['scores/abc'], ['scores/abc', { method: 'POST' }], ['conta/apre'], ['b/one/src/main.js', { method: 'HEAD' }], [''], ['icon.png'], ['manifest.webmanifest'], ['sw.js'], ['other.html', visit], ['../', visit], ['../b/one/src/main.js'], ['https://z.y/b/one/src/main.js']]) assert.equal(w.ask(path, more), undefined, path);
  assert.deepEqual(w.asked, []);
});
test('a new one takes the place of the old one at once', async () => { const w = await worker({ kept: PAGE }); w.waits('install'); await w.waits('activate'); assert.deepEqual(w.did, ['skipWaiting', 'claim']); assert.deepEqual(w.has.caches.names(), [NAME]); });
test('ON = false: it throws away what was kept, and itself, and nothing passes through it', async () => {
  const off = SRC.replace('const ON = true;', 'const ON = false;'); assert.notEqual(off, SRC); const w = await worker({ src: off, kept: PAGE, net: ok('x') }); (await w.has.caches.open('of another')).put(HOME, new Response('his'));
  w.waits('install'); await w.waits('activate'); assert.deepEqual(w.did, ['skipWaiting', 'unregister']); assert.deepEqual(w.has.caches.names(), ['of another']); assert.equal(w.on.fetch, undefined);
});
