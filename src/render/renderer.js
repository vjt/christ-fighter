import { computeView } from './view.js';
import { castOf } from './figures/cast.js';
import { createPainted } from './figures/painted.js';
import { drawPoseSheet } from './skin-dummy.js';
import { drawFps, drawHud, hudMetrics, createComboTracker, createFinishSign, ringAt } from './hud.js';
import { drawTouchOverlay } from './touch-overlay.js';
import { createEffects } from './effects.js';
import { inHands } from './grab.js';
import { createInCroce } from './in-croce.js';
import { createMotion } from './motion.js';
import { createStage } from './stage.js';
import { getChar, ROSTER } from '../data/roster.js';
import { drawHazard, drawProjectile, isOver } from './props.js';
import { colorOf } from './palette.js';

// `solid`: the bodies in 3D, when their models are here. Then there are three sheets, of the same size, moved by the same view: what is behind the bodies, the bodies,
// and what is in front of them, which is `canvas` and takes the touches. Else all of it is on `canvas`.
// `detail`: whether a match in 3D has the bodies' shadows on themselves and on each other, and as many pixels as the screen; else flat shadows, and a pixel for a point.
export function createRenderer(canvas, { solid: wanted = false, detail = true } = {}) {
  const ctx = canvas.getContext('2d');
  let cssW = 0, cssH = 0, dpr = 1;
  let view = computeView(1, 1);
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effects = createEffects({ calm: () => lessMotion.matches });
  const stage = createStage({ calm: () => lessMotion.matches });
  const motion = createMotion();
  const painted = createPainted({ calm: () => lessMotion.matches }), under = wanted ? document.createElement('canvas') : null;
  const charsOf = (state) => state.fighters.map((f) => f.charId);
  let solid = null, figures = painted, match = null;
  const combo = createComboTracker();
  const sign = createFinishSign();
  const inCroce = createInCroce();
  painted.load(Object.values(ROSTER).map((c) => c.id));
  if (wanted) {
    import('./figures/solid.js').then(({ createSolid }) => {
      solid = createSolid(); solid.detail = detail;
      for (const c of [under, solid.sheet]) { c.className = 'sheet'; c.hidden = true; }
      canvas.before(under, solid.sheet); fit(); if (match) solid.load(charsOf(match));
    }).catch(() => { solid = null; /* no WebGL 2: painted, as ever */ });
  }
  // Who draws the bodies of a match is decided before it begins, and it stays so to its end.
  function choose(state) {
    if (match === state && state.tick > 0) return;
    match = state; if (!solid) return;
    const ids = charsOf(state); solid.load(ids); figures = solid.has(ids) ? solid : painted; under.hidden = solid.sheet.hidden = figures === painted;
  }

  function fit() { // the other two sheets, as large as this one
    if (!solid) return;
    const d = detail ? dpr : 1;
    under.width = Math.round(cssW * d); under.height = Math.round(cssH * d); under.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    solid.resize(cssW, cssH, d);
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth; cssH = canvas.clientHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fit();
    view = computeView(cssW, cssH);
    stage.resize(cssW, cssH, dpr, view);
  }

  function draw(state, { flags = {}, bare = false, fps = null, overlay = null, events = [] } = {}) { // `bare`: the scene alone, behind a menu
    effects.watch(state);
    for (const e of events) { effects.add(e, state); combo.note(e, state.tick); inCroce.note(e, state, effects); sign.note(e, state); }
    if (flags.poses) {
      drawPoseSheet(ctx, view, { only: flags.poses === true ? null : flags.poses, debug: !!flags.debug });
      return;
    }
    choose(state); let back = ctx; // what is behind the bodies
    if (figures !== painted) { ctx.clearRect(0, 0, cssW, cssH); back = under.getContext('2d'); }
    // the scene shakes, the HUD and the buttons do not
    const { dx, dy } = effects.shake(state.tick);
    const scene = { ...view, offX: view.offX + dx * view.scale, offY: view.offY + dy * view.scale };
    stage.draw(back, scene, state);
    const winner = ['matchEnd', 'finish', 'fatality', 'finishFail'].includes(state.phase)
      ? (state.finish ? state.finish.winner : (state.result ? state.result.winner : null)) : null;
    const actors = inHands(state, inCroce.cast(state)); // who is drawn: the fighters, but for one who is held and for a scene of their own
    const wins = (f) => winner === f.idx && f.action === 'idle' && !f.waits, poses = actors.map((f) => motion.pose(state, f, getChar(f.charId), { win: wins(f) }));
    const cast = castOf(state, actors, poses, { armored: (i) => effects.armored(i, state.tick), wins }), lamps = stage.lamps();
    figures.floor(back, scene, cast, lamps);
    effects.drawFloor(back, scene, state.tick);
    const lying = (over) => { for (const z of state.hazards) if (isOver(z) === over) drawHazard(over ? ctx : back, scene, z, colorOf(state, z.owner), { from: state.fighters[z.owner], calm: lessMotion.matches }); };
    lying(false);
    inCroce.behind(back, scene, state, lamps[0]);
    figures.draw(ctx, scene, cast, lamps, state, { debug: !!flags.debug });
    lying(true);
    if (inCroce.isOn(state)) inCroce.front(ctx, scene, state, cast[1 - winner].f, cast[1 - winner].bones);
    for (const p of state.projectiles) drawProjectile(ctx, scene, p, colorOf(state, p.owner));
    effects.drawHits(ctx, scene, state.tick);
    if (bare) return;
    drawHud(ctx, view, state, combo, sign.since(state));
    if (overlay) drawTouchOverlay(ctx, overlay.layout, view, overlay);
    if (fps) drawFps(ctx, view, fps.layout, fps.now);
  }

  return { resize, draw, set detail(on) { detail = on; if (solid) { solid.detail = on; fit(); } }, artCount: () => painted.count() + (solid?.count() ?? 0), artReady: painted.ready, get solid() { return solid && { ready: solid.ready() && solid.count() > 0, on: figures === solid }; }, get view() { return view; }, hudMetrics: () => hudMetrics(view), ring: () => ringAt(view) };
}
