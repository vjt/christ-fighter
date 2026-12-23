import { createCamera } from './camera.js';
import { computeView } from './view.js';
import { castDoubles, castOf } from './figures/cast.js';
import { createPainted } from './figures/painted.js';
import { drawPoseSheet } from './skin-dummy.js';
import { drawFps, drawHud, hudMetrics, createComboTracker, createFinishSign, ringAt } from './hud.js';
import { drawTouchOverlay } from './touch-overlay.js';
import { createLate, PICTURES, placeOf } from './late.js';
import { createMotion } from './motion.js';
import { loadFaces } from './face.js';
import { loadAhead } from './picture.js';
import stable from './arenas/stable.js';
import { createStage } from './arenas/stage.js';
import { getChar } from '../data/roster.js';
import { drawHazard, drawProjectile, isOver } from './props.js';
import { colorOf } from './palette.js';

// What a fight has and the title has not is not in the first page: late.js has its files, and here are its doors, the files that are asked for and give the rest.
// The things of a fight (fight.js) hold it: until they are here the scene is at rest, and no match begins. Its look (look.js) is ornament.
const REST = { watch() {}, note() {}, bleed() {}, placed: (state) => state.fighters, held: (state, placed) => placed, floor() {}, behind() {}, front() {}, over() {} };
// A fight without its look: no stop and no shake of a blow, no moment of a super and nothing it is made of, no camera on a K.O., no counter of a combo and no word of a blow, and a double is gone at once; the big words are there, and do not come in.
const STILL = { dx: 0, dy: 0 }, NONE = [];
const PLAIN = { note() {}, shake: () => STILL, blows: () => NONE, struck: (state, actors) => actors, flash: () => null, shot: () => null, behind() {}, front() {}, over() {}, slam: () => 1 };

// `solid`: the bodies in 3D, when their models are here. Then there are three sheets, of the same size, moved by the same view: what is behind the bodies, the bodies,
// and what is in front of them, which is `canvas` and takes the touches. Else all of it is on `canvas`.
// `detail`: whether a match in 3D has the bodies' shadows on themselves and on each other, and as many pixels as the screen; else flat shadows, and a pixel for a point. `watch(sheet)`: called with the sheet of the bodies, once there is one.
export function createRenderer(canvas, { solid: wanted = false, detail = true, watch = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  let cssW = 0, cssH = 0, dpr = 1;
  let view = computeView(1, 1), sight = view; // of the screen, where the bars are; and of the stage
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => lessMotion.matches, camera = createCamera({ calm });
  let stage = createStage({ calm, camera, blows: (state) => look.blows(state) }); stage.enter(stable); // where they fight, one place at a time: the stable, where the title is. When the door of the places is here it is that, which has this
  const motion = createMotion();
  let things = REST, look = PLAIN;
  // One more door is one more line. `holds`: no match begins without it; `early`: none waits for it, but it is of a match, and asked for when one is made;
  // `open(file)`: what is made of the file, when it is here with all that it needs.
  const DOORS = {
    fight: { holds: true, open(file) { things = file.createFight({ calm, reach: (state, i) => figures.reach?.(i) }); } },
    look: { holds: false, open(file) { look = file.createLook({ calm }); } },
    'arenas/door': { holds: false, early: true, open(file) { stage = file.createPlaces(stage, stable, late.ask); stage.go(asked, wish); } },
  };
  const late = createLate(), holding = Object.keys(DOORS).filter((name) => DOORS[name].holds), at = {}, came = {}; // by door: 'coming', 'here' or 'lost'; and a promise that says whether it came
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
  // Whether a match between these two is painted, as far as it is known: one that is fought is what it is. While the models may still come it is not, and nothing painted is asked for.
  const paints = (ids) => (match?.tick > 0 && asked === fought ? figures === painted : plain || broken || (!solid && !coming) || !!solid?.lost(ids));
  // What the next match waits for, and none begins without: nothing (null), what is 'coming' (or will be, when load() has asked for it), or what is 'lost': it did not come,
  // and only again() asks for it. The files that hold it, and the pictures of the two if it is painted.
  function lacks() {
    const art = asked.length > 1 && paints(asked), missing = art && !painted.has(asked);
    if (holding.some((name) => at[name] === 'lost') || (missing && painted.lost(asked))) return 'lost';
    return missing || holding.some((name) => at[name] !== 'here') ? 'coming' : null;
  }
  const retry = () => { for (const name of Object.keys(DOORS)) if (DOORS[name].holds || DOORS[name].early || at[name]) ask(name, true); };
  // Whether something of this match is still on its way: the painted pictures, a file that comes late, its place.
  const due = () => { if (!painted.ready() || stage.waits?.()) return true; for (const name in at) if (at[name] === 'coming') return true; return false; };
  const painted = createPainted({ calm: () => lessMotion.matches, then() { if (painted.ready()) loadFaces(); } }), under = wanted ? document.createElement('canvas') : null;
  const charsOf = (state) => state.fighters.map((f) => f.charId);
  let solid = null, coming = wanted, figures = painted, match = null, asked = [], wish = null, broken = false, dropped = null, plain = false, fought = null; // `coming`: the code of the 3D is not here yet; `asked`: whose models are wanted meanwhile, and `wish`: the place that was chosen for their match, if one was; `broken`: the phone has taken the graphics chip away, `dropped`: from this match; `plain`: he goes on without the models; `fought`: the two of the match that is drawn, as `asked`
  const combo = createComboTracker();
  const sign = createFinishSign();
  if (wanted) {
    import('./figures/solid.js').then(({ createSolid }) => {
      solid = createSolid(); solid.detail = detail; coming = false;
      for (const c of [under, solid.sheet]) { c.className = 'sheet'; c.hidden = true; }
      canvas.before(under, solid.sheet); fit(); models(); watch(solid.sheet);
    }).catch(() => { solid = null; coming = false; dress(); /* no WebGL 2: painted, as ever */ });
  }
  // Asks for the painted pictures of who fights next, if that is how they are drawn, those too that did not come; and for their models, and then for the pictures if one of those did not come.
  function dress() { if (asked.length && paints(asked)) { painted.load(asked, true); painted.again(asked); } }
  function models() { const ids = asked; solid.load(ids).then(() => { if (asked === ids) dress(); }); }
  const title = () => asked.length < 2; // no match has been asked for
  // Nobody is painted but who is drawn so, now or next.
  function tidy() { painted.keep([...(figures === painted ? [charsOf(match)] : []), ...(paints(asked) ? [asked] : [])]); }
  // Who draws the bodies of a match is decided before it begins, and it stays so to its end.
  function choose(state) {
    if (match === state && state.tick > 0) return;
    const ids = charsOf(state); if (match !== state) fought = asked;
    match = state; if (solid) by(!broken && !plain && solid.has(ids) ? solid : painted);
    if (figures === painted && (title() || paints(ids))) painted.load(ids);
    tidy();
  }
  function by(who) { figures = who; under.hidden = solid.sheet.hidden = who === painted; }

  function fit() { // the other two sheets, as large as this one
    if (!solid) return;
    const d = detail ? dpr : 1;
    under.width = Math.round(cssW * d); under.height = Math.round(cssH * d); under.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    solid.resize(cssW, cssH, d);
  }
  function resize(covered) { // `covered`: by the controls, on each side
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth; cssH = canvas.clientHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fit();
    view = computeView(cssW, cssH); camera.resize(cssW, cssH, covered);
    stage.resize(cssW, cssH, dpr, view);
  }

  function draw(state, { flags = {}, bare = false, fps = null, overlay = null, events = [] } = {}) { // `bare`: the scene alone, behind a menu
    things.watch(state);
    for (const e of events) { things.note(e, state); look.note(e, state, things); combo.note(e, state.tick); sign.note(e, state); }
    if (flags.poses) {
      const id = flags.poses === true ? 'babbo' : flags.poses; painted.load([id]); match = state;
      drawPoseSheet(ctx, view, { only: id, debug: !!flags.debug });
      return;
    }
    choose(state); let back = ctx; // what is behind the bodies
    if (figures !== painted) { ctx.clearRect(0, 0, cssW, cssH); back = under.getContext('2d'); }
    // the scene is seen by the camera, and it shakes; the HUD and the buttons do not
    const placed = things.placed(state), { dx, dy } = look.shake(state);
    camera.hold(look.shot(state, camera)); sight = camera.follow(state, placed);
    const scene = { ...sight, offX: sight.offX + dx * sight.scale, offY: sight.offY + dy * sight.scale };
    stage.draw(back, scene, state); look.behind(back, scene, state);
    const winner = ['matchEnd', 'finish', 'fatality', 'finishFail'].includes(state.phase)
      ? (state.finish ? state.finish.winner : (state.result ? state.result.winner : null)) : null;
    const actors = look.struck(state, things.held(state, placed)); // who is drawn: the fighters, but for one who is held, one who trembles under a blow, and for a scene of their own
    const wins = (f) => winner === f.idx && f.action === 'idle' && !f.waits, poses = actors.map((f) => motion.pose(state, f, getChar(f.charId), { win: wins(f) }));
    const cast = castOf(state, actors, poses, { wins, flash: look.flash }), lamps = stage.lamps();
    const shown = figures !== painted || title() || painted.has(charsOf(state)); // no mannequin in a match: until their pictures are here the stage is empty, and no match goes on so
    if (shown) figures.floor(back, scene, cast, lamps);
    things.floor(back, scene, state);
    const lying = (over) => { for (const z of state.hazards) if (isOver(z) === over) drawHazard(over ? ctx : back, scene, z, colorOf(state, z.owner), { from: state.fighters[z.owner], calm: lessMotion.matches }); };
    lying(false);
    things.behind(back, scene, state, cast, lamps);
    if (shown) figures.draw(ctx, scene, cast, lamps, state, { debug: !!flags.debug, doubles: castDoubles(state, cast) });
    lying(true); things.front(ctx, scene, state, cast, winner);
    for (const p of state.projectiles) drawProjectile(ctx, scene, p, colorOf(state, p.owner));
    look.over(ctx, scene, state, cast, view);
    things.over(ctx, scene, state); stage.front?.(ctx, scene);
    if (bare) return;
    drawHud(ctx, view, state, combo, sign.since(state), look.slam); look.front(ctx, view, state);
    if (overlay) drawTouchOverlay(ctx, overlay.layout, view, overlay);
    if (fps) drawFps(ctx, view, fps.layout, fps.now);
  }

  return {
    resize, draw,
    // Asks for all that comes late: when the title stands and the pictures are here (main.js), so that no fight waits for it. Gives the promise of the look, which says
    // whether it came: without it the fight is plain.
    look() { for (const name of Object.keys(DOORS)) ask(name); return came.look; },
    // Asks for what no match begins without. A promise that says whether it is here: a page that begins with a fight waits for it (main.js), and so does whoever
    // draws a fight with a renderer of his own. `ids`: who fights in it, painted if their models are not here; without them their pictures are not looked at.
    things(ids = null) {
      if (ids) { asked = [...ids]; plain = !solid?.has(ids); dress(); }
      return Promise.all([...holding.map((name) => ask(name)), ...(ids && plain ? [painted.came(ids)] : [])]).then((all) => all.every(Boolean));
    },
    lacks,
    // At a press on the page that waits: what did not come is asked for once more; or he goes on without the models, and the match waits for the painted pictures.
    again() { retry(); dress(); },
    paint() { plain = true; dress(); },
    // These characters are about to fight. Their models are asked for, if there is any 3D, what no match begins without, and the place of the match as soon as
    // it is known whom the first of them fights: at his home, or in the place that was `chosen`; what did not come is asked for again, the look too: here, at a press, and not at every frame.
    load(ids, chosen = null) {
      asked = [...ids]; wish = chosen; plain = false; if (solid) models(); dress(); retry();
      if (ids[1]) { towards(placeOf(ids, chosen)); stage.go?.(ids, chosen); }
    },
    // Who fights whom after this match, if that is known: his model comes meanwhile. The line is first for this match: not while something of it is on its way.
    more(me, him) { solid?.more(me, him, due()); },
    // The graphics chip is taken away: painted at once, in the middle of a match too. Given back: the same match is in 3D again if it is `same`, one that has not gone on meanwhile; or else the next one.
    // The painted pictures are asked for then: waits() says when they are here.
    lose() { broken = true; dropped = figures === solid ? match : null; by(painted); if (match) painted.load(charsOf(match), true); dress(); },
    regain(same) { broken = false; if (same && dropped && dropped === match) { by(solid); tidy(); } },
    // Whether a match between these two cannot begin yet: it lacks what none begins without, or it will be in 3D and is not ready to be. `part`: how much of what it
    // waits for is here, from 0 to 1.
    waits: (ids) => !!lacks() || (!paints(ids) && !solid?.has(ids)),
    part: (ids) => (!lacks() ? solid?.part(ids) ?? 0 : paints(asked) ? (late.part(holding) + painted.part(asked)) / 2 : late.part(holding)),
    set detail(on) { detail = on; if (solid) { solid.detail = on; fit(); } },
    artCount: () => painted.count() + (solid?.count() ?? 0) + (stage.count?.() ?? 0), artReady: () => !!match && painted.ready(), get solid() { return solid && { count: solid.count(), on: figures === solid }; },
    get view() { return view; }, get sight() { return sight; }, hudMetrics: () => hudMetrics(view), ring: () => ringAt(view),
  };
}
