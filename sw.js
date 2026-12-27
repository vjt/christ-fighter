// The worker of who plays without a network (src/app/offline.js): he has pressed a button, all the files of the game are in a cache of his browser, and this gives them out of it. Who has not pressed it has no worker.
// It stands between him and the game at every visit, so it does as little as it can. The page is asked from the server first, as without it: only the page can be old. What it names, under b/ and m/, never changes at its
// address, so what is here of it is good. Nothing else passes through here: not the board, nor what counts the matches.
// A wrong one could show an old game, or none, to all who have it, and no new page would cure it, because the page comes through here. But at every visit the browser asks the server for this file by itself, and not through it.
// So: ON = false, and a release. On each device, at its next visit, it throws away what was kept and itself; and no page has the button any more (tools/deploy.sh and tools/release/pack.sh read that line).
// The file must stay where it is then: if it is not there, the old one is kept.
const ON = true;

const HOME = new URL(self.registration.scope), CACHE = `christ-fighter ${HOME.pathname}`; // more than one copy of the game may be on a site, each in its folder: the name is in offline.js too
const WAIT = 5000; // milliseconds: who has all of the game does not stand before an empty page for a line that does not answer
const kept = (url) => caches.match(url, { cacheName: CACHE });

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(ON ? self.clients.claim() : caches.delete(CACHE).then(() => self.registration.unregister())));

// The page: that of the server; the one that is here if the server cannot be reached, is silent or is broken. A server that sends elsewhere is obeyed.
async function page(request) {
  const old = await kept(HOME.href), asked = fetch(request);
  if (!old) return asked;
  const late = new Promise((r) => { setTimeout(r, WAIT, null); }), fresh = await Promise.race([asked, late]).catch(() => null);
  return fresh?.ok || fresh?.type === 'opaqueredirect' ? fresh : old;
}
// A file of the game. A picture that did not come may be asked for with something after its address (src/render/picture.js). Of a film Safari asks for a part, and plays nothing if it gets all of it.
async function file(request, { origin, pathname }) {
  const here = await kept(origin + pathname); if (!here) return fetch(request);
  const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '') ?? []; if (!from) return here;
  const all = await here.blob(), end = Math.min(to ? Number(to) + 1 : Infinity, all.size), type = here.headers.get('content-type');
  if (Number(from) >= end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.size}` } });
  return new Response(all.slice(Number(from), end), { status: 206, headers: { 'Content-Type': type, 'Content-Length': String(end - from), 'Content-Range': `bytes ${from}-${end - 1}/${all.size}`, 'Accept-Ranges': 'bytes' } });
}
if (ON) self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url); if (request.method !== 'GET' || url.origin !== HOME.origin || !url.pathname.startsWith(HOME.pathname)) return;
  const path = url.pathname.slice(HOME.pathname.length);
  if (/^[bm]\//.test(path)) e.respondWith(file(request, url)); else if (request.mode === 'navigate' && ['', 'index.html'].includes(path)) e.respondWith(page(request));
});
