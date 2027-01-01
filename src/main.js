// Browser entry: builds everything and starts the loop.
import { createMatch } from './sim/match.js';
import { IN } from './sim/constants.js';
import { parseFlags } from './app/flags.js';
import { createAccumulator, startLoop } from './app/loop.js';
import { createStats } from './app/stats.js';
import { createFps } from './app/fps.js';
import { createRenderer } from './render/renderer.js';
import { wear } from './render/palette.js';
import { paceOf } from './render/pace.js';
import { shownOf } from './render/touch-overlay.js';
import { createLate, placeOf } from './render/late.js';
import { fpsBox } from './render/hud.js';
import { createKeyboard } from './input/keyboard.js';
import { createInputManager } from './input/manager.js';
import { toward, withMotions } from './input/motions.js';
import { createGestures } from './input/gesture.js';
import { createGamepad } from './input/gamepad.js';
import { createHands } from './input/hands.js';
import { attachTouch } from './input/touch.js';
import { computeLayout, coveredBy } from './input/touch-layout.js';
import { createShell } from './app/shell.js';
import { createCount } from './app/count.js';
import { createFresh } from './app/fresh.js';
import { createFilm } from './app/film.js';
import { FILM } from './data/film.js';
import { rateOf } from './app/line.js';
import { createOptions } from './app/options.js';
import { FAMILY, WEIGHTS } from './data/font.js';
import { getChar } from './data/roster.js';
import { T } from './data/strings.js';
import { createGame } from './app/game.js';
import { buildPage, pageOf, SCREENS } from './app/screens.js';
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
  const match = createMatch({ ...game.config, seed }); wear(match, game.config.clothes); if (game.mode === 'lessons') pages.lessons.begin(match);
  if (game.mode === 'versus') match.versus = true;
  return match;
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
  if (hands.way === way && hands.id === id) return false;
  hands = createHands(way, id); ui.dataset.way = notice.dataset.way = way;
  if (!here().hands) return false;
  anew(); return true;
}
const gamepad = createGamepad(pads, { used: (id) => { turned = holds('pad', id); }, pressed: () => { sound.touch(); shell.here(); } });
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') holds('touch'); }, { capture: true, passive: true });
const spare = !!navigator.connection?.saveData; // who pays for what comes, and says so, gets nothing that he may not need. Safari does not say it
const options = createOptions(kept, (name) => { if (name === 'sound') sound.follow(); if (name === 'detail') { renderer.detail = options.value('detail'); again(); } },
  { sound: ['yes', 'effects', 'no'], detail: ['yes', 'no', 'painted'] }, { detail: spare ? 'painted' : 'yes', swiped: 'no' }); // `swiped`: a special was done on this glass. 3D for everybody; who pays for what comes, and says so, gets it if he asks for it
// Whether the fight shows how a special is done: to a person who plays on the glass, and has never done one there.
const hinted = () => hands.way === 'touch' && !options.get('swiped') && ['intro', 'fight'].includes(state.phase) && state.config.cpu.some((c) => !c);
const hungry = () => !spare && sheet !== 'radio' && renderer.hungry(); // the first two models go before the music of the pages, not before the radio; the others come after it
// The voices that only the site has: their table is named by the page, which nobody keeps, and by nothing else. So they are gone for everybody as soon as the page does not name it (tools/deploy.sh --made).
const real = document.querySelector('meta[name="sb-voices"]')?.content;
const sound = createSound({ real: real ? new URL(real, document.baseURI).href : null, level: () => options.value('sound'), free: (begun) => !watched() && !renderer.needs() && (begun || !hungry()), home: (two) => placeOf(two, game.config.place) });
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, () => sound.touch(), { capture: true, passive: true }); // which of them counts, each browser has its own mind
const motions = { sees: () => toward(state), wanted: () => options.get('arrows') };
const manager = createInputManager([withMotions(keyboard, motions), gestures, withMotions(gamepad, motions)]);
const players = [0, 1].map((i) => createInputManager([withMotions(gamepad.player(i), { ...motions, sees: () => toward(state, i) })]));
function sample(t) {
  if (!state.versus) return [manager.sample(t), 0];
  gamepad.poll();
  return players.map((player) => player.sample(t));
}
const showTouch = window.matchMedia('(pointer: coarse)').matches || !!flags.touch;
// What moves a match and who plays it come late, by the doors of the renderer (render/renderer.js), which hold it until they are here.
let step = null, cpuInput = null, tape = null; // and what is played, kept for the board
const doors = {
  '../sim/step': { holds: true, open(file) { ({ step } = file); } },
  '../ai/cpu': { holds: true, open(file) { ({ cpuInput } = file); } },
  '../app/tape': { holds: true, open(file) { tape = file.createTape(game); } },
};
const renderer = createRenderer(canvas, { doors, solid: flags.figures !== 'painted', detail: options.value('detail'), watch: (sheet) => watchContext(sheet, {
  lost: () => { if (!renderer.lose()) return; again(); onPause('context'); }, // a painted match goes on
  goOn: () => onResume('context'), back: (same) => { renderer.regain(same); again(); onResume('context'); },
}) });
const stats = createStats();
const acc = createAccumulator({ rate: () => paceOf(state) });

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
const ui = document.getElementById('ui'), notice = document.getElementById('notice'); ui.dataset.way = notice.dataset.way = hands.way;
const asks = () => game.reasons.has('notice'); // the notice is still over everything: then its two buttons are all that can be pressed
let loopCtl = null;
let uiKey = null, shown = null; // the page that is there, or null: it has to be made again; and which one was made last
let moving = false, pointed = false; // the last click on a page: it comes from a move of the focus, or from a pointer
let wasRunning = false;
let sheet = null; // open over another page: 'credits', 'keys', 'rules', 'card', 'radio', 'feedback', 'board' or 'name'
let note = ''; // to say once, on the next screen
const open = (which, say = '') => { sheet = which; note = say; syncUi(); };
const here = () => (asks() ? {} : pageOf(game, sheet)), anew = () => { uiKey = null; syncUi(); }; // the page that is open; the same page, made again
// What the pages may need (screens.js).
const app = () => ({
  missing: gamepad.missing,
  get padLabels() {
    if (gamepad.missing !== -1) return [];
    return gamepad.picks?.map((pad) => {
      const h = createHands('pad', pad.id);
      return { confirm: h.all('KH')[0], moves: h.all('L')[0], map: h.all('H')[0] };
    });
  },
  game, act, open, lookForNew, writes, mail, alone, want, pages, done: tape?.done ?? null, film, ending, hands, layout, options, renderer, note, fine: fine(), pause: () => onPause('user'), immersive: () => shell.requestImmersive(),
  map, moving: () => moving, seen: away() ? 0 : performance.now() - since, showIosHint: navigator.standalone === false, fps: flags.fps ? fps.fight : null, solid: !!renderer.solid?.on, slow: fps.fight?.mean < SLOW,
});
let store = null;
try { store = window.sessionStorage; } catch { /* the browser keeps nothing: this build stays until the page is opened again */ }
// A newer build is loaded from the title or the select screen, never out of a match.
const fresh = createFresh({
  version, store,
  getPage: () => fetch(location.href, { cache: 'reload' }).then((r) => (r.ok ? r.text() : '')),
});
function renew(may = SCREENS[game.page].renews) {
  if (!may || !fresh.next || pages.feedback?.text || pages.board?.waits) return; // what somebody is writing is not thrown away, nor what waits for the board and could not be kept
  if (fresh.asked()) location.reload();
}
// `may()`: whether it may be loaded from here, when it is known that there is one.
const lookForNew = (may) => fresh.check().then(() => renew(may?.()));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lookForNew(); });

// The canonical address, and no other, has the servers that take what players write, and the board.
const writes = document.querySelector('link[rel="canonical"]')?.href === location.href.split(/[?#]/)[0];
// Out of a release (tools/release/pack.sh), on the server of somebody else, there may be a board; nobody reads letters there, and nobody counts the matches.
const mail = writes && !document.querySelector('meta[name="sb-release"]');
// Whether he may have all of it here, to play without a network (offline.js): the page of a build says so, and the browser has what it takes, only with https.
// Not on a TV with Batocera, which has a network: only its page has no pointer anywhere (tools/batocera/kiosk.py).
const alone = !!document.querySelector('meta[name="sb-offline"]') && !!navigator.serviceWorker && !!window.caches && getComputedStyle(document.documentElement).cursor !== 'none';
const count = createCount({ on: mail && version !== 'dev' && !flags.poses });
// All that goes with it: WORDS.what (feedback.js) says so to who writes.
function about() {
  const screen = game.page, f = fps.fight, size = `${window.innerWidth}x${window.innerHeight}`;
  if (screen === 'title') return { build: version, screen, size };
  return { build: version, screen, chars: game.config.chars.join('-'), level: game.config.cpu[1] ?? undefined, fps: f ? `${f.mean}/${f.worst}` : undefined, size };
}
// What comes late (render/late.js), and of it the pages that come at the first press that wants them. One opens if one is still where one pressed; if it did not come, that is said, and the next press asks again.
const { ask } = createLate(), pages = {}, MAKES = {
  feedback: (file) => file.createFeedback({ about, gone: (say) => { if (sheet === 'feedback') open(null, say); } }),
  lessons: (file) => file.createLessons({ store: kept, hands: () => hands, glass: () => showTouch && layout, act }),
  radio: (file) => file.createRadio(sound),
  offline: (file) => file.createOffline({ free: () => !renderer.needs() && !watched(), changed: () => { if (sheet === 'offline') anew(); } }),
  board: (file) => file.createBoard({ store: kept, build: version, changed: (to) => { if (sheet !== 'board') return; if (to) open(to); else anew(); } }),
};
const bring = (name) => ask(`../app/${name}`).then((file) => (pages[name] ??= MAKES[name](file)));
function want(name, page = name) { // `page`: the one of its pages that is to be opened
  const at = uiKey, show = () => (page in SCREENS ? act(page) : open(page)); // a screen of the game (game.js), or a sheet over the one that is there
  if (pages[name]) show();
  else bring(name).then(() => { if (uiKey === at) show(); }, () => { if (uiKey === at) { note = T.notComing; anew(); } });
}

const rate = () => rateOf(performance.getEntriesByType('resource')), film = createFilm({ file: 'intro.mp4', is: FILM, key: 'sb-film', store: kept, spare, rate });
// The film at the top of the ladder comes with the ladder, its code too. If that did not come, it is asked for again at a press.
let ending = null, asksEnding = false;
function askEnding() {
  if (ending || asksEnding || !game.ladder) return;
  asksEnding = true; ask('../app/ending').then((file) => { ending = file.createEnding({ game, spare, rate, store: kept, free: () => !renderer.needs() && renderer.all() && !sound.waits(game.config.chars) }); }, () => { asksEnding = false; });
}
const watched = () => !!{ film, ending: ending?.film }[game.screen]?.busy; // somebody looks at a film that is still on its way: the line is for it
const covered = () => asks() || game.reasons.has('rotate'); // something of index.html is over the page
const away = () => covered() || document.visibilityState === 'hidden'; // nobody sees the page, or not as it is
let since = 0, gone = false; // when the page that is open came in sight, the last time; and whether nobody saw it when that was last asked: a window that only changes its size asks too
function hold() { const out = away(); film.hold(out); ending?.film?.hold(out); sound.hold(out); if (gone && !out) since = performance.now(); gone = out; }
document.addEventListener('visibilitychange', hold);

function syncUi() {
  const key = game.page + (sheet ? `:${sheet}` : '') + (flags.fps && here().fps ? ':fps' : '');
  const running = game.screen === 'fight' && !game.paused; renderer.busy = game.screen === 'fight'; ui.inert = covered(); // what is under it is not there for who hears the page, either
  // what was pressed while the ticks stood still is not a command; directions still held are
  if (running && !wasRunning) {
    if (state.versus) for (const player of players) player.releaseAll();
    sample(performance.now()); pendingPresses.length = 0;
  }
  wasRunning = running;
  loopCtl?.setPaused(!running);
  if (!SCREENS[game.screen].listens) sound.scene(game.screen === 'fight' ? (running ? 'fight' : 'pause') : sheet === 'radio' ? 'radio' : SCREENS[game.screen].music && !game.result ? 'menu' : 'quiet');
  if (key === uiKey) return;
  // Who chooses with a key, or with what reads the page to him, stays on what he has chosen; when that was chosen already, he goes on. A finger and a mouse have no place of theirs.
  const at = key === shown && !pointed ? buttons().findIndex((b) => b === document.activeElement && (moving || b.dataset.keepFocus || b.getAttribute('aria-pressed') === 'false')) : -1;
  uiKey = shown = key; since = performance.now();
  renew();
  ui.replaceChildren();
  const sec = buildPage(pageOf(game, sheet), app());
  if (!sec) return;
  note = '';
  ui.append(sec); wardrobe?.put();
  // to write is what one came for; on a phone that would cover the page with the keyboard before it is read
  (buttons()[at] || (fine() && sec.querySelector('textarea')) || wayOn())?.focus({ preventScroll: true });
}
// The map of the places and the clothes come late: no page waits for them, and without them none speaks of them. What did not come is asked for again at a press.
let map = null, mapAt = '', wardrobe = null; // 'coming', 'here' or 'lost'
function askMap(again = false) {
  if (mapAt && !again) return;
  if (!wardrobe) ask('../app/wardrobe').then((file) => { wardrobe ??= file.createWardrobe({ game, ui, store: kept, spare, said: flags.clothes }); }, () => {});
  if (mapAt && mapAt !== 'lost') return;
  if (alone && navigator.serviceWorker.controller) bring('offline').then((page) => page.goOn()).catch(() => {}); // he has asked for it once
  if (writes && Object.keys(kept ?? {}).some((k) => k.startsWith('sb-wait '))) bring('board').catch(() => {}); // what he has played without a net goes to the board
  mapAt = 'coming'; ask('../app/map').then((file) => { map = file.createMap({ spare }); mapAt = 'here'; }, () => { mapAt = 'lost'; });
}
const likely = () => game.likely, before = (two) => film.busy || watched() || (!hungry() && sound.waits(two)); // for renderer.ahead(): who may be needed, and what goes before them
let bout = game.bout;
// No match goes on without what it needs: else the page that waits comes, in the middle too, if the graphics chip is gone.
const halt = () => { if (loopCtl && game.screen === 'fight' && !game.paused && !flags.poses && renderer.waits(game.config.chars)) game.dispatch({ type: 'wait' }); };
// What the player asks for on a page.
function act(type, extra = {}) {
  const from = game.screen, ended = game.result;
  if ((type === 'resume' || type === 'fight') && gamepad.missing >= 0) return;
  game.dispatch({ type, map: !!map, ...extra }); wardrobe?.dress(); if (mapAt) askMap(true); askEnding();
  if (from !== game.screen && (game.screen === 'pair' || game.screen === 'select')) gamepad.pair(game.screen === 'pair');
  if (from === 'fight' && game.screen !== 'fight') sound.scene('quiet'); // the page that comes may leave what is heard as it was
  if (game.bout !== bout) { bout = game.bout; state = newMatch(); renderer.load(game.config.chars, game.config.place, game.config.clothes); // a thumb still on the stick goes on; a press is dropped by syncUi
    if (writes && game.config.cpu[1]) bring('board').then((board) => board.look(), () => { /* who presses its button asks for it again */ }); }
  halt();
  const next = SCREENS[game.screen].wants?.(game); if (next) renderer.load(next, null, game.config.clothes);
  sheet = null; if (extra.lost && game.screen === 'summit') note = T.notComing;
  if (game.screen !== from && ['result', 'summit'].includes(game.screen)) sheet = pages.board?.after(tape.done) ?? null; // it is over: his name and the board, as in an arcade
  anew(); // the screen may have changed, or only a selection
  if ((ended && !game.result) || game.screen === 'ending') sound.farewell();
  if (from === 'guide' && game.screen !== 'guide') ending?.film?.touched(); // this press is what lets the film be heard after the match, when nobody touches anything
  if ((from === 'guide') !== (game.screen === 'guide')) sound.meet(game.screen === 'guide' ? game.config.chars : null);
}
function onPause(r, player = 0) { game.dispatch({ type: 'pause', reason: r, player }); syncUi(); hold(); }
let poster = false; // the page was opened with the phone upright, and the film has not had its turn yet
// Its turn is when the phone is turned, and he has said yes to the notice, or, if they were not here yet, when the pictures of the game are: then the line is free, and one knows how fast it is. It is decided once.
function roll() {
  if (!poster || covered() || !renderer.artReady()) return;
  poster = false; if (game.page === 'title' && !sheet && film.rolls()) act('film');
}
function onResume(r) {
  game.dispatch({ type: 'resume', reason: r }); halt(); syncUi(); hold();
  roll();
}

shell = createShell({
  onPause, onResume,
  onResize() {
    again(); measure();
    if (here().hands) anew(); // the controls have moved
  },
  onPoster() { film.touched(); shell.requestImmersive(); },
  releaseAll: () => manager.releaseAll(),
  isCoarse: () => window.matchMedia('(pointer: coarse)').matches || !!flags.touch,
});
measure();
poster = game.reasons.has('rotate') && game.page === 'title'; if (poster) film.wanted();

// What is heard of a press on a page is said by what it did: a fight begins, a page over another is closed, or else `kind`, if it is anything.
const seen = () => ({ on: SCREENS[game.page], sheet });
function heard(was, kind) {
  if (was.on.still) return;
  const id = !was.on.fights && SCREENS[game.page].fights ? 'menu_fight' : was.sheet && !sheet ? 'menu_back' : kind;
  if (id) sound.press(id);
}
function doing(kind, what) { const was = seen(); what(); heard(was, kind); }
const goBack = (page) => { if (page.back) doing('menu_back', () => page.back(app())); };
let was = null; // what was seen before the click
ui.addEventListener('click', ({ detail }) => { was = seen(); pointed = detail > 0; }, true);
ui.addEventListener('click', ({ target }) => { const b = target.closest('button'); if (!moving) heard(was, b && (b.textContent === T.back ? 'menu_back' : 'menu_pick')); });

// The menus by keyboard and pad. A new screen gives the focus to its main button, or to the one that it says (data-first), so Enter alone goes on.
function buttons() { return [...(asks() ? notice : ui).querySelectorAll('button')].filter((b) => b.offsetParent !== null && !b.disabled); } // those that are seen
function wayOn() { const on = asks() ? notice : ui; return on.querySelector('[data-first]') || on.querySelector('[data-main]') || on.querySelector('[data-back]'); }
const lit = () => buttons().find((b) => b === document.activeElement), pressFocused = () => (lit() || wayOn())?.click();
// One button on or back. In a row of which one is chosen (`data-of`: the saints, the difficulty) what has the focus is chosen: one comes in on it, and goes out with up and down (`across`), or, if they stand in a column (`data-column`), with left and right;
// where the saints stand in two rows (`line`), first to the nearest of the other. Both rows are in the middle: that is who has the same `place`, or the last one.
function moveFocus(d, across) {
  // The pad can go right to the side action. Keyboard users have Tab and the original arrows.
  const side = hands.way === 'pad' && !across;
  const all = buttons().filter((b) => side || !b.dataset.side);
  const at = all.indexOf(!side && document.activeElement?.dataset.side ? wayOn() : document.activeElement), next = (i) => (i + d + all.length) % all.length;
  if (!all.length) return;
  const row = (b) => (b?.dataset.of ? all.filter((x) => x.dataset.of === b.dataset.of) : []), inside = row(all[at]);
  const { line, place } = all[at]?.dataset ?? {}, off = (b) => Math.abs(b.dataset.place - place), [near] = across ? inside.filter((b) => b.dataset.line - line === d).sort((a, b) => off(a) - off(b)) : [];
  let to = near ? all.indexOf(near) : next(inside.length && across !== !!all[at].dataset.column ? all.indexOf(inside.at(d > 0 ? -1 : 0)) : at);
  if (row(all[to]).length && !inside.includes(all[to])) to = all.indexOf(row(all[to]).find((b) => b.getAttribute('aria-pressed') === 'true') ?? all[to]);
  all[to].focus();
  if (inside.includes(all[to])) { moving = true; all[to].click(); moving = false; } // the page is made again
  if (to !== at) heard(seen(), 'menu_move');
}

// The notice (index.html) keeps the answer by itself, and shows what is under it. All comes meanwhile as if it were not there, but nothing begins and nothing is heard.
if (document.documentElement.dataset.notice === 'yes') notice.remove();
else {
  onPause('notice'); (lit() || wayOn()).focus({ preventScroll: true }); // he may be on one of them already
  wayOn().addEventListener('click', () => { if (poster) film.touched(); notice.remove(); onResume('notice'); wayOn()?.focus({ preventScroll: true }); });
}

// Keyboard: Enter and the space bar press the button that has the focus, once each time; arrows move it, Esc / P pause and resume, and go back, once each time too. Where a page asks for any key, one that writes something goes on:
// not Tab, which moves the focus as the arrows do, nor Shift, nor the volume, nor what is pressed with Ctrl or Cmd.
window.addEventListener('keydown', (e) => {
  const button = ['Enter', 'NumpadEnter', 'Space'].includes(e.code), writes = e.key?.length === 1 && !(e.ctrlKey || e.metaKey || e.altKey);
  if (holds('keys')) { if (button) e.preventDefault(); return; } // the browser would press the button that comes out
  if (button && document.activeElement?.tagName === 'A') return; // the browser opens it
  const page = here(), back = !e.repeat && (e.code === 'Escape' || e.code === 'KeyP'); // one page at each press, however long
  if (page.plays) { if (back) goBack(page); return; }
  if (button || (writes && (page.any || page.calls)) || (e.code === 'Escape' && page.any)) {
    e.preventDefault();
    if (e.repeat) return;
    if (page.any && !(button && lit())) doing(null, () => page.any(app())); else pressFocused();
  } else if (back) goBack(page);
  else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
    e.preventDefault();
    moveFocus((e.code === 'ArrowLeft' || e.code === 'ArrowUp') ? -1 : 1, e.code === 'ArrowUp' || e.code === 'ArrowDown');
  }
});

const eventLog = []; // the last events, for the tests
const frameEvents = []; // everything that happened since the last draw (cosmetics only)
let stepSum = 0;
const BLOWS = IN.LIGHT | IN.HEAVY | IN.LOW_LIGHT | IN.LOW_HEAVY, ANY = BLOWS | IN.SPECIAL | IN.SUPER;
let seenClamped = 0;

function onTick() {
  const t0 = performance.now();
  const [human, other] = sample(t0);
  const pause = gamepad.takePause();
  if (state.versus && (pause || gamepad.missing >= 0)) { onPause('user', gamepad.picks[1]?.pause ? 1 : 0); return; }
  if (pause) onPause('user');
  if (!state.versus && hands.way === 'pad' && !gamepad.here) { note = T.padGone; onPause('user'); } // nobody holds him now
  if (human & BLOWS) {
    for (const t of pendingPresses) stats.addInput(t0 - t);
    pendingPresses.length = 0;
  }
  const cpu = state.config.cpu;
  // the match is over: after a short pause on the banner the result screen opens
  if (state.phase === 'matchEnd' && state.phaseTicks >= 120) {
    act('matchEnd', { result: state.result, ending: !!ending?.film?.rolls() });
    return;
  }
  gestures.setFinishMode(state.phase === 'finish' || state.phase === 'fatality'); // in its last picture too: the buttons are not seen there, and any finger skips it
  const tapped = state.phase === 'finish' && !cpu[state.finish.winner] && ((state.finish.winner === 0 ? human : other) & IN.LIGHT);
  // who has lost to the computer has seen its finisher often enough: once it is done, a press of his goes on to the end of the match, all in one. Between two people the winner has earned it.
  const enough = state.phase === 'fatality' && cpu[state.finish.winner] && !cpu[1 - state.finish.winner] && (human & ANY), happened = [];
  do {
    step(state, [cpu[0] ? cpuInput(state, 0) : human, cpu[1] ? cpuInput(state, 1) : game.mode === 'lessons' ? pages.lessons.play() : other]);
    tape.hear(human, state); count.match(state, game.ladder); sound.hear(state); happened.push(...state.events);
  } while (enough && state.phase === 'fatality');
  // on the glass there is one way to a special, the swipe: who has found it is not shown it any more
  if (hinted() && happened.some((e) => e.type === 'swing' && !cpu[e.idx] && getChar(state.fighters[e.idx].charId).moves[e.move].kind === 'special')) options.toggle('swiped');
  const dt = performance.now() - t0;
  // for the eye only: the match does not know of a tap that came too soon
  const early = tapped && !happened.some((e) => e.type === 'finishBeat') ? [{ type: 'finishEarly' }] : [];
  frameEvents.push(...happened, ...early);
  for (const e of [...happened, ...early]) { eventLog.push(e); if (eventLog.length > 300) eventLog.shift(); }
  stats.addStep(dt); stats.tick();
  stepSum += dt;
}

// What the picture depends on: it is drawn again only when some of it changes. All that moves in it goes by the ticks, so a screen that is faster than they are shows the same one twice.
// What is written on a canvas does not change by itself when our letters come: the scene is drawn again then, and the page that writes on one is made again.
let letters = false;
Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 16px ${FAMILY}`))).then(() => { letters = true; if (here().hands) anew(); }, () => { /* those of the device stay */ });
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
function chooseFighters() {
  const pads = gamepad.picks;
  const steps = pads.map(({ dirs }) => Number(!!(dirs & IN.RIGHT)) - Number(!!(dirs & IN.LEFT)));
  if (steps.some(Boolean)) doing('menu_move', () => act('cycle', { steps }));
  // Physical face buttons, not attack bits: the triggers also produce pairs of attacks.
  const pressed = (button) => pads.findIndex(({ fresh }) => fresh.includes(button));
  if (pressed(1) >= 0) return goBack(here());
  const player = pressed(2);
  if (player >= 0) { game.dispatch({ type: 'inspect', player }); open('card'); return; }
  if (map && pressed(3) >= 0) { act('map'); return; }
  pads.forEach(({ dirs }, i) => {
    if (dirs & (IN.UP | IN.DOWN)) ui.querySelectorAll('.fighter-pick')[i]?.querySelector('.wear')?.querySelector('button')?.click();
  });
  if (pressed(0) >= 0 || pads.some(({ pause }) => pause)) doing('menu_pick', () => act('fight'));
}
let padHeld = -1; // the directions of the last look; all of them during a fight, so that a menu waits for a new one

const stands = () => game.screen !== 'fight' || game.paused; // the ticks are not running
function onFrame() {
  const t0 = performance.now(), events = frameEvents.splice(0); // taken now: a frame that breaks leaves none behind, and the next does not have more of them
  const still = stands();
  if (!still) padHeld = -1;
  else {
    // the pad drives the menus: the right button of the four is Esc, any other is Enter, and Start also resumes
    const missing = gamepad.missing, pairing = game.page === 'pair';
    const owner = game.page === 'pause' && game.mode === 'versus' && missing < 0 ? game.inspect : undefined;
    turned = false; const r = gamepad.poll({ pairing, owner }), dirs = r.held & ~padHeld;
    padHeld = r.held;
    const start = gamepad.takePause(), page = here();
    if (!covered() && gamepad.missing >= 0) {
      // Pads can fall asleep on any page, including a card over the pause menu.
      // The press claiming a seat is consumed here, never by the next page or the fight.
      gamepad.join();
      if (pairing && gamepad.missing < 0) act('paired');
      else if (missing !== gamepad.missing) anew();
      else if (page.lost && start) act('quit'); // no attack of the remaining player may end the match
      else if (!page.lost && r.back) goBack(page);
    } else if (!sheet && !covered() && game.mode === 'versus' && game.page === 'opponent') chooseFighters();
    else {
      if (dirs && !turned && !page.plays) moveFocus(dirs & BACK ? -1 : 1, !!(dirs & (IN.UP | IN.DOWN)));
      if (turned || !(start || r.pulses || (page.calls && r.any))) { /* the page is another one now, or nothing is pressed */ }
      else if (page.any) doing(null, () => page.any(app()));
      else if (page.plays) { /* the phone is upright: there is no page to press on */ }
      else if (r.back && !page.calls) goBack(page);
      else if (start && page.start) page.start(app());
      else pressFocused();
    }
  }
  roll();
  if (still) { SCREENS[game.page].frame?.(app(), ui.children[0]); if (sheet) here().frame?.(app()); }
  if (renderer.artReady() && !(film.busy && (poster || game.page === 'film'))) { renderer.look(); sound.load(); askMap(); } // after the pictures, not among them, and after the film for who opens the page upright; the look of a fight before the sounds
  sound.line(); if (game.page !== 'title') { film.leave(); poster = false; }
  ending?.frame(); map?.frame(renderer);
  if (!spare) renderer.ahead(likely, before);
  fps.frame(t0, !still);
  const gv = gestures.view();
  const menu = game.page !== 'fight';
  const now = JSON.stringify([letters, menu, matches, state.tick, state.phase, renderer.artCount(), layout, gv, flags.fps && !still ? fps.now : null]);
  if (now === drawn) return;
  drawn = now;
  renderer.draw(state, {
    flags, bare: menu, points: tape?.points(state) ?? null, fps: flags.fps && !still ? { now: fps.now, layout } : null, events,
    overlay: showTouch && !state.versus ? { layout, stick: gv.stick, pressed: gv.pressed, superReady: (state.fighters[state.config.cpu[0] ? 1 : 0].meter >= 1000), shown: shownOf(state), hint: hinted() && game.mode !== 'lessons' } : null,
  });
  const dt = performance.now() - t0;
  stats.addRender(dt); stats.frame();
  stats.addFrame(stepSum + dt);
  stepSum = 0;
  if (acc.clamped !== seenClamped) { stats.clamp(); seenClamped = acc.clamped; }
}

renderer.choose(state); // the pictures of the title are asked for before its first frame: a page that is not in sight has none
// A page that begins with a fight: the first tick waits for what no match begins without (renderer.js). It is here in a moment; if it does not come, the page that waits says so.
if (game.screen === 'fight') await renderer.things(flags.poses ? null : game.config.chars, game.config.clothes);
loopCtl = startLoop({ onTick, onFrame, acc }); halt();
syncUi(); count.opened();
lookForNew();

window.__sb = {
  version,
  get state() { return state; },
  get screen() { return game.screen; },
  get paused() { return stands(); },
  get game() { return game; },
  get layout() { return layout; },
  get log() { return eventLog; },
  get touch() { return gestures.view(); },
  get held() { return manager.held(); },
  get stats() { return stats.summary(); },
  get frameTimes() { return stats.frameTimes(); },
  get artReady() { return renderer.artReady(); },
  get map() { return mapAt; }, // the map of the places: '' until it is asked for, then 'coming', and 'here' or 'lost'
  get clothes() { return !!wardrobe; },
  get look() { return renderer.look(); }, // the look of a fight: a promise, kept when it is here or did not come. Who reads this asks for it
  get things() { return renderer.things(); }, // the same, for what no match begins without
  get solid() { return renderer.solid; }, // the bodies in 3D: { count, on }, how many models are here and whether this match is made of them; null without them
  get filmReady() { return film.due; },
  get sound() { return sound.now; },
  get done() { return tape?.done ?? null; }, // what has just been played and may go on the board (app/tape.js)
  get sight() { return renderer.sight; }, // the flat view of the stage: where the camera is
  get hudMetrics() { return renderer.hudMetrics(); },
  get fps() { return { now: fps.now, fight: fps.fight, box: fpsBox(renderer.view, layout) }; },
  get ring() { return renderer.ring(); },
};
