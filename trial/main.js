// The page that shows a fighter of today and the one in 3D side by side, under the same lantern and the same commands, and says how each
// of them runs (docs/model.md). Out of the game: the game does not load any of this.
//   #char=babbo|gesu  #two  #full  #far  #view=both|drawn|model  #model=<file>  #noshadow  #touch  #zoom=<0.6..1>  #blood=painted (the drops of the game of today)  #place=<id>
// Two who fight, in one kind of drawing: the camera that moves away (src/render/camera.js). `zoom`: how small they get at most.
// `full`: the whole picture of the game round them, on three sheets one over the other: the painted stable, wide, with its two lanterns, behind; the bodies; and
// in front projectiles, sparks, blood, bars and buttons. What a phone has to hold when the game is in 3D. `far`: there, the two are held as far apart as they can be, whatever they do.
// `place`: where that whole picture is, one of src/data/arenas.js; the stable without it.
import { FREE } from '../src/render/figures/solid/puppet.js';
import { createScene, loadModel } from '../src/render/figures/solid/scene.js';
import { createMeter } from './meter.js';
import { MODELS, urlOf } from '../src/render/figures/solid/models/index.js';
import { cpuInput } from '../src/ai/cpu.js';
import { parseFlags } from '../src/app/flags.js';
import { ARENAS } from '../src/data/arenas.js';
import { createAccumulator, startLoop } from '../src/app/loop.js';
import { createShell } from '../src/app/shell.js';
import { getChar } from '../src/data/roster.js';
import { createGamepad } from '../src/input/gamepad.js';
import { createGestures } from '../src/input/gesture.js';
import { createKeyboard } from '../src/input/keyboard.js';
import { createInputManager } from '../src/input/manager.js';
import { attachTouch } from '../src/input/touch.js';
import { computeLayout } from '../src/input/touch-layout.js';
import { createCamera } from '../src/render/camera.js';
import { createEffects } from '../src/render/effects.js';
import { createLook } from '../src/render/look.js';
import { castOf } from '../src/render/figures/cast.js';
import { createPainted } from '../src/render/figures/painted.js';
import { createComboTracker, drawHud } from '../src/render/hud.js';
import { createMotion } from '../src/render/motion.js';
import { drawProjectile } from '../src/render/props.js';
import { createStage } from '../src/render/arenas/stage.js';
import { WALL } from '../src/render/stage.js';
import { drawTouchOverlay } from '../src/render/touch-overlay.js';
import { computeView, worldToScreen } from '../src/render/view.js';
import { IN, RULES, STAGE } from '../src/sim/constants.js';
import { createMatch } from '../src/sim/match.js';
import { step } from '../src/sim/step.js';

const flags = parseFlags(location.hash), $ = (id) => document.getElementById(id);
const canvas = $('game'), base = $('base').getContext('2d'), front = canvas.getContext('2d'), modelCanvas = $('model');
const who = Object.hasOwn(MODELS, flags.char ?? '') ? flags.char : 'babbo', char = getChar(who), size = char.stats.h / 200;
const VIEWS = ['both', 'drawn', 'model'], NAMES = { both: 'TUTTI E DUE', drawn: 'SOLO DISEGNO', model: 'SOLO 3D' };
const mode = { view: VIEWS.includes(flags.view) ? flags.view : flags.full ? 'model' : 'both', two: !!flags.two || !!flags.full, full: !!flags.full, apart: !!flags.far, shadow: !flags.noshadow };

// --- the fight: Babbo against Babbo, who is not there when one alone is looked at ------------------------------------------
const wide = () => mode.two && mode.view !== 'both', whole = () => mode.full && wide();
const far = Number(flags.zoom) >= 0.6 && Number(flags.zoom) <= 1 ? Number(flags.zoom) : 0.75, stillness = window.matchMedia('(prefers-reduced-motion: reduce)');
const where = Object.hasOwn(ARENAS, flags.place ?? '') ? flags.place : 'stable';
const calm = () => stillness.matches, camera = createCamera({ far, calm }), stage = createStage({ calm, camera }), effects = createEffects({ calm, longDrops: flags.blood !== 'painted' }), feel = createLook({ calm }), combo = createComboTracker(), painted = createPainted({ calm });
stage.enter((await ARENAS[where]()).default);
let state, motion, poses;
function begin() {
  camera.cut();
  state = createMatch({ chars: [who, who], cpu: [null, 'chierichetto'], seed: 1 });
  while (state.phase !== 'fight') step(state, [0, 0]);
  motion = createMotion(); poses = [];
  scene?.cast.forEach(({ springs }) => springs.reset());
}
const ROOM = [STAGE.W / 2 - 210, STAGE.W / 2 + 210]; // where he walks when he is alone
function tick(bits) {
  const [f, o] = state.fighters;
  state.timer = RULES.ROUND_TICKS;
  if (mode.two) for (const x of state.fighters) { if (x.hp < 0.3 * char.stats.hp) x.hp = char.stats.hp; } // nobody ever falls for good
  else { // the other lies far away, on the side he walks to: so he walks forward, and turns
    if (FREE.has(f.action) && f.y === 0 && bits & (IN.LEFT | IN.RIGHT)) o.x = bits & IN.LEFT ? STAGE.WALL_L : STAGE.WALL_R;
    Object.assign(o, { action: 'down', actionTick: 0, y: 0, vx: 0, vy: 0, hp: char.stats.hp }); f.meter = RULES.METER_MAX;
  }
  effects.watch(state);
  step(state, [bits, mode.two ? cpuInput(state, 1) : 0]);
  for (const e of state.events) { effects.add(e, state); feel.note(e, state); combo.note(e, state.tick); }
  if (!mode.two) f.x = Math.max(ROOM[0], Math.min(ROOM[1], f.x));
  else if (mode.apart && whole()) state.fighters.forEach((x, i) => { x.x = STAGE.W / 2 + (i ? 1 : -1) * STAGE.APART / 2; });
  if (wide()) { camera.tick(state); middle = camera.x; }
  else { const goal = mode.two ? (f.x + o.x) / 2 : f.x; middle += (goal - middle) * 0.12; } // by the tick: the same at 60 and at 120 frames
  look();
}
const cast = () => (mode.two ? [0, 1] : [0]);
// The poses of this tick, the same for the drawing and for the model.
function look() {
  const wins = (f) => !!mode.win && f.action === 'idle'; // nobody wins here: only to look at the pose, from outside
  poses = cast().map((i) => motion.pose(state, state.fighters[i], char, { win: wins(state.fighters[i]) }));
  if (!scene || mode.view === 'drawn') return;
  poses.forEach((pose, i) => { const f = state.fighters[i]; scene.act(i, { f, char, pose, size, wins: wins(f) }); });
}

// --- the screen -------------------------------------------------------------------------------------------------------------
// How much is seen, in units: up and down, under the floor, and the room for one of them, who is in the middle of it: his longest blows go
// 138 to a side, and the fist or the boot is on the end of that. The highest jump stays under the line of the numbers.
const HIGH = 460, FLOOR = 50, ROOMY = 300;
const lamp = { x: -115, y: 235 }; // from the middle of the view, over the floor; the finger moves it
let W = 0, H = 0, dpr = 1, layout = null, middle = STAGE.W / 2, near = 1;
// The parts of the screen: `x`, `w` what is painted, `mid` where he stands in it, `room` how wide the place is that nothing covers. Both of them
// stand between the ring of the thumb and the buttons; if that is too narrow for their full size, the drawn one goes over the ring.
function parts() {
  const { light, super: pill } = layout.buttons, right = Math.min(light.cx - light.r, pill.x) - 6, ring = layout.stick.center.cx + layout.R;
  if (mode.view !== 'both') { const one = { x: 0, w: W, mid: (ring + right) / 2, room: right - ring }; return { drawn: mode.view === 'drawn' ? one : null, model: mode.view === 'model' ? one : null }; }
  const left = Math.max(layout.left, Math.min(ring, right - (2 * ROOMY * H) / HIGH)), half = Math.round((left + right) / 2);
  return { drawn: { x: 0, w: half, mid: (left + half) / 2, room: half - left }, model: { x: half, w: W - half, mid: (right - half) / 2, room: right - half } };
}
// The flat view of a part of the screen, as the renderer of the game has it; `offX` from the left of the part.
function viewOf({ mid, room }) {
  if (wide()) return camera.view();
  const apart = mode.two ? Math.abs(state.fighters[0].x - state.fighters[1].x) : 0, scale = Math.min(H / HIGH, room / (apart + ROOMY)) * near;
  return { scale, offX: mid - middle * scale, offY: H - (FLOOR + STAGE.FLOOR_Y) * scale, floor: STAGE.FLOOR_Y };
}
function resize() {
  W = window.innerWidth; H = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
  for (const c of [base.canvas, canvas]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  camera.resize(W, H);
  if (whole()) stage.resize(W, H, dpr, computeView(W, H));
  layout = { ...computeLayout({ w: W, h: H, insets: shell?.insets() }), pause: { x: -99, y: -99, w: 0, h: 0 } }; // there is no menu to open
  const b = layout.buttons, column = Math.min(b.light.cx - b.light.r, b.super.x); // the buttons of the page stand over those of the game
  $('bar').style.width = `${column - layout.left - 6}px`; $('buttons').style.width = `${layout.right - column - 8}px`;
  document.body.classList.toggle('whole', whole()); place();
}
function place() {
  const { model } = parts();
  modelCanvas.hidden = !model; if (!model) return;
  Object.assign(modelCanvas.style, { left: `${model.x}px`, width: `${model.w}px` });
  scene?.resize(model.w, H, dpr);
}

function ground(part, view) {
  const at = (x, y) => worldToScreen(view, x, y), g = base, { sy: floor } = at(0, WALL), { sx, sy } = at(middle + lamp.x, lamp.y), r = 330 * view.scale;
  g.fillStyle = '#171019'; g.fillRect(0, 0, part.w, floor);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)'; // the planks of the wall, farther away than he is
  const side = Math.max(600, part.w / view.scale / 2);
  for (let x = Math.floor((middle * 0.8 - side) / 46) * 46; x < middle * 0.8 + side; x += 46) g.fillRect(at(x + middle * 0.2, 0).sx, 0, 2, floor);
  g.fillStyle = '#2c1f15'; g.fillRect(0, floor, part.w, H - floor);
  g.fillStyle = 'rgba(214, 170, 96, 0.35)'; // straw: it goes by as he walks
  const span = STAGE.W - 200;
  for (let i = 0; i < span / 12.5; i++) { const y = 26 - ((i * 37) % 90), p = at(100 + ((i * 131) % span), y); g.fillRect(p.sx, p.sy, (8 + (i % 5) * 4) * view.scale, 1.5); }
  const light = g.createRadialGradient(sx, sy, 0, sx, sy, r);
  light.addColorStop(0, 'rgba(255, 190, 96, 0.5)'); light.addColorStop(0.3, 'rgba(255, 160, 70, 0.2)'); light.addColorStop(1, 'rgba(255, 140, 50, 0)');
  g.globalCompositeOperation = 'lighter'; g.fillStyle = light; g.fillRect(0, 0, part.w, H); g.globalCompositeOperation = 'source-over';
}
// The painted bodies, as the game draws them. `lamps`: as the stage says them, y down; without the stage it is the one under the finger.
const troupe = () => castOf(state, feel.struck(state, cast().map((i) => state.fighters[i])), poses, { flash: feel.flash });
const finger = () => [{ x: middle + lamp.x, y: STAGE.FLOOR_Y - lamp.y }];
const shades = (view, lamps = finger()) => painted.floor(base, view, troupe(), lamps);
function drawn(view, lamps = finger()) { shades(view, lamps); painted.draw(base, view, troupe(), lamps, state); }
function lantern(view, name) {
  const { sx, sy } = worldToScreen(view, middle + lamp.x, lamp.y), g = front, k = Math.max(0.8, view.scale);
  g.fillStyle = '#ffe2a0'; g.fillRect(sx - 8 * k, sy - 10 * k, 16 * k, 20 * k);
  g.fillStyle = '#1d150d'; for (const [x, y, w, h] of [[-10, -14, 20, 5], [-10, 9, 20, 5], [-1, -10, 2, 20]]) g.fillRect(sx + x * k, sy + y * k, w * k, h * k);
  g.strokeStyle = 'rgba(255, 226, 160, 0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, GRIP * 0.75, 0, Math.PI * 2); g.stroke();
  for (const p of state.projectiles) drawProjectile(g, view, p, char.skin.fx);
  g.fillStyle = 'rgba(242, 230, 192, 0.85)'; g.font = '800 18px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(name, (middle * view.scale) + view.offX, H - 10);
}
// The whole picture of the game.
function picture() {
  camera.hold(feel.shot(state, camera));
  const { dx, dy } = feel.shake(state), view = camera.view(), scale = view.scale, scene3 = scene, seen = gestures.view();
  view.offX += dx * scale; view.offY += dy * scale;
  base.setTransform(dpr, 0, 0, dpr, 0, 0); stage.draw(base, view, state); feel.behind(base, view, state); effects.drawFloor(base, view, state.tick);
  const lamps = stage.lamps();
  if (mode.view === 'drawn') drawn(view, lamps);
  else if (scene3) { if (!mode.shadow) shades(view, lamps); scene3.draw({ view, w: W, h: H, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle, shown: 2 }); }
  for (const p of state.projectiles) drawProjectile(front, view, p, char.skin.fx);
  feel.over(front, view, state, troupe(), computeView(W, H)); effects.drawHits(front, view, state.tick);
  stage.front(front, view);
  drawHud(front, computeView(W, H), state, combo, Infinity, feel.slam); feel.front(front, computeView(W, H), state);
  if (coarse()) drawTouchOverlay(front, layout, null, { stick: seen.stick, pressed: seen.pressed, superReady: state.fighters[0].meter >= RULES.METER_MAX });
}
function draw() {
  const who = cast(), p = parts();
  front.setTransform(dpr, 0, 0, dpr, 0, 0); front.clearRect(0, 0, W, H);
  if (whole()) { picture(); return; }
  for (const [name, part] of Object.entries(p)) {
    if (!part) continue;
    const view = viewOf(part);
    for (const g of [base, front]) { g.save(); g.setTransform(dpr, 0, 0, dpr, part.x * dpr, 0); g.beginPath(); g.rect(0, 0, part.w, H); g.clip(); }
    ground(part, view);
    if (name === 'drawn') drawn(view);
    else if (scene) {
      if (!mode.shadow) shades(view);
      scene.draw({ view, w: part.w, h: H, lamps: [{ x: middle + lamp.x, y: lamp.y }], middle, shown: who.length });
    }
    lantern(view, name === 'drawn' ? 'DISEGNO' : 'MODELLO 3D');
    for (const g of [base, front]) g.restore();
  }
  if (p.drawn && p.model) { front.fillStyle = '#05060f'; front.fillRect(p.model.x - 1, 0, 2, H); }
  const seen = gestures.view();
  if (coarse()) { // faint: what is behind them is what one looks at here
    front.globalAlpha = 0.45;
    drawTouchOverlay(front, layout, null, { stick: seen.stick, pressed: seen.pressed, superReady: state.fighters[0].meter >= RULES.METER_MAX });
    front.globalAlpha = 1;
  }
}

// --- commands ---------------------------------------------------------------------------------------------------------------
const coarse = () => window.matchMedia('(pointer: coarse)').matches || !!flags.touch;
const GRIP = 34; // px: how near to the lantern a finger takes it
let held = null; // { id, view, left }: the finger that has it, and the part of the screen it is in
const partAt = (x) => Object.values(parts()).find((p) => p && x >= p.x && x < p.x + p.w);
canvas.addEventListener('pointerdown', (e) => { // before the controls of the game
  const part = partAt(e.clientX); if (held || !part || whole()) return; // there the lanterns hang from the beam
  const view = viewOf(part), { sx, sy } = worldToScreen(view, middle + lamp.x, lamp.y);
  if (Math.hypot(e.clientX - part.x - sx, e.clientY - sy) > GRIP) return;
  held = { id: e.pointerId, part }; e.preventDefault(); e.stopImmediatePropagation();
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerId !== held?.id) return;
  const { part } = held, view = viewOf(part), x = Math.max(8, Math.min(part.w - 8, e.clientX - part.x)), y = Math.max(8, Math.min(H - 8, e.clientY));
  lamp.x = (x - view.offX) / view.scale - middle; lamp.y = Math.max(10, STAGE.FLOOR_Y - (y - view.offY) / view.scale);
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => { if (e.pointerId === held?.id) held = null; });

const gestures = createGestures(() => layout), manager = createInputManager([createKeyboard(window), gestures, createGamepad(() => navigator.getGamepads?.() ?? [])]);
attachTouch(canvas, gestures, { getLayout: () => layout });

// --- the numbers ------------------------------------------------------------------------------------------------------------
const meter = createMeter(), it = (x, n = 0) => x.toLocaleString('it-IT', { minimumFractionDigits: n, maximumFractionDigits: n });
const MB = 1e6, weigh = (files) => performance.getEntriesByType('resource').filter((e) => files.some((f) => new URL(e.name).pathname.endsWith(f))).reduce((s, e) => s + (e.encodedBodySize || 0), 0) / MB;
const other = /^[\w-]+\.glb$/.test(flags.model || '') ? flags.model : null, file = other ?? MODELS[who].file; // `other`: one of trial/, in place of his
const weights = () => ({ drawn: weigh([`/${who}.webp`, `/${who}-light.webp`, `/atlas/${who}.js`]), model: weigh([`/${file}`, '/three.js']) });
const placed = () => performance.getEntriesByType('resource').filter((e) => new URL(e.name).pathname.includes(`/arenas/${where}`)).reduce((s, e) => s + (e.encodedBodySize || 0), 0) / 1000; // kB: its file and its pictures
const keyOf = () => `${NAMES[mode.view]}, ${whole() ? `due, tutta la scena${mode.apart ? ', lontani' : ''}` : mode.two ? 'due' : 'uno'}${mode.view === 'drawn' ? '' : mode.shadow ? ', con ombra' : ', senza ombra'}`;
let trouble = '';
function report() {
  const w = weights(), rows = meter.all.map(([k, m]) => `${k}: ${it(m.fps, 1)} fps, frame p95 ${it(m.p95, 1)} ms, lavoro nostro p95 ${it(m.work, 1)} ms (${it(m.seconds, 0)} s)`);
  return ['Christ Fighter, prova 3D', ...rows, `camera: ${stillness.matches ? 'ferma (meno movimento)' : `fino a ${it(far, 2)}`}`, `${char.name}, modello: ${file}, ${it((scene?.triangles ?? 0) / 2)} triangoli l’uno, memoria stimata ${it((scene?.memory ?? 0) / MB)} MB`,
    `da scaricare: disegno ${it(w.drawn, 2)} MB, 3D ${it(w.model, 2)} MB`, ...(whole() ? [`luogo: ${where}, ${it(placed())} kB da scaricare, ${it(stage.memory / MB, 1)} MB di piani`] : []), `schermo ${W} x ${H}, ${window.devicePixelRatio} pixel, disegnato a ${dpr}`, navigator.userAgent, ...(trouble ? [trouble] : [])].join('\n');
}
function write() {
  const m = meter.now, w = weights(), shown = mode.view === 'drawn' ? 0 : ((scene?.triangles ?? 0) * cast().length) / 2;
  $('bar').innerHTML = [`<b>${it(m.fps)}</b> fps`, `p95 <b>${it(m.p95)}</b> ms`, trouble || (scene ? `${it(shown)} triangoli` : 'arriva il modello…'), `MB: disegno ${it(w.drawn, 2)}, 3D ${it(w.model, 2)}`].map((x) => `<span>${x}</span>`).join('');
  $('shadow').textContent = mode.shadow ? 'OMBRA SÌ' : 'OMBRA NO'; $('far').textContent = mode.apart ? 'LONTANI SÌ' : 'LONTANI NO';
  $('view').textContent = NAMES[mode.view]; $('two').textContent = whole() ? 'TUTTO' : mode.two ? 'DUE' : 'UNO';
}
async function copy() {
  const text = report(); let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { // an old phone, or no permission
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove();
  }
  $('copy').textContent = ok ? 'COPIATO' : 'NON VA'; setTimeout(() => { $('copy').textContent = 'COPIA'; }, 1500);
}
function change(next) {
  const { two } = mode, was = wide();
  Object.assign(mode, next); if (scene) scene.shadow = mode.shadow;
  if (two !== mode.two || was !== wide()) begin();
  scene?.cast.forEach(({ springs }) => springs.reset()); resize(); look(); write();
}
// One, two, two in the whole picture of the game: this last one only in one kind of drawing.
function next() { return !mode.two ? { two: true, full: false } : whole() ? { two: false, full: false } : { full: true, view: mode.view === 'both' ? 'model' : mode.view }; }
$('view').onclick = () => change({ view: VIEWS[(VIEWS.indexOf(mode.view) + 1) % VIEWS.length] });
$('two').onclick = () => change(next());
$('shadow').onclick = () => change({ shadow: !mode.shadow }); $('far').onclick = () => change({ apart: !mode.apart });
$('copy').textContent = 'COPIA'; $('copy').onclick = copy;

// --- go ---------------------------------------------------------------------------------------------------------------------
let scene = null, shell = null, loop = null, spent = 0; // `spent`: ms of the ticks since the last frame
const stopped = new Set();
const pause = (why) => { stopped.add(why); loop?.setPaused(true); meter.pause(); }, resume = (why) => { stopped.delete(why); if (!stopped.size) loop?.setPaused(false); };
begin(); look();
shell = createShell({ onPause: pause, onResume: resume, onResize: resize, releaseAll: () => manager.releaseAll(), isCoarse: coarse });
for (const type of ['pointerdown', 'keydown', 'focus']) window.addEventListener(type, () => resume('hidden')); // no menu here: any touch goes on
resize(); write();
painted.load([who]);
loop = startLoop({
  acc: createAccumulator(),
  onTick: () => { const t = performance.now(); tick(manager.sample(t)); spent += performance.now() - t; },
  onFrame: () => { const t = performance.now(); draw(); const now = performance.now(); if (!stopped.size) meter.frame(keyOf(), t, spent + now - t); spent = 0; },
});
setInterval(write, 500);
loadModel(other ? new URL(other, import.meta.url).href : urlOf(who)).then((model) => {
  const s = createScene(modelCanvas); s.stand([false, true].map((second) => ({ model, look: MODELS[who], char, other: second })));
  nightOf(s, stage.place);
  scene = s; scene.shadow = mode.shadow; place(); look(); write();
}).catch((e) => { trouble = `niente 3D: ${e.message}`; write(); });

// The bodies in 3D under the lamps and the night of the place. The scene has those of the stable written in it (figures/solid/scene.js): until it takes them from the place,
// they are set here on its lights, found from one who stands in it. 0.8: how much of the night comes from above, there.
function nightOf(scene3, { lamp, night }) {
  scene3.cast[0].puppet.root.parent.traverse((o) => {
    if (o.isSpotLight) o.color.set(lamp.color);
    else if (o.isDirectionalLight) o.color.set(night.sky);
    else if (o.isHemisphereLight) { o.color.set(night.sky).multiplyScalar(0.8); o.groundColor.set(lamp.color).multiplyScalar(night.bounce); }
  });
}

// Where a point of the stage is in the page, on the side `name`.
const onPage = (name, x, y) => { const part = parts()[name], { sx, sy } = worldToScreen(viewOf(part), x, y); return { x: part.x + sx, y: sy }; };
window.__trial = { onPage, get view() { return Object.fromEntries(Object.entries(parts()).filter(([, p]) => p).map(([k, p]) => [k, { ...viewOf(p), w: p.w }])); }, get middle() { return middle; }, get layout() { return layout; }, mode, lamp, change, draw, effects, report, meter, zoom: (k) => { near = k; }, camera, get state() { return state; }, get scene() { return scene; }, get poses() { return poses; }, get drawnReady() { return painted.ready(); }, begin, stage, where };
