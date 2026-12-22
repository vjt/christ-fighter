// Browser entry: builds everything and starts the loop.
import { createMatch } from './sim/match.js';
import { IN } from './sim/constants.js';
import { step } from './sim/step.js';
import { parseFlags } from './app/flags.js';
import { createAccumulator, startLoop } from './app/loop.js';
import { createStats } from './app/stats.js';
import { createFps } from './app/fps.js';
import { createRenderer } from './render/renderer.js';
import { fpsBox } from './render/hud.js';
import { createKeyboard } from './input/keyboard.js';
import { createInputManager } from './input/manager.js';
import { withMotions } from './input/motions.js';
import { createGestures } from './input/gesture.js';
import { createGamepad } from './input/gamepad.js';
import { createHands } from './input/hands.js';
import { attachTouch } from './input/touch.js';
import { computeLayout, coveredBy } from './input/touch-layout.js';
import { createShell } from './app/shell.js';
import { createFresh } from './app/fresh.js';
import { createFeedback } from './app/feedback.js';
import { createFilm } from './app/film.js';
import { createGuide } from './app/guide.js';
import { createOptions } from './app/options.js';
import { T } from './data/strings.js';
import { cpuInput } from './ai/cpu.js';
import { createGame } from './app/game.js';
import { AFTER_FIGHT, buildScreen } from './app/menus.js';
import { watchContext } from './app/context.js';
import { createSound } from './audio/player.js';

const flags = parseFlags(location.hash);
const canvas = document.getElementById('game');
const version = document.querySelector('meta[name="sb-build"]')?.content ?? 'dev';

const game = createGame(flags);
// The seed comes from the clock unless the hash fixes it (tests, replays).
let matches = 0;
const fps = createFps(), SLOW = 50; // under this mean, after a match in 3D, he is told that there is a lighter way
function newMatch() {
  fps.reset();
  const seed = flags.seed ? Number(flags.seed) + matches : (Date.now() & 0x7fffffff);
  matches += 1;
  return createMatch({ ...game.config, seed });
}
let state = newMatch();

let layout = computeLayout({ w: window.innerWidth, h: window.innerHeight });
const fine = () => !window.matchMedia('(pointer: coarse)').matches && !flags.touch;
let turned = false; // the pad has just come into his hands, with a page open that speaks of them
let shell = null;
const keyboard = createKeyboard(window);
const gestures = createGestures(() => layout);
const pads = () => (navigator.getGamepads ? navigator.getGamepads() : []);
let kept = null;
try { kept = window.localStorage; } catch { /* the browser keeps nothing */ }
// What the player has in his hands: what he has used last, not what the device is. True if a page that speaks of it is open: it is another one now, and what was pressed goes no farther.
let hands = createHands(fine() ? 'keys' : 'touch');
function holds(way, id = '') {
  if (hands.way === way) return false;
  hands = createHands(way, id);
  if (!tellsHow()) return false;
  uiKey = null; syncUi(); return true;
}
const guide = createGuide(kept), gamepad = createGamepad(pads, (id) => { turned = holds('pad', id); });
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') holds('touch'); }, { capture: true, passive: true });
const options = createOptions(kept, (name) => { if (name === 'sound') sound.follow(); if (name === 'detail') { renderer.detail = options.get('detail'); again(); } }, { sound: ['yes', 'effects', 'no'] });
const sound = createSound({ level: () => options.value('sound') });
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, () => sound.touch(), { capture: true, passive: true }); // which of them counts, each browser has its own mind
// The side the other one is on, for the player's motions; 0 when none is to be read.
function toward() {
  const [f, o] = state.fighters;
  return state.phase === 'fight' && f.y === 0 ? Math.sign(o.x - f.x) || f.facing : 0;
}
const motions = { sees: toward, wanted: () => options.get('arrows') };
const manager = createInputManager([withMotions(keyboard, motions), gestures, withMotions(gamepad, motions)]);
const showTouch = window.matchMedia('(pointer: coarse)').matches || !!flags.touch;
const renderer = createRenderer(canvas, { solid: flags.figures === '3d', detail: options.get('detail'), watch: (sheet) => watchContext(sheet, {
  lost: () => { renderer.lose(); again(); onPause('context'); }, goOn: () => onResume('context'), back: (same) => { renderer.regain(same); again(); onResume('context'); },
}) });
const stats = createStats();
const acc = createAccumulator();

function measure() {
  layout = computeLayout({ w: window.innerWidth, h: window.innerHeight, insets: shell?.insets() });
  renderer.resize(showTouch ? coveredBy(layout) : undefined);
}
measure();
const pendingPresses = [];
attachTouch(canvas, gestures, {
  onPause: () => onPause('user'),
  onAttackPress: (t) => pendingPresses.push(t),
  getLayout: () => layout,
});

// --- screens and pause -----------------------------------------------------------------
const ui = document.getElementById('ui');
let loopCtl = null;
let uiKey = null;
let wasRunning = false;
let sheet = null; // open over another page: 'credits', 'keys', 'card' or 'feedback'
let note = ''; // to say once, on the next screen
const open = (which, say = '') => { sheet = which; note = say; syncUi(); };

const tellsHow = () => sheet === 'keys' || sheet === 'card' || game.screen === 'guide';
function screenKey() {
  if (game.screen === 'fight') return (game.reasons.has('user') || game.reasons.has('hidden')) ? 'pause' : 'fight';
  return game.screen;
}
let store = null;
try { store = window.sessionStorage; } catch { /* the browser keeps nothing: this build stays until the page is opened again */ }
// A newer build is loaded from the title or the select screen, never out of a match.
const fresh = createFresh({
  version, store,
  getPage: () => fetch(location.href, { cache: 'reload' }).then((r) => (r.ok ? r.text() : '')),
});
function renew() {
  if (!fresh.next || feedback.text || !['title', 'select'].includes(game.screen)) return; // what somebody is writing is not thrown away
  if (fresh.asked()) location.reload();
}
const lookForNew = () => fresh.check().then(renew);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lookForNew(); });

// The canonical address, and no other, has the server that takes what players write.
const home = document.querySelector('link[rel="canonical"]')?.href, feedback = createFeedback({ can: home === location.href.split(/[?#]/)[0] });
// All that goes with it: T.feedbackWhat says so to who writes.
function about() {
  const screen = screenKey(), f = fps.fight, size = `${window.innerWidth}x${window.innerHeight}`;
  if (screen === 'title') return { build: version, screen, size };
  return { build: version, screen, chars: game.config.chars.join('-'), level: game.config.cpu[1] ?? undefined, fps: f ? `${f.mean}/${f.worst}` : undefined, size };
}
async function send() {
  const how = await feedback.send(about());
  if (how === 'sent' && sheet === 'feedback') open(null, T.sent);
  return how;
}

const film = createFilm({ store: kept });
const holdFilm = () => film.hold(game.reasons.has('rotate') || document.visibilityState === 'hidden');
document.addEventListener('visibilitychange', holdFilm);

function syncUi() {
  const key = screenKey() + (sheet ? `:${sheet}` : '') + (flags.fps && AFTER_FIGHT.includes(screenKey()) ? ':fps' : '');
  const running = game.screen === 'fight' && !game.paused;
  // what was pressed while the ticks stood still is not a command; directions still held are
  if (running && !wasRunning) { manager.sample(performance.now()); pendingPresses.length = 0; }
  wasRunning = running;
  loopCtl?.setPaused(!running);
  sound.scene(game.screen !== 'fight' ? 'menu' : running ? 'fight' : 'pause');
  if (key === uiKey) return;
  uiKey = key;
  renew();
  ui.replaceChildren();
  const name = screenKey();
  if (name === 'fight') return;
  if (name === 'film') { ui.append(film.show({ fine: fine(), mute: !options.get('sound'), end: () => act('filmEnd') })); return; }
  const sec = buildScreen({ ...game, screen: name }, act, {
    fine: fine(), film: film.can, fps: flags.fps ? fps.fight : null, showIosHint: navigator.standalone === false, sheet, open,
    hands, layout, feedback, send, note, options, solid: !!renderer.solid?.on, slow: fps.fight?.mean < SLOW,
  });
  note = '';
  ui.append(sec);
  // to write is what one came for; on a phone that would cover the page with the keyboard before it is read
  ((sheet === 'feedback' && fine() && sec.querySelector('textarea')) || wayOn())?.focus({ preventScroll: true });
}
function act(type, extra = {}) {
  if (type === 'resumeUser') { game.dispatch({ type: 'resume', reason: 'user' }); game.dispatch({ type: 'resume', reason: 'hidden' }); }
  else game.dispatch({ type, ...extra, ...(type === 'start' && { film: film.due }) });
  const { chars } = game.config;
  if (['fight', 'ladder', 'climb', 'rematch'].includes(type)) { // a thumb still on the stick goes on; a press is dropped by syncUi
    state = newMatch(); renderer.load(chars);
    if (guide.due(hands.way)) game.dispatch({ type: 'guide' });
    else if (renderer.waits(chars)) game.dispatch({ type: 'wait' });
  }
  if (type === 'guided') {
    guide.done(hands.way);
    if (renderer.waits(chars)) game.dispatch({ type: 'wait' });
  }
  if (type === 'next') renderer.load([chars[0]]);
  if (game.screen === 'rung') renderer.load([chars[0], game.ladder.rungs[game.ladder.at]]);
  sheet = null;
  uiKey = null; // the screen may have changed, or only a selection
  syncUi();
  if (type === 'start' || type === 'film') shell.requestImmersive();
}
function onPause(r) { game.dispatch({ type: 'pause', reason: r }); syncUi(); holdFilm(); }
function onResume(r) { game.dispatch({ type: 'resume', reason: r }); syncUi(); holdFilm(); }

shell = createShell({
  onPause, onResume,
  onResize() {
    again(); measure();
    if (tellsHow()) { uiKey = null; syncUi(); } // the controls have moved
  },
  releaseAll: () => manager.releaseAll(),
  isCoarse: () => window.matchMedia('(pointer: coarse)').matches || !!flags.touch,
});
measure();

// The menus by keyboard and pad. A new screen gives the focus to its main button, so Enter alone goes on.
const buttons = () => [...ui.querySelectorAll('button')].filter((b) => b.offsetParent !== null); // those that are seen
function wayOn() { return ui.querySelector('[data-main]') || ui.querySelector('[data-back]') || buttons()[0]; }
const pressFocused = () => (buttons().find((b) => b === document.activeElement) || wayOn())?.click();
function moveFocus(d) {
  const btns = buttons();
  if (btns.length) btns[(btns.indexOf(document.activeElement) + d + btns.length) % btns.length].focus();
}

// Keyboard: Enter presses the button that has the focus, once each time; arrows move it, Esc / P pause and resume.
window.addEventListener('keydown', (e) => {
  const button = ['Enter', 'Space'].includes(e.code); // of the page: these press the one that has the focus, which may have changed by then
  if (holds('keys')) { if (button) e.preventDefault(); return; }
  const name = screenKey();
  if (name === 'film') { // any key; Enter and the space bar would also press the button that comes out
    if (button) e.preventDefault();
    if (!e.repeat) film.skip();
    return;
  }
  if (name === 'guide' && !sheet) { // any key
    if (button) e.preventDefault();
    if (!e.repeat) act('guided');
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (sheet) open(null);
    else if (name === 'fight') onPause('user');
    else if (name === 'pause') act('resumeUser');
    else if (name === 'opponent') act('back');
    else if (name === 'loading') act('quit');
    return;
  }
  if (name === 'fight') return;
  if (e.code === 'Enter') {
    e.preventDefault();
    if (!e.repeat) pressFocused();
  } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
    e.preventDefault();
    moveFocus((e.code === 'ArrowLeft' || e.code === 'ArrowUp') ? -1 : 1);
  }
});

const eventLog = []; // the last events, for the tests
const frameEvents = []; // everything that happened since the last draw (cosmetics only)
let stepSum = 0;
let seenClamped = 0;

function onTick() {
  const t0 = performance.now();
  const human = manager.sample(t0);
  if (gamepad.takePause()) onPause('user');
  if (human & (IN.LIGHT | IN.HEAVY | IN.LOW_LIGHT | IN.LOW_HEAVY)) {
    for (const t of pendingPresses) stats.addInput(t0 - t);
    pendingPresses.length = 0;
  }
  const cpu = state.config.cpu;
  // the match is over: after a short pause on the banner the result screen opens
  if (state.phase === 'matchEnd' && state.phaseTicks >= 120) {
    act('matchEnd', { result: state.result });
    return;
  }
  gestures.setFinishMode(state.phase === 'finish');
  const tapped = state.phase === 'finish' && state.finish.winner === 0 && !cpu[0] && (human & IN.LIGHT);
  step(state, [cpu[0] ? cpuInput(state, 0) : human, cpu[1] ? cpuInput(state, 1) : 0]);
  sound.hear(state);
  const dt = performance.now() - t0;
  // for the eye only: the match does not know of a tap that came too soon
  const early = tapped && !state.events.some((e) => e.type === 'finishBeat') ? [{ type: 'finishEarly' }] : [];
  frameEvents.push(...state.events, ...early);
  for (const e of [...state.events, ...early]) { eventLog.push(e); if (eventLog.length > 300) eventLog.shift(); }
  stats.addStep(dt); stats.tick();
  stepSum += dt;
}

// What the picture depends on while the ticks stand still: it is drawn again only when some of it changes.
let drawn = null;
const again = () => { drawn = null; };
document.addEventListener('visibilitychange', again); // a page left in the background may lose its canvas
canvas.addEventListener('contextrestored', again);
// A link to the page that is open already changes the flags and loads nothing. What is shown follows them at once; who fights, at the next load.
window.addEventListener('hashchange', () => {
  for (const k of Object.keys(flags)) delete flags[k];
  Object.assign(flags, parseFlags(location.hash));
  again(); syncUi();
});

const BACK = IN.LEFT | IN.UP;
let padHeld = -1; // the directions of the last look; all of them during a fight, so that a menu waits for a new one

function onFrame() {
  const t0 = performance.now();
  const still = game.screen !== 'fight' || game.paused;
  if (!still) padHeld = -1;
  else {
    // the ticks are not running: the pad drives the menus (any button = Enter, Start also resumes)
    turned = false; const r = gamepad.poll(), dirs = r.held & ~padHeld;
    padHeld = r.held;
    if (dirs && !turned && screenKey() !== 'fight') moveFocus(dirs & BACK ? -1 : 1);
    const start = gamepad.takePause();
    const name = screenKey();
    if (turned) { /* the page is another one now */ }
    else if (name === 'pause' && start && !sheet) act('resumeUser');
    else if (name === 'film') { if (r.pulses || start) film.skip(); }
    else if (name !== 'fight' && (r.pulses || start)) pressFocused();
  }
  if (renderer.artReady()) { sound.load(); if (game.screen === 'title') film.load(); } // after the pictures, not among them
  if (game.screen === 'loading') {
    const bar = ui.querySelector('progress'); if (bar) bar.value = renderer.part(game.config.chars);
    if (!renderer.waits(game.config.chars)) act('ready');
  } else if (still && matches > 1) renderer.more(); // the models of the others, once he has begun to play
  fps.frame(t0, !still);
  const gv = gestures.view();
  const menu = screenKey() !== 'fight';
  const now = still ? JSON.stringify([menu, matches, state.tick, state.phase, renderer.artCount(), layout, gv]) : null;
  if (still && now === drawn) return;
  drawn = now;
  renderer.draw(state, {
    flags, bare: menu, fps: flags.fps && !still ? { now: fps.now, layout } : null, events: frameEvents,
    overlay: showTouch ? { layout, stick: gv.stick, pressed: gv.pressed, superReady: (state.fighters[state.config.cpu[0] ? 1 : 0].meter >= 1000) } : null,
  });
  frameEvents.length = 0;
  const dt = performance.now() - t0;
  stats.addRender(dt); stats.frame();
  stats.addFrame(stepSum + dt);
  stepSum = 0;
  if (acc.clamped !== seenClamped) { stats.clamp(); seenClamped = acc.clamped; }
}

loopCtl = startLoop({ onTick, onFrame, acc });
syncUi();
lookForNew();

window.__sb = {
  version,
  get state() { return state; },
  get screen() { return game.screen; },
  get paused() { return game.screen !== 'fight' || game.paused; },
  get game() { return game; },
  get layout() { return layout; },
  get log() { return eventLog; },
  get touch() { return gestures.view(); },
  get held() { return manager.held(); },
  get stats() { return stats.summary(); },
  get frameTimes() { return stats.frameTimes(); },
  get artReady() { return renderer.artReady(); },
  get solid() { return renderer.solid; }, // the bodies in 3D: { count, on }, how many models are here and whether this match is made of them; null without them
  get filmReady() { return film.due; },
  get sound() { return sound.now; },
  get sight() { return renderer.sight; }, // the flat view of the stage: where the camera is
  get hudMetrics() { return renderer.hudMetrics(); },
  get fps() { return { now: fps.now, fight: fps.fight, box: fpsBox(renderer.view, layout) }; },
  get ring() { return renderer.ring(); },
};
