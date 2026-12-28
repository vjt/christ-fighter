import { createCamera } from './camera.js';
import { computeView } from './view.js';
import { createStill } from './figures/still.js';
import { drawFps, drawHud, hudMetrics, createComboTracker, createFinishSign, ringAt } from './hud.js';
import { drawTouchOverlay } from './touch-overlay.js';
import { late, PICTURES, placeOf } from './late.js';
import { loadFaces } from './face.js';
import { loadAhead } from './picture.js';
import stable from './arenas/stable.js';
import { createStage } from './arenas/stage.js';
import { dressed, pickedOf, settle } from './palette.js';
import { createArt } from './skin-cutout.js';

// What a fight has and the title has not is not in the first page: late.js has its files, and here are its doors, the files that are asked for and give the rest.
// The things of a fight (fight.js) hold it, the bodies and how they move with them: until they are here the scene is at rest, with nobody in it but the picture of the title, and no match begins. Its look (look.js) is ornament.
const REST = { watch() {}, note() {}, bleed() {}, placed: (state) => state.fighters, held: (state, placed) => placed, cast: () => NONE, doubles: () => NONE, tops: () => ({ apex: 0, crown: 0 }), floor() {}, behind() {}, front() {}, over() {} };
// A fight without its look: no stop and no shake of a blow, no moment of a super and nothing it is made of, no camera on a K.O., no counter of a combo and no word of a blow, and a double is gone at once; the big words are there, and do not come in.
const STILL = { dx: 0, dy: 0 }, NONE = [];
const PLAIN = { note() {}, shake: () => STILL, blows: () => NONE, struck: (state, actors) => actors, flash: () => null, shot: () => null, behind() {}, front() {}, over() {}, slam: () => 1, tells: () => false };

// `solid`: the bodies may be in 3D, when their models are here. Then there are three sheets, of the same size, moved by the same view: what is behind the bodies, the bodies,
// and what is in front of them, which is `canvas` and takes the touches. Else all of it is on `canvas`.
// `detail`: what the player has chosen. 'yes': a match in 3D has the bodies' shadows on themselves and on each other, and as many pixels as the screen; 'no': flat shadows, and a pixel for a point;
// 'painted': no 3D, from the next match on, and nothing of it is asked for. `watch(sheet)`: called with the sheet of the bodies, once there is one. `doors`: more of DOORS, of who asks for a renderer.
export function createRenderer(canvas, { solid: able = false, detail = 'yes', watch = () => {}, doors = {} } = {}) {
  const ctx = canvas.getContext('2d');
  let cssW = 0, cssH = 0, dpr = 1;
  let view = computeView(1, 1), sight = view; // of the screen, where the bars are; and of the stage
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => lessMotion.matches, camera = createCamera({ calm, tops: (char) => things.tops(char) });
  let stage = createStage({ calm, camera, blows: (state) => look.blows(state) }); stage.enter(stable); // where they fight, one place at a time: the stable, where the title is. When the door of the places is here it is that, which has this
  let things = REST, look = PLAIN;
  // One more door is one more line. `holds`: no match begins without it; `early`: none waits for it, but it is of a match, and asked for when one is made;
  // `open(file)`: what is made of the file, when it is here with all that it needs.
  const DOORS = {
    fight: { holds: true, open(file) { things = file.createFight({ calm, reach: (state, i) => figures.reach?.(i) }); Object.assign(painted, file.createPainted({ calm, art })); } },
    look: { holds: false, open(file) { look = file.createLook({ calm, solid: () => figures !== painted }); } },
    'arenas/door': { holds: false, early: true, open(file) { stage = file.createPlaces(stage, stable, late.ask); if (bound) stage.go(asked, wish); } }, // a page that begins with a fight is in the stable
    ...doors,
  };
  const holding = Object.keys(DOORS).filter((name) => DOORS[name].holds), at = {}, came = {}; // by door: 'coming', 'here' or 'lost'; and a promise that says whether it came
  // Asks for a door that nobody has asked for; or `again`, for one that did not come. Gives that promise.
  function ask(name, again = false) {
    if (!at[name] || (again && at[name] === 'lost')) {
      at[name] = 'coming';
      came[name] = late.ask(name).then((file) => { DOORS[name].open(file); at[name] = 'here'; return true; }, () => { at[name] = 'lost'; return false; });
    }
    return came[name];
  }
  // Where a match is fought is known when it is made, and no match waits for its place: its code and its pictures are asked for then, at once,
  // beside the door and not after it. The stage of the places takes the pictures from picture.js.
  let bound = null; // the place that was asked for so, last
  function towards(id) {
    if (id === bound) return;
    bound = id; const names = PICTURES[id] ?? [];
    if (names.length) late.ask(`arenas/${id}`).catch(() => {}); // the door says what became of it
    loadAhead(names.map((name) => `assets/arenas/${id}/${name}.webp`));
  }
  // Whether a match between these two is painted, as far as it is known. One that is fought is what it is; while the models may still come it is not.
  const paints = (ids) => (match?.tick > 0 && asked === fought ? figures === painted : !wants || plain || broken || (!solid && !coming) || !!solid?.lost(ids));
  // What a match waits for, the files that hold it and, painted, the pictures of the two: nothing (null), what is 'coming' (or will be, when load() has asked for it), or what is
  // 'lost': only again() asks for it.
  function lacks() {
    const missing = !title() && paints(asked) && !art.has(asked, sets);
    if (holding.some((name) => at[name] === 'lost') || (missing && art.lost(asked))) return 'lost';
    return missing || holding.some((name) => at[name] !== 'here') ? 'coming' : null;
  }
  const retry = () => { for (const name of Object.keys(DOORS)) if (DOORS[name].holds || DOORS[name].early || at[name]) ask(name, true); };
  // Whether something of this match is still on its way: the painted pictures, a file that comes late, its place.
  const due = () => { if (!ready() || stage.waits?.()) return true; for (const name in at) if (at[name] === 'coming') return true; return false; };
  let still = null; // the two of the title, once it is seen
  const ready = () => art.ready() && still?.ready() !== false, faces = () => { if (ready()) loadFaces(); }, art = createArt(faces), painted = { floor() {}, draw() {} }; // `painted`: who draws the painted bodies, nobody until the things of a fight are here
  const charsOf = (state) => state.fighters.map((f) => f.charId);
  let wants = detail !== 'painted', sharp = detail !== 'no', under = null; // `wants`: the next match may be in 3D; `sharp`: see `detail`; `under`: the sheet behind the bodies
  let solid = null, coming = false, figures = painted, match = null, asked = [], sets = [], wish = null, broken = false, dropped = null, plain = false, bare = false, fought = null, sheet = null; // `coming`: the code of the 3D is on its way; `asked`: whose models are wanted meanwhile, and `wish`: the place that was chosen for their match, if one was; `broken`: the phone has taken the graphics chip away, `dropped`: from this match; `plain`: he goes on without the models, and `bare`: without his clothes if they are not here; `fought`: the two of the match that is drawn, as `asked`; `sheet`: see pose-sheet.js
  const combo = createComboTracker();
  const sign = createFinishSign();
  // What is heavy to make is not made while somebody fights, whatever the line brings then: it waits until nobody does. `busy`: whether somebody does, as main.js says.
  let busy = false; const waiting = [];
  const quiet = () => (busy ? new Promise((go) => { waiting.push(go); }) : Promise.resolve());
  // Asks for the code of the 3D, the first time that a match may be in it, and at the next one again if it did not come. It is here and does not start: there is no WebGL 2, and
  // all is painted, as ever.
  async function bring() {
    if (!able || solid || coming) return;
    let file = null; coming = true;
    try { file = await late.ask('figures/solid'); await quiet(); solid = file.createSolid({ quiet, shadows: (...all) => painted.floor(...all) }); } catch { able = !file; }
    coming = false; if (!solid) { dress(true); return; }
    under = document.createElement('canvas'); solid.detail = sharp;
    for (const c of [under, solid.sheet]) { c.className = 'sheet'; c.hidden = true; }
    canvas.before(under, solid.sheet); fit(); models(); watch(solid.sheet);
  }
  if (wants) bring();
  const title = () => asked.length < 2, first = () => title() && !(match?.tick > 0); // no match has been asked for; and none has been fought, which would still be there behind the pages
  const skips = (ids) => !paints(ids) && !solid?.has(ids, sets);
  // The pictures of who is drawn painted, now and in the next match, and no others: not of a match that had not begun when another one was asked for, as that of the title never does. `now`: a match waits for them, and what did not come is asked for again.
  function dress(now = false) {
    const ids = match ? charsOf(match) : [], here = figures === painted && (match?.tick > 0 || (asked === fought && !title() && paints(ids))), next = paints(asked);
    art.draws([...(here ? [ids] : []), ...(next ? [asked] : [])], now, [...(here ? [pickedOf(match)] : []), ...(next ? [sets] : [])], bare); if (now && next) art.again(asked);
    if (match && first()) still ??= createStill(faces);
  }
  // The code of the fight first: it is little, and asked for beside the models it comes as late as they do. Painted, if one of them did not come.
  function models() {
    if (!wants) return;
    if (!solid) { bring(); return; }
    const ids = asked, go = () => { if (asked === ids) solid.load(ids, sets).then(() => { if (asked === ids) dress(true); }); };
    if (holding.every((name) => at[name] === 'here')) go(); else Promise.all(holding.map((name) => ask(name))).then(go);
  }
  const waits = (ids) => !!lacks() || skips(ids);
  // Who draws the bodies of a match is decided before it begins, and it stays so to its end.
  function choose(state) {
    if (match === state && state.tick > 0) return;
    if (match !== state) fought = asked;
    match = state; if (solid) { by(wants && !broken && !plain && solid.has(charsOf(state), pickedOf(state)) ? solid : painted); if (!wants) solid.rest(); }
    art.begins(); dress();
  }
  function by(who) { figures = who; under.hidden = solid.sheet.hidden = who === painted; }

  function fit() { // the other two sheets, as large as this one
    if (!solid) return;
    const d = sharp ? dpr : 1;
    under.width = Math.round(cssW * d); under.height = Math.round(cssH * d); under.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    solid.resize(cssW, cssH, d);
  }
  function resize(covered) { // `covered`: by the controls, on each side
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth; cssH = canvas.clientHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = ctx.lineJoin = 'round'; // of a line that says nothing of it: a new size forgets that too
    fit();
    view = computeView(cssW, cssH); camera.resize(cssW, cssH, covered);
    stage.resize(cssW, cssH, dpr, view);
  }

  function draw(state, { flags = {}, bare = false, fps = null, overlay = null, events = [], points = null } = {}) { // `bare`: the scene alone, behind a menu
    things.watch(state);
    for (const e of events) { things.note(e, state); look.note(e, state, things); combo.note(e, state.tick); sign.note(e, state); }
    if (flags.poses) {
      const id = flags.poses === true ? 'babbo' : flags.poses; match = state;
      if (sheet) sheet.drawPoseSheet(ctx, view, { only: id, debug: !!flags.debug, art }); else import('./pose-sheet.js').then((file) => { sheet = file; art.draws([[id]]); });
      return;
    }
    choose(state); settle(state, (figures === painted ? art : solid).wears); let back = ctx; // what is behind the bodies
    if (figures !== painted) { ctx.clearRect(0, 0, cssW, cssH); back = under.getContext('2d'); }
    // the scene is seen by the camera, and it shakes; the HUD and the buttons do not
    const placed = things.placed(state), { dx, dy } = look.shake(state);
    camera.hold(look.shot(state, camera)); sight = camera.follow(state, placed);
    const scene = { ...sight, offX: sight.offX + dx * sight.scale, offY: sight.offY + dy * sight.scale };
    stage.draw(back, scene, state); look.behind(back, scene, state);
    const winner = ['matchEnd', 'finish', 'fatality', 'finishFail'].includes(state.phase)
      ? (state.finish ? state.finish.winner : (state.result ? state.result.winner : null)) : null;
    const actors = look.struck(state, things.held(state, placed)); // who is drawn: the fighters, but for one who is held, one who trembles under a blow, and for a scene of their own
    const wins = (f) => winner === f.idx && f.action === 'idle' && !f.waits, cast = things.cast(state, actors, { wins, flash: look.flash }), lamps = stage.lamps();
    const shown = figures !== painted || art.has(charsOf(state), pickedOf(state)); // no mannequin in a match, which waits: the stage is empty
    if (first()) still?.draw(ctx, scene);
    else if (shown) figures.floor(back, scene, cast, lamps);
    things.floor(back, scene, state);
    things.behind(back, scene, state, cast, lamps);
    if (shown && !first()) figures.draw(ctx, scene, cast, lamps, state, { debug: !!flags.debug, doubles: things.doubles(state, cast) });
    things.front(ctx, scene, state, cast, winner);
    look.over(ctx, scene, state, cast, view);
    things.over(ctx, scene, state); stage.front?.(ctx, scene);
    if (bare) return;
    drawHud(ctx, view, state, combo, sign.since(state), look.slam, points); look.front(ctx, view, state);
    if (overlay) drawTouchOverlay(ctx, overlay.layout, view, { ...overlay, hint: overlay.hint && !look.tells(state, 1) }); // the hint stands where the counter of the right one is
    if (fps) drawFps(ctx, view, fps.layout, fps.now);
  }

  return {
    resize, draw,
    choose, // who is drawn from now on: draw() asks it too
    // Asks for all that comes late: when the title stands and the pictures are here (main.js), so that no fight waits for it. Gives the promise of the look, which says
    // whether it came: without it the fight is plain.
    look() { for (const name of Object.keys(DOORS)) ask(name); return came.look; },
    // Asks for what no match begins without. A promise that says whether it is here: a page that begins with a fight waits for it (main.js), and so does whoever
    // draws a fight with a renderer of his own. `ids`: who fights in it, painted if their models are not here; the promise does not wait for their pictures.
    things(ids = null, picked = []) {
      if (ids) { asked = [...ids]; sets = dressed(ids, picked); plain = !solid?.has(ids, sets); bare = false; dress(true); }
      return Promise.all(holding.map((name) => ask(name))).then((all) => all.every(Boolean));
    },
    lacks,
    // At a press on the page that waits: what did not come is asked for once more; or he goes on without the models, painted, and without the clothes that are not here.
    again() { retry(); dress(true); },
    paint() { plain = bare = true; dress(true); },
    // Whether a painted match waits for nothing but the clothes of the two, which he may go on without.
    naked: () => !title() && paints(asked) && !art.has(asked, sets) && art.has(asked) && holding.every((name) => at[name] === 'here'),
    // Nobody waits for that match any more: its pictures are given up, and the next one asks for its own anew.
    leave() { art.leave(asked); asked = []; dress(); },
    // These characters are about to fight. Their models are asked for, if there is any 3D, what no match begins without, and the place of the match as soon as
    // it is known whom the first of them fights: at his home, or in the place that was `chosen`; `picked`: the sets that they wear (palette.js); what did not come is asked for again, the look too: here, at a press, and not at every frame.
    load(ids, chosen = null, picked = []) {
      asked = [...ids]; sets = dressed(ids, picked); wish = chosen; plain = bare = false; models(); dress(true); retry();
      if (ids[1]) { towards(placeOf(ids, chosen)); stage.go?.(ids, chosen); }
    },
    // Whether the first two of those are still to come, on the pages before a match is asked for: they go before the music of the pages, because without them he waits once he has pressed.
    hungry: () => wants && !broken && title() && (solid ? !solid.two : coming),
    // The files of whoever may be needed later come meanwhile, from the title on and in a fight too (solid.js). The line is first for the page that is open and for this match: not while something of them is
    // still to come. `busy(ids)`: whether there is more of that, which the caller knows of; `ids` are the two of the match, null while there is none.
    ahead(likely, busy) { if (wants && !broken) solid?.ahead(likely, due() || busy(title() ? null : asked)); },
    // Whether nothing of a match, and nobody's model, is still to come.
    all: () => !due() && (!wants || broken || (solid ? solid.all : !coming)),
    // The graphics chip is taken away: painted at once, in the middle of a match too; it says whether somebody was in 3D. Given back: the same match is in 3D again if it is `same`, one that has not gone on meanwhile; or else the next one.
    lose() { const seen = figures === solid; broken = true; dropped = seen ? match : null; by(painted); dress(true); return seen; },
    regain(same) { broken = false; if (same && dropped && dropped === match) { by(solid); dress(); } },
    // Whether a match between these two cannot begin yet: it lacks what none begins without, or it will be in 3D and its models are not here, which he may go on without (`skips`).
    // `part`: how much of what it waits for is here, from 0 to 1.
    waits, skips,
    // Whether something that the match they are asked for waits for is on its way: then the line is for that.
    needs: () => !title() && lacks() !== 'lost' && waits(asked),
    part: (ids) => (paints(ids) ? (late.part(holding) + art.part(asked)) / 2 : late.part(holding) * (solid?.part(ids) ?? 0)),
    set detail(value) { wants = value !== 'painted'; if (wants) sharp = value !== 'no'; if (solid) { solid.detail = sharp; fit(); } }, // the match that is fought keeps what it has, if he wants the next one painted
    get able() { return able; }, // whether there is any 3D to choose: until its code is here nobody knows of a phone that has no WebGL 2
    set busy(on) { busy = on; if (!on) for (const go of waiting.splice(0)) go(); },
    artCount: () => art.count() + (still?.ready() ? 1 : 0) + (solid?.count() ?? 0) + (stage.count?.() ?? 0), artReady: ready, get solid() { return solid && { count: solid.count(), on: figures === solid }; },
    get view() { return view; }, get sight() { return sight; }, hudMetrics: () => hudMetrics(view), ring: () => ringAt(view),
  };
}
