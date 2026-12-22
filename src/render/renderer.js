import { createCamera } from './camera.js';
import { computeView } from './view.js';
import { castDoubles, castOf } from './figures/cast.js';
import { createPainted } from './figures/painted.js';
import { drawPoseSheet } from './skin-dummy.js';
import { drawFps, drawHud, hudMetrics, createComboTracker, createFinishSign, ringAt } from './hud.js';
import { drawTouchOverlay } from './touch-overlay.js';
import { createEffects } from './effects.js';
import { drawHearths, drawSoot } from './chimney.js';
import { createGlory } from './glory.js';
import { createStars } from './stars.js';
import { createHands } from './grab.js';
import { createInCroce } from './in-croce.js';
import { createMotion } from './motion.js';
import { createStage } from './stage.js';
import { getChar, ROSTER } from '../data/roster.js';
import { drawHazard, drawProjectile, isOver } from './props.js';
import { colorOf } from './palette.js';

// The look of a fight (look.js) is not in the first page. Its files come in three journeys, each file when those it needs are here: so one that does not come is the only
// one that fails, and it can be asked for again. All at once they would be one journey; but a file that fails because another did not come is not asked for again by
// WebKit in that visit, only the one that did not come itself is (measured in CI).
const LOOK = [['impact', 'loaves', 'supers', 'words'], ['comic', 'director'], ['look']];
// A fight without it: no stop and no shake of a blow, no moment of a super and nothing it is made of, no camera on a K.O., no counter of a combo and no word of a blow, and a double is gone at once; the big words are there, and do not come in.
const STILL = { dx: 0, dy: 0 };
const PLAIN = { note() {}, shake: () => STILL, struck: (state, actors) => actors, flash: () => null, shot: () => null, behind() {}, front() {}, over() {}, slam: () => 1 };

// `solid`: the bodies in 3D, when their models are here. Then there are three sheets, of the same size, moved by the same view: what is behind the bodies, the bodies,
// and what is in front of them, which is `canvas` and takes the touches. Else all of it is on `canvas`.
// `detail`: whether a match in 3D has the bodies' shadows on themselves and on each other, and as many pixels as the screen; else flat shadows, and a pixel for a point. `watch(sheet)`: called with the sheet of the bodies, once there is one.
export function createRenderer(canvas, { solid: wanted = false, detail = true, watch = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  let cssW = 0, cssH = 0, dpr = 1;
  let view = computeView(1, 1), sight = view; // of the screen, where the bars are; and of the stage
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effects = createEffects({ calm: () => lessMotion.matches });
  const calm = () => lessMotion.matches, camera = createCamera({ calm });
  let stage = createStage({ calm, camera }), door = null; // the places are not in the first page: arenas/door.js
  const motion = createMotion(), hands = createHands(), stars = createStars({ calm }), glory = createGlory({ calm });
  let look = PLAIN, worn = null, lost = false; // `worn`: the look has been asked for; `lost`: and it did not come
  // A promise that says whether it is here. Each journey begins when the one before has come whole.
  const wear = () => LOOK.reduce((before, names) => before.then(() => Promise.all(names.map((name) => import(`./${name}.js`)))), Promise.resolve())
    .then(([door]) => { look = door.createLook({ calm }); return true; }, () => { lost = true; return false; });
  const painted = createPainted({ calm: () => lessMotion.matches }), under = wanted ? document.createElement('canvas') : null;
  const charsOf = (state) => state.fighters.map((f) => f.charId);
  let solid = null, coming = wanted, figures = painted, match = null, asked = [], broken = false, dropped = null; // `coming`: the code of the 3D is not here yet; `asked`: whose models are wanted meanwhile; `broken`: the phone has taken the graphics chip away, `dropped`: from this match
  const combo = createComboTracker();
  const sign = createFinishSign();
  const inCroce = createInCroce((state, i) => figures.reach?.(i));
  painted.load(Object.values(ROSTER).map((c) => c.id));
  if (wanted) {
    import('./figures/solid.js').then(({ createSolid }) => {
      solid = createSolid(); solid.detail = detail; coming = false;
      for (const c of [under, solid.sheet]) { c.className = 'sheet'; c.hidden = true; }
      canvas.before(under, solid.sheet); fit(); solid.load(asked); watch(solid.sheet);
    }).catch(() => { solid = null; coming = false; /* no WebGL 2: painted, as ever */ });
  }
  // Who draws the bodies of a match is decided before it begins, and it stays so to its end.
  function choose(state) {
    if (match === state && state.tick > 0) return;
    match = state; if (solid) by(!broken && solid.has(charsOf(state)) ? solid : painted);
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
    effects.watch(state);
    for (const e of events) { effects.add(e, state); look.note(e, state); combo.note(e, state.tick); inCroce.note(e, state, effects); sign.note(e, state); }
    if (flags.poses) {
      drawPoseSheet(ctx, view, { only: flags.poses === true ? null : flags.poses, debug: !!flags.debug });
      return;
    }
    choose(state); let back = ctx; // what is behind the bodies
    if (figures !== painted) { ctx.clearRect(0, 0, cssW, cssH); back = under.getContext('2d'); }
    // the scene is seen by the camera, and it shakes; the HUD and the buttons do not
    const placed = inCroce.cast(state), { dx, dy } = look.shake(state);
    camera.hold(look.shot(state, camera)); sight = camera.follow(state, placed);
    const scene = { ...sight, offX: sight.offX + dx * sight.scale, offY: sight.offY + dy * sight.scale };
    stage.draw(back, scene, state); look.behind(back, scene, state);
    const winner = ['matchEnd', 'finish', 'fatality', 'finishFail'].includes(state.phase)
      ? (state.finish ? state.finish.winner : (state.result ? state.result.winner : null)) : null;
    const actors = look.struck(state, hands(state, placed)); // who is drawn: the fighters, but for one who is held, one who trembles under a blow, and for a scene of their own
    const wins = (f) => winner === f.idx && f.action === 'idle' && !f.waits, poses = actors.map((f) => motion.pose(state, f, getChar(f.charId), { win: wins(f) }));
    const cast = castOf(state, actors, poses, { wins, flash: look.flash }), lamps = stage.lamps();
    figures.floor(back, scene, cast, lamps);
    effects.drawFloor(back, scene, state.tick);
    const lying = (over) => { for (const z of state.hazards) if (isOver(z) === over) drawHazard(over ? ctx : back, scene, z, colorOf(state, z.owner), { from: state.fighters[z.owner], calm: lessMotion.matches }); };
    lying(false);
    inCroce.behind(back, scene, state, lamps); glory.behind(back, scene, state, cast); drawHearths(back, scene, state, calm());
    figures.draw(ctx, scene, cast, lamps, state, { debug: !!flags.debug, doubles: castDoubles(state, cast) });
    lying(true); glory.front(ctx, scene, state, cast); drawSoot(ctx, scene, state, calm());
    if (inCroce.isOn(state)) inCroce.front(ctx, scene, state, cast[1 - winner].f, cast[1 - winner].bones);
    for (const p of state.projectiles) drawProjectile(ctx, scene, p, colorOf(state, p.owner));
    look.over(ctx, scene, state, cast, view);
    effects.drawHits(ctx, scene, state.tick); stars(ctx, scene, state); stage.front?.(ctx, scene);
    if (bare) return;
    drawHud(ctx, view, state, combo, sign.since(state), look.slam); look.front(ctx, view, state);
    if (overlay) drawTouchOverlay(ctx, overlay.layout, view, overlay);
    if (fps) drawFps(ctx, view, fps.layout, fps.now);
  }

  return {
    resize, draw,
    // Asks for the look of a fight: when the title stands and the pictures are here (main.js), so that no fight waits for it. Gives the promise of it, which says whether
    // it came: without it the fight is plain.
    look: () => (worn ??= wear()),
    // The models of these characters are asked for, if there is any 3D; one that did not come is asked for again. So is the look: here, and not at every frame.
    load(ids) {
      asked = ids; solid?.load(ids); if (lost) { lost = false; worn = wear(); }
      if (ids[1]) (door ??= import('./arenas/door.js').then((m) => { stage = m.createPlaces(stage, calm, camera, cssW, cssH, dpr, view); }, () => { door = null; })).then(() => stage.go?.(ids));
    },
    more() { solid?.more(); },
    // The graphics chip is taken away: painted at once, in the middle of a match too. Given back: the same match is in 3D again if it is `same`, one that has not gone on meanwhile; or else the next one.
    lose() { broken = true; dropped = figures === solid ? match : null; by(painted); },
    regain(same) { broken = false; if (same && dropped && dropped === match) by(solid); },
    // Whether a match between these two will be in 3D and is not ready to be; `part`: how much of what it needs is here, from 0 to 1.
    waits: (ids) => coming || (!!solid && !broken && !solid.has(ids) && !solid.lost(ids)) || (stage.waits?.() ?? !!door), part: (ids) => (stage.waits?.() ? stage.part() : solid?.part(ids) ?? 0),
    set detail(on) { detail = on; if (solid) { solid.detail = on; fit(); } },
    artCount: () => painted.count() + (solid?.count() ?? 0) + (stage.count?.() ?? 0), artReady: painted.ready, get solid() { return solid && { count: solid.count(), on: figures === solid }; },
    get view() { return view; }, get sight() { return sight; }, hudMetrics: () => hudMetrics(view), ring: () => ringAt(view),
  };
}
