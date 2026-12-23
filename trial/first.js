// What the first picture of two bodies in 3D is made of on this device: one touch, about half a minute, and numbers to copy. bench.js says how long that picture takes, this page where the time goes:
// the programs of the chip, the pictures, the mesh, the drawing. The bodies, the stage and the rehearsal are those of the game (scene.js). Three pairs, one after the other on one stage: the
// first, the same again, and one with a new saint. All of it three times, each on a chip that knows nothing: free, as in the game; waited, where each call lasts until the chip has taken it, for else
// the first call that asks for an answer pays for all before it; and free again, which says what the device has kept from the first time.
// Then the line: how long a small file takes alone, and beside a large one that was asked for just before it, with a low priority or with none. If the low one gives way, the first two are alike.
// It keeps nothing on the device, and the game does not know of it.
import { createMatch } from '../src/sim/match.js';
import { STAGE } from '../src/sim/constants.js';
import { getChar } from '../src/data/roster.js';
import { urlOf as fileAt } from '../src/data/url.js';
import { castOf } from '../src/render/figures/cast.js';
import { createMotion } from '../src/render/motion.js';
import { computeView } from '../src/render/view.js';
import { MODELS, urlOf } from '../src/render/figures/solid/models/index.js';
import { createScene, loadModel, readModel } from '../src/render/figures/solid/scene.js';

const PAIRS = [['prima coppia', ['babbo', 'asinello']], ['la stessa', ['babbo', 'asinello']], ['uno nuovo', ['babbo', 'gesu']]], LAMPS = [{ x: 400, y: 310 }, { x: 1200, y: 310 }]; // near where those of the stable are; y: up from the floor, in units of the game
const ROUNDS = [['libero', false], ['a passi', true], ['libero, di nuovo', false]];
const SMALL = 'assets/madonna.webp', LARGE = 'assets/intro.mp4', RACES = [['da solo', false], ['accanto a uno basso', true, 'low'], ['accanto a uno normale', true]], REST = 150, TIMES = 4; // ms between two trials; each by its own address, which a server nearby has
const KINDS = {
  programmi: ['createShader', 'shaderSource', 'compileShader', 'attachShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'useProgram'],
  figure: ['texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap'], maglia: ['bufferData', 'bufferSubData'], disegno: ['drawElements', 'drawArrays', 'clear'],
};
const T = {
  title: 'Il primo fotogramma', what: 'Misura di che cosa è fatto il primo fotogramma in 3D, e come i file si dividono la linea. Dura circa mezzo minuto e scarica al massimo 15 MB.',
  how: 'Tieni il telefono di lato e non toccare lo schermo finché non ha finito.', start: 'INIZIA', again: 'RIFAI', copy: 'COPIA I NUMERI', copied: 'COPIATO', byHand: 'COPIA IL TESTO QUI SOTTO',
  models: '1 di 3 · scarico i modelli', chip: (name) => `2 di 3 · il chip, ${name}`, line: '3 di 3 · la linea', wrong: 'NON È RIUSCITO', away: 'la pagina è andata in secondo piano', lost: 'il telefono ha tolto il chip alla pagina', no3d: 'niente WebGL 2',
};
const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props), main = document.getElementById('bench'), ms = (v) => (v == null ? '—' : String(Math.round(v)));
const pause = (time) => new Promise((done) => { setTimeout(done, time); }), frame = () => new Promise((done) => { requestAnimationFrame(done); }), say = async (text) => { main.querySelector('.now').textContent = text; await frame(); await frame(); }; // the words are on the screen before the page stands still

// Every call to the chip is timed by its kind: put in place before the first stage is made.
let spent = {}, times = {}, waits = false;
if (window.WebGL2RenderingContext) {
  const proto = WebGL2RenderingContext.prototype, ask = proto.getError; // it gives its answer when all before it has been taken
  for (const [kind, names] of Object.entries(KINDS)) {
    for (const name of names) {
      const own = proto[name];
      proto[name] = function (...all) { const t = performance.now(), back = own.apply(this, all); if (waits) ask.call(this); spent[kind] = (spent[kind] ?? 0) + performance.now() - t; times[name] = (times[name] ?? 0) + 1; return back; };
    }
  }
}

// All the pairs on a new stage. For each, in ms: to put them on it; the first picture, all of it and by kind of call; until the chip has done it; and the second picture.
async function round(models, wait) {
  const canvas = document.createElement('canvas'), scene = createScene(canvas), gl = canvas.getContext('webgl2'), w = Math.max(innerWidth, innerHeight), h = Math.min(innerWidth, innerHeight), view = computeView(w, h), pairs = [], pixel = new Uint8Array(4);
  const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel), since = (t) => performance.now() - t;
  scene.resize(w, h, Math.min(devicePixelRatio || 1, 2)); waits = wait;
  try {
    for (const [name, chars] of PAIRS) {
      const state = createMatch({ chars, cpu: [null, null], seed: 1 }), motion = createMotion(), cast = castOf(state, state.fighters, state.fighters.map((f) => motion.pose(state, f, getChar(f.charId), { win: false })));
      const draw = () => scene.draw({ view: { ...view, floor: STAGE.FLOOR_Y }, w, h, lamps: LAMPS, middle: (w / 2 - view.offX) / view.scale, shown: 2 });
      await frame(); await frame(); done(); let t = performance.now();
      scene.stand(cast.map(({ char, other }) => ({ model: models.get(char.id), look: MODELS[char.id], char, other }))); cast.forEach((one, i) => scene.act(i, one, 1)); const stand = since(t);
      spent = {}; times = {}; t = performance.now(); draw(); const one = { name, stand, first: since(t), by: { ...spent }, programs: times.linkProgram ?? 0, pictures: (times.texSubImage2D ?? 0) + (times.texImage2D ?? 0) }; done(); one.chip = since(t);
      await frame(); await frame(); t = performance.now(); draw(); done(); one.second = since(t); pairs.push(one);
      if (gl.isContextLost()) throw new Error(T.lost);
    }
    const named = gl.getExtension('WEBGL_debug_renderer_info');
    return { pairs, apart: !!gl.getExtension('KHR_parallel_shader_compile'), chip: String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), size: `${canvas.width}×${canvas.height}` };
  } finally { waits = false; gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

// The small file, alone or when the large one has begun to come, which is given up when the small one is here: how many ms it takes.
async function race(beside, priority) {
  const get = async (path, how) => { const r = await fetch(fileAt(path), { cache: 'no-store', ...how }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r; };
  const stop = new AbortController(), large = beside && await get(LARGE, { signal: stop.signal, ...(priority && { priority }) }); let over = false; const rest = large && large.arrayBuffer().then(() => { over = true; }, () => {});
  const t = performance.now(); await (await get(SMALL)).arrayBuffer(); const one = { took: performance.now() - t, over }; stop.abort(); await rest; return one; // `over`: the large one was here before it
}

// What it found, as text, and whatever went wrong, by its step: it says what it has.
async function run() {
  const lines = [], wrong = [], models = new Map(), step = async (name, what) => { try { await what(); } catch (e) { wrong.push(`${name}: ${e?.message || e}`); } }; let away = false;
  const left = () => { away ||= document.visibilityState === 'hidden'; }; document.addEventListener('visibilitychange', left);
  main.replaceChildren(el('h1', T.title), el('p', '', { className: 'now' })); await say(T.models);
  await step('modelli', async () => {
    if (!window.WebGL2RenderingContext) throw new Error(T.no3d);
    for (const id of new Set(PAIRS.flatMap(([, ids]) => ids))) models.set(id, await loadModel(urlOf(id)));
    const t = performance.now(); for (const [id, model] of models) readModel(model, MODELS[id]); lines.push(`leggere ${models.size} modelli: ${ms(performance.now() - t)}`);
    for (const [name, wait] of ROUNDS) {
      await say(T.chip(name)); const { pairs, apart, chip, size } = await round(models, wait);
      if (name === ROUNDS[0][0]) lines.unshift(`chip: ${chip}, ${size}, programmi in parallelo: ${apart ? 'sì' : 'no'}`);
      lines.push('', `${name.toUpperCase()} (ms)`);
      for (const p of pairs) lines.push(`${p.name}: in piedi ${ms(p.stand)}, primo ${ms(p.first)}, col chip ${ms(p.chip)}, secondo ${ms(p.second)}`, `  ${Object.keys(KINDS).map((kind) => `${kind} ${ms(p.by[kind] ?? 0)}`).join(', ')} (${p.programs} programmi, ${p.pictures} figure)`);
    }
  });
  await say(T.line); lines.push('', 'LA LINEA (ms per un file piccolo)');
  await step('linea', async () => {
    const took = RACES.map(() => []); let over = 0;
    for (let n = 0; n < TIMES; n++) for (const [i, [, beside, priority]] of RACES.entries()) { const one = await race(beside, priority); took[i].push(ms(one.took)); if (one.over) over += 1; await pause(REST); }
    RACES.forEach(([name], i) => lines.push(`${name}: ${took[i].join(', ')}`)); lines.push(`${performance.getEntriesByName(fileAt(SMALL)).at(-1)?.nextHopProtocol || '?'}${over ? `, il file grande è arrivato prima ${over} volte su ${2 * TIMES}` : ''}`);
  });
  document.removeEventListener('visibilitychange', left); if (away) wrong.push(T.away);
  home([`Christ Fighter, ${T.title.toLowerCase()}`, `build ${/\/b\/([^/]+)\//.exec(import.meta.url)?.[1] ?? '?'}`, ...(wrong.length ? [T.wrong, ...wrong] : []), ...lines, '', navigator.userAgent].join('\n'), wrong);
}

// Before it, and after it.
function home(text = '', wrong = []) {
  const start = el('button', text ? T.again : T.start, { className: text ? 'second' : '' }); start.addEventListener('click', run);
  if (!text) { main.replaceChildren(el('h1', T.title), el('p', T.what), el('p', T.how), start); return; }
  const copy = el('button', T.copy), pre = el('pre', text);
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(text); copy.textContent = T.copied; } catch { copy.textContent = T.byHand; getSelection().selectAllChildren(pre); } });
  main.replaceChildren(el('h1', T.title), ...(wrong.length ? [el('p', `${T.wrong}: ${wrong.join('; ')}`)] : []), copy, start, pre);
}
home();
