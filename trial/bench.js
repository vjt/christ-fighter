// The measuring page: one touch, and about a minute later the few numbers that say how this device runs a fight, painted and in 3D, with a button that copies them.
// It measures the game itself, not a copy of its drawing. For each of the two fights this page is loaded anew and becomes the page of the game (the site lets nobody
// show the game inside a frame): it takes what that page has in its head and in its body, then its script, and keeps one line of its own over it. The pages of the
// game are pressed one after the other, as a finger would, up to a fight of two computers that is always the same. What has been read so far lasts through those
// loads in the store of the tab. Whatever goes wrong is said by its step, and the page ends with what it has.
//   #seconds=<n>   how long each fight is looked at (the tests look for less)
import { parseFlags } from '../src/app/flags.js';
import { isPortraitPhone } from '../src/app/shell.js';
import { HEAD, linesOf, periodOf, rowsOf, tally, textOf } from './bench-read.js';

const KEY = 'sb-bench', HERE = location.href.split('#')[0], TRIAL = new URL('.', HERE).href;
const SECONDS = 12; // of each fight: as long as tools/perf/measure.mjs looks at one
const FIGHT = 'seed=3,cpu=parroco,cpu1=parroco'; // two computers: the fight that measure.mjs looks at
const UP = 60_000, WAIT = 120_000; // ms: a game that is not running by then, and a fight that has not begun, are given up
const AGAIN = 1500; // ms: a page that is still there is pressed once more
const ORDER = ['screen', 'model', 'painted', 'solid', 'done'], FRESH = new Set(['painted', 'solid', 'done']); // the steps, and those that begin with the page loaded anew
const INPUT = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'mousedown', 'mouseup', 'click'], KEYS = ['keydown', 'keyup'];
const BUILD = /name="sb-build" content="([^"]+)"/;

const T = {
  title: 'Prova del telefono',
  what: 'Misura come gira un combattimento su questo telefono, disegnato e in 3D. Dura circa un minuto.',
  how: 'Tieni il telefono di lato e non toccare lo schermo finché non ha finito.',
  start: 'INIZIA', again: 'RIFAI', copy: 'COPIA I NUMERI', copied: 'COPIATO', byHand: 'COPIA IL TESTO QUI SOTTO',
  about: (build, when, n) => `build ${build ?? '?'} · ${when} · prova n. ${n} da quando la pagina è aperta`,
  screen: '1 di 4 · lo schermo', reading: '2 di 4 · leggo il modello',
  coming: (some, all) => `2 di 4 · scarico il modello: ${some}${all ? ` di ${all}` : ''} MB`,
  opening: (n, solid, model) => `${n} di 4 · ${solid ? '3D' : 'disegno'} · ${model ? 'aspetto il modello' : 'apro il gioco'}`,
  fighting: (n, solid, left) => `${n} di 4 · ${solid ? '3D' : 'disegno'} · ancora ${left} s`,
  turn: 'Gira il telefono di lato: riparte da solo.\nNon gira? Togli il blocco della rotazione.',
  away: 'la pagina è andata in secondo piano', never: 'il combattimento non è cominciato', over: 'il combattimento è finito prima', no3d: 'il 3D non è partito',
  noGame: 'la pagina del gioco non è arrivata', noUp: 'il gioco non è partito', noScript: 'un pezzo del gioco non è arrivato',
  fell: 'la pagina è caduta, o è stata caricata di nuovo', noStore: 'Questo browser non tiene niente tra una pagina e l’altra: la prova non può girare.',
};

const frame = () => new Promise((done) => { requestAnimationFrame(done); });
const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
const write = (run) => sessionStorage.setItem(KEY, JSON.stringify(run));
// One line: in this page, or over the game.
const say = (text) => { const at = document.querySelector('#bench .now') ?? document.getElementById('bench'); if (at && at.textContent !== text) at.textContent = text; };
// After this the run does not go on to its next step: that one would end the same way.
const fatal = (text) => Object.assign(new Error(text), { fatal: true });

// What the device keeps for the game is put back as it was when all is done: the fights of this page are nobody's.
function keep() { const all = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); all[k] = localStorage.getItem(k); } } catch { return null; } return all; }
function giveBack(all) { if (!all) return; try { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); } catch { /* it keeps nothing */ } }

// The page of the game: the one that a deploy puts beside this one, or the one of the repository.
async function gamePage() {
  let page = await fetch(new URL('named.html', TRIAL)); if (!page.ok) page = await fetch(new URL('../index.html', TRIAL));
  if (!page.ok) throw fatal(T.noGame);
  const html = await page.text(); return { url: page.url, html, build: BUILD.exec(html)?.[1] };
}

// How often the screen shows a picture, while the page has nothing to do; and which game this is.
async function screenOf(run) {
  say(T.screen); const out = run.out.screen = {}, stamps = [await frame()];
  while (stamps.at(-1) - stamps[0] < 1000) stamps.push(await frame());
  Object.assign(out, { period: periodOf(stamps), size: [window.screen.width, window.screen.height], dpr: Math.round(devicePixelRatio * 100) / 100 });
  run.build = (await gamePage()).build; return out;
}

// The models of the two who fight: how long they take to be read, and the two to be stood, as the game does when a model has come and in the first frame of a fight.
async function model(run) {
  const out = run.out.model = {}, { MODELS, READY, urlOf } = await import('../src/render/figures/solid/models/index.js');
  run.who = [READY[0], READY[1] ?? READY[0]]; write(run);
  const { createScene, loadModel, readModel } = await import('../src/render/figures/solid/scene.js'), { getChar } = await import('../src/data/roster.js');
  const mb = (bytes) => (bytes / 1e6).toFixed(1).replace('.', ','), models = new Map();
  for (const id of new Set(run.who)) models.set(id, await loadModel(urlOf(id), (bytes, all) => say(T.coming(mb(bytes), all && mb(all)))));
  say(T.reading); await frame(); await frame(); // the words are on the screen before the page stands still
  let t = performance.now(); for (const [id, one] of models) readModel(one, MODELS[id]); out.read = performance.now() - t;
  const canvas = el('canvas'), scene = createScene(canvas), gl = canvas.getContext('webgl2');
  t = performance.now(); scene.stand(run.who.map((id) => ({ model: models.get(id), look: MODELS[id], char: getChar(id) }))); out.stand = performance.now() - t;
  out.chip = chipOf(gl); gl.getExtension('WEBGL_lose_context')?.loseContext();
  return out;
}
function chipOf(gl) { const named = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }

// This page becomes the page of the game: where its addresses begin, what it has in its head and in its body, and when its style is here its scripts, which measure
// the page as soon as they run. The line of this page stays over it. A promise that the scripts have been asked for.
async function become({ url, html }) {
  const game = new DOMParser().parseFromString(html, 'text/html'), take = (node) => document.importNode(node, true), base = game.querySelector('base'), styles = [];
  document.head.append(base ? take(base) : el('base', '', { href: new URL('.', url).href }));
  for (const node of game.head.children) {
    if (node.tagName === 'SCRIPT' || node.tagName === 'BASE') continue;
    const mine = take(node); if (mine.rel === 'stylesheet') styles.push(new Promise((done, fail) => { mine.onload = done; mine.onerror = () => fail(fatal(T.noGame)); }));
    document.head.append(mine);
  }
  document.documentElement.classList.remove('bench');
  document.body.replaceChildren(...[...game.body.childNodes].filter((node) => node.nodeName !== 'SCRIPT').map(take), el('div', '', { id: 'bench', className: 'over' }));
  await Promise.all(styles);
  for (const old of game.querySelectorAll('script')) { const mine = el('script', old.textContent); for (const { name, value } of old.attributes) mine.setAttribute(name, value); document.body.append(mine); }
}

// One fight of the game itself, from its first page on.
async function fight(run, solid) {
  const out = run.out[solid ? 'solid' : 'painted'] = {}, n = solid ? 4 : 3;
  // the game is played with the phone on its side, and waits for that: so does this page
  if (isPortraitPhone(innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches)) { say(T.turn); while (innerHeight > innerWidth) await frame(); }
  say(T.opening(n, solid));
  const page = await gamePage(); out.build = page.build;
  document.documentElement.dataset.notice = 'yes'; // the notice before the game counts as accepted: here only, nothing of it is kept if this page is closed halfway
  try { localStorage.setItem('sb-film', 'seen'); if (solid && localStorage.getItem('sb-detail') !== 'no') localStorage.setItem('sb-detail', 'yes'); } catch { /* then the film is pressed away like any other page */ } // in 3D also for who has chosen to be painted
  // Nothing that the fingers do reaches the game: before the game listens, so these come first.
  for (const type of INPUT) window.addEventListener(type, (e) => { if (e.isTrusted) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); } }, { capture: true, passive: false });
  for (const type of KEYS) window.addEventListener(type, (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, { capture: true });
  // What stops the game before it runs: a file of its script that does not come, or an error in it.
  const sb = () => window.__sb; let away = false, broke = null;
  window.addEventListener('error', (e) => { if (!sb() && (e.message || e.target?.tagName === 'SCRIPT')) broke ??= e.message || T.noScript; }, true);
  window.addEventListener('unhandledrejection', (e) => { if (!sb()) broke ??= String(e.reason?.message ?? e.reason); });
  document.addEventListener('visibilitychange', () => { away ||= document.visibilityState === 'hidden'; });
  await become(page);

  const began = performance.now();
  const alive = (t) => {
    if (away) throw new Error(T.away);
    if (!sb() && (broke || t - began > UP)) throw fatal(`${T.noUp}${broke ? ` (${broke})` : ''}`);
    if (t - began > WAIT) throw new Error(T.never);
  };
  let pressed = null, at = 0, last = null, seen;
  for (;;) {
    const t = await frame(), now = sb()?.screen; alive(t); say(T.opening(n, solid, now === 'loading'));
    if (now === 'fight') { seen = t; break; }
    if (now && now !== 'loading' && (now !== pressed || t - at > AGAIN)) { document.querySelector(now === 'film' ? 'section.film' : '#ui [data-main]')?.click(); pressed = now; at = t; }
    last = t;
  }
  // The first picture of the fight was made in the frame before this one or in this one, as the game comes before this page in a frame or after it: the longer of the two.
  const next = await frame();
  out.first = Math.max(next - seen, last === null ? 0 : seen - last); out.firstWork = Math.max(...sb().frameTimes.slice(-2));
  for (;;) { const t = await frame(); alive(t); if (sb().screen !== 'fight') throw new Error(T.over); if (sb().state.phase === 'fight') break; }
  const game = document.getElementById('game'); out.canvas = [game.width, game.height];
  if (solid) {
    if (!sb().solid?.on) throw new Error(T.no3d);
    const sheet = [...document.querySelectorAll('canvas.sheet')].find((c) => !c.getContext('2d')); // the one that the graphics chip draws
    if (sheet) { out.sheet = [sheet.width, sheet.height]; out.chip = chipOf(sheet.getContext('webgl2')); }
  }
  const stamps = [await frame()], end = stamps[0] + run.seconds * 1000;
  for (;;) {
    const t = await frame();
    if (away || sb().paused || sb().screen !== 'fight') { out.cut = true; break; }
    stamps.push(t); if (t >= end) break;
    say(T.fighting(n, solid, Math.ceil((end - t) / 1000)));
  }
  return Object.assign(out, tally(stamps, run.out.screen?.period ?? periodOf(stamps), stamps.length > 1 ? sb().frameTimes.slice(1 - stamps.length) : []));
}

const STEPS = { screen: screenOf, model, painted: (run) => fight(run, false), solid: (run) => fight(run, true) };
const flagsOf = (run, solid) => `${run.who ? `p1=${run.who[0]},p2=${run.who[1]},` : ''}${FIGHT}${solid ? '' : ',figures=painted'}`;

// The step that the run is at, and then the next. A step that was begun already when the page comes is one that the page did not live through.
async function go(run) {
  const step = run.step; let stop = false;
  if (run.tried[step]) run.out[step] = { ...run.out[step], error: T.fell };
  else {
    run.tried[step] = true; write(run);
    try { run.out[step] = { ...run.out[step], ...(await STEPS[step](run)) }; } catch (e) { run.out[step] = { ...run.out[step], error: e?.message || String(e) }; stop = !!e?.fatal; }
  }
  run.step = stop ? 'done' : ORDER[ORDER.indexOf(step) + 1]; write(run);
  if (!FRESH.has(run.step)) { go(run); return; }
  history.replaceState(null, '', run.step === 'done' ? HERE : `${HERE}#${flagsOf(run, run.step === 'solid')}`); location.reload();
}

function begin() {
  const main = document.getElementById('bench'), seconds = Number(parseFlags(location.hash).seconds), n = (read()?.n ?? 0) + 1;
  const run = { step: ORDER[0], n, seconds: seconds > 0 ? seconds : SECONDS, when: Date.now(), kept: keep(), tried: {}, out: {} };
  try { write(run); } catch { main.replaceChildren(el('h1', T.title), el('p', T.noStore)); return; }
  main.replaceChildren(el('h1', T.title), el('p', '', { className: 'now' })); go(run);
}

// Before the run, and after it: what it found.
function home(run) {
  const main = document.getElementById('bench'), start = el('button', run ? T.again : T.start, { className: run ? 'second' : '' });
  start.addEventListener('click', begin);
  if (!run) { main.replaceChildren(el('h1', T.title), el('p', T.what), el('p', T.how), start); return; }
  if (!run.back) { giveBack(run.kept); run.back = true; write(run); }
  const when = new Date(run.when).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), about = T.about(run.build ?? run.out.painted?.build ?? run.out.solid?.build, when, run.n);
  const text = textOf(run.out, [`Christ Fighter, ${T.title.toLowerCase()}`, about]).concat('\n', navigator.userAgent);
  const table = el('table'), head = table.createTHead().insertRow(), body = table.createTBody(), list = el('ul'), copy = el('button', T.copy), pre = el('pre', text);
  for (const name of HEAD) head.append(el('th', name));
  for (const [name, ...values] of rowsOf(run.out)) body.insertRow().append(el('th', name), ...values.map((v) => el('td', v)));
  for (const line of linesOf(run.out)) list.append(el('li', line));
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); copy.textContent = T.copied; } catch { copy.textContent = T.byHand; getSelection().selectAllChildren(pre); }
  });
  main.replaceChildren(el('h1', T.title), el('p', about, { className: 'about' }), table, list, copy, start, pre);
}

const run = read();
if (!run || run.step === 'done') home(run);
else { document.getElementById('bench').replaceChildren(el('h1', T.title), el('p', '', { className: 'now' })); go(run); }
