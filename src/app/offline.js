import { T } from '../data/strings.js';
import { button, el } from './elements.js';
import { createPatient } from './patient.js';
import { createTries } from './tries.js';

// To play without a network: who asks for it on this page has all the files of the game brought into a cache of his browser, and sw.js, a worker that nobody else has, gives them out of it. It is not in the first page: main.js
// asks for it at the press that opens the page, and at every visit of who has the worker already: then what was broken off goes on by itself, and a new version comes.
// The page of the game says which build it is, and is put there last: if it is there, all that it names is there. Until then the one from before is, with its own files, and those go only after that.
// Of each file it is known before what is in it (tools/files.mjs): what is here by another address is not asked for again, and what is not what it should be is not kept.
export const WORDS = {
  title: 'GIOCA SENZA RETE',
  counts: 'Conto quanto pesa…',
  lost: 'Non risponde nessuno: senza rete non si scarica.',
  none: 'Ti porti via tutto il gioco, e meni anche in aereo, in galleria e in chiesa.',
  comes: 'Gioca pure, intanto. Se chiudi, poi riprende da qui.',
  newer: 'È uscita una versione nuova. Finché non è tutta qui, resta quella di prima.',
  waits: 'Non arriva niente. Ci riprova da solo, da dove era rimasto.',
  full: 'Qui non c’è posto. Fai largo e riprova.',
  cannot: 'Questo browser non lo sa fare.',
  ready: 'PRONTO. Stacca pure la rete, porco dio.',
  take: 'SCARICA', again: 'RIPROVA', away: 'BUTTA TUTTO', of: 'di',
  icon: 'iPhone: l’icona sulla Home ha una memoria sua. Per giocare da lì, scarica da lì.',
};
const STYLE = '.panel.offline p { max-width: var(--broad); text-wrap: balance; } .panel.offline .far { font-weight: 900; opacity: 1; }'; // it is in the page, and goes away with it
const LANES = 4; // files on their way at once
const BUILD = /name="sb-build" content="([^"]+)"/, VOICES = /name="sb-voices" content="([^"]+)\.json"/; // what a page says: which build it is, and the table of the voices that only the site has, beside which their list is
export const mb = (bytes) => (bytes / 1e6).toFixed(1).replace('.', ',');
const sum = (files) => files.reduce((n, f) => n + f.bytes, 0);
const filesIn = (list) => list.trim().split('\n').map((line) => { const [hash, bytes, path] = line.split(' '); return { hash, bytes: Number(bytes), path }; });
const hashOf = async (data) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
// What is kept is an answer of our own, which does not say from where it came: a module asks for the others beside that address, and this may be a copy of what was here by an older one.
const answer = (data, type) => new Response(data, { headers: { 'Content-Type': type, 'Content-Length': String(data.byteLength) } }), written = (text, type) => answer(new TextEncoder().encode(text), `${type}; charset=utf-8`);

// `free()`: whether the line is: nothing that a match waits for is on its way. `changed()`: the page is to be made again, if it is open. `home`: the address of the page of the game, without its name.
export function createOffline({ free = () => true, changed = () => {}, get = (...a) => fetch(...a), store = globalThis.caches, workers = navigator.serviceWorker, home = new URL('.', document.baseURI).href }) {
  const NAME = `christ-fighter ${new URL(home).pathname}`, at = (path) => home + path; // the name is in sw.js too
  let how = '', all = 0, came = 0, whole = false; // how it stands, one of WORDS, or '' until it is asked; the bytes of the version that is out, and those of the files that are here; whether a version is here, all of it
  let job = null, shown = null, mine = null; // what is being brought; what of the page says how far it is; the worker, if it was asked for on this page
  const say = (what) => { if (how !== what) { how = what; changed(); } };
  const kept = async (url) => { const r = await store.match(url, { cacheName: NAME }); return r ? r.text() : null; };
  const served = async (url, more) => { try { const r = await get(url, more); return r.ok ? await r.text() : null; } catch { return null; } };
  const page = async () => { const html = await served(home, { cache: 'reload' }); return html && BUILD.test(html) ? html : null; }; // the one that is out
  // Not for the worker of this page itself: WebKit does not say that it is there, if another one was thrown away before it (test/browser/offline.shared.js).
  const ours = async () => { const r = await workers.getRegistration(home); return r?.scope === home ? r : null; }; // in a folder of a site the worker of that site may answer
  const addresses = async (cache) => new Set((await cache.keys()).map(({ url }) => url));

  // All that this page needs: { files, lists }; null if a list did not come.
  async function planOf(html) {
    const names = [`b/${BUILD.exec(html)[1]}/files.txt`, ...(VOICES.test(html) ? [`${VOICES.exec(html)[1]}.txt`] : [])];
    const lists = await Promise.all(names.map(async (path) => [path, await kept(at(path)) ?? await served(at(path))])); if (lists.some(([, list]) => !list)) return null;
    return { lists, files: [...new Map(lists.flatMap(([, list]) => filesIn(list)).map((f) => [f.path, f])).values()] };
  }
  // What this version does not need goes.
  async function clean({ files, lists }) {
    const cache = await store.open(NAME), stays = new Set([home, ...[...files.map((f) => f.path), ...lists.map(([path]) => path)].map(at)]);
    for (const url of await addresses(cache)) if (!stays.has(url)) await cache.delete(url);
  }

  // `part`: how much is here of the files that are on their way, by address; `types`: what the server says that they are; `wrong`: those that came and were not what they should be; `lanes`: how many bring something;
  // `waiting`: which of them wait to ask again: if they all do, nothing comes.
  function begin() {
    const it = { part: new Map(), types: new Map(), wrong: new Set(), waiting: [], lanes: 0 }, { part, types, waiting } = it, tries = createTries(() => { for (const go of waiting.splice(0)) go(true); });
    const rest = () => new Promise((go) => { waiting.push(go); tries.failed(); }); // kept with true when it is time to ask again; with false, if it was given up
    const counted = async (url, more) => {
      const r = await get(url, more), from = r.body?.getReader(); types.set(url, r.headers.get('content-type') ?? ''); if (r.status !== 206) part.set(url, 0);
      return { ok: r.ok, status: r.status, body: from && { getReader: () => ({ read: async () => { const one = await from.read(); if (one.value) { part.set(url, part.get(url) + one.value.length); say('comes'); } return one; } }) } };
    };
    const patient = createPatient({ get: counted, free, broke: () => { const again = rest(); it.still(); return again; } }), clock = setInterval(patient.line, 250);
    return Object.assign(it, { tries, rest, patient, still() { if (waiting.length && waiting.length === it.lanes) say('waits'); }, end() { clearInterval(clock); patient.close(); tries.end(); for (const go of waiting.splice(0)) go(false); } });
  }
  const end = () => { const it = job; job = null; it?.end(); };
  // Brings what is missing of the version that is out, once. False: something did not come, and is to be asked for again.
  async function round(it) {
    const on = () => job === it, old = await kept(home), html = await page(), out = html ?? old, plan = out && await planOf(out); if (!on()) return true;
    whole = !!old; if (!plan) { say('waits'); return false; }
    all = sum(plan.files); if (out === old) { came = all; if (html) await clean(plan); if (on()) say('ready'); return true; }
    const cache = await store.open(NAME), here = await addresses(cache), twins = new Map(), left = plan.files.filter((f) => !here.has(at(f.path))); // `twins`: the address of what is here, by what is in it
    for (const url of here) if (/\/(files|voices)\.txt$/.test(url)) for (const f of filesIn(await kept(url) ?? '')) if (here.has(at(f.path))) twins.set(f.hash, at(f.path));
    for (const [path, list] of plan.lists) await cache.put(at(path), written(list, 'text/plain'));
    if (!on()) return true; came = all - sum(left); if (how !== 'waits') say('comes'); let stuck = false, got = false;
    const bring = async (f) => {
      const url = at(f.path), twin = twins.has(f.hash) ? await store.match(twins.get(f.hash), { cacheName: NAME }) : null;
      const data = twin ? await twin.arrayBuffer() : await it.patient.bring(url, undefined, it.wrong.has(url) ? { cache: 'reload' } : {}); if (!on()) return; // the browser may have a copy of its own that is wrong
      if (!data || await hashOf(data) !== f.hash) { it.part.delete(url); if (data) it.wrong.add(url); stuck = true; return; }
      await cache.put(url, answer(data, twin ? twin.headers.get('content-type') : it.types.get(url))); if (!on()) return;
      it.part.delete(url); came += f.bytes; got = true; if (!it.waiting.length) it.tries.end(); say('comes');
    };
    await Promise.all(Array.from({ length: LANES }, async () => { it.lanes += 1; while (on() && !stuck && left.length) await bring(left.shift()); it.lanes -= 1; if (on()) it.still(); })); if (!on()) return true;
    if (stuck) { if (!got) say('waits'); return false; }
    await cache.put(home, written(out, 'text/html')); whole = true; await clean(plan); await workers.ready; if (on()) say('ready'); return true;
  }
  async function go() {
    if (job) return; const it = job = begin();
    try { while (!(await round(it))) if (!(await it.rest())) return; if (job === it) end(); } catch (e) { if (job === it) { end(); say(e.name === 'QuotaExceededError' ? 'full' : 'cannot'); } }
  }
  async function count() {
    how = 'counts'; const html = await page(), plan = html && await planOf(html); if (job || how !== 'counts') return;
    all = sum(plan?.files ?? []); came = 0; whole = false; say(plan ? 'none' : 'lost');
  }
  // How it stands. Who has the worker has asked for all of it, once and for ever: what is missing comes.
  async function look() { if (how) return; how = 'counts'; try { if (await ours()) go(); else await count(); } catch { say('cannot'); } } // a private window may have caches that throw
  async function take() {
    came = 0; say('comes');
    // `none`: never out of the browser's own cache. sw.js comes with `max-age=14400`, which Cloudflare writes over our `no-cache`: a release that takes the worker away would wait for four hours.
    try { mine = await workers.register(at('sw.js'), { scope: home, updateViaCache: 'none' }); } catch { say('cannot'); return; }
    navigator.storage?.persist?.().catch(() => { /* the browser may throw it away when it wants room */ }); go();
  }
  async function away() { end(); how = 'counts'; changed(); await (mine ?? await ours())?.unregister(); mine = null; await store.delete(NAME); await count(); }
  const far = () => came + [...(job?.part.values() ?? [])].reduce((a, b) => a + b, 0);

  return {
    // At every visit of who may have the worker.
    async goOn() { if (await ours()) look(); },
    page(s, { open, showIosHint }) {
      look(); shown = null;
      const row = el('div', 'row'), back = button(T.back, () => open(null)), says = el('p', '', WORDS[how === 'comes' && whole ? 'newer' : how]); back.dataset.back = '1'; says.setAttribute('role', 'status');
      s.className += ' offline'; s.append(el('style', '', STYLE), el('h1', 'compact', WORDS.title), says);
      const comes = ['comes', 'waits'].includes(how), main = { none: [`${WORDS.take} (${mb(all)} MB)`, take], full: [WORDS.again, take], lost: [WORDS.again, () => { how = ''; changed(); }], waits: [WORDS.again, () => job.tries.now()] }[how], go = main && button(...main);
      if (comes) { const bar = Object.assign(document.createElement('progress'), { max: 1, value: 0 }), words = el('p', 'far'); bar.setAttribute('aria-label', WORDS.take); shown = { bar, words, said: '' }; s.append(bar, words); this.frame(); }
      if (how === 'ready') s.append(el('p', 'far', `${mb(all)} MB`));
      if (comes || how === 'ready' || how === 'full') row.append(button(WORDS.away, away));
      row.append(back); if (go) s.append(go); s.append(row); if (showIosHint && how !== 'cannot') s.append(el('p', 'hint', WORDS.icon));
      return go;
    },
    // At every frame, while the page is open.
    frame() {
      if (!shown || !all) return; const said = `${mb(Math.min(far(), all))} ${WORDS.of} ${mb(all)} MB`; if (said === shown.said) return;
      shown.said = shown.words.textContent = said; shown.bar.value = far() / all;
    },
  };
}
