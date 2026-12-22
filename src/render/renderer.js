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

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let cssW = 0, cssH = 0, dpr = 1;
  let view = computeView(1, 1);
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effects = createEffects({ calm: () => lessMotion.matches });
  const stage = createStage({ calm: () => lessMotion.matches });
  const motion = createMotion();
  const figures = createPainted({ calm: () => lessMotion.matches });
  const combo = createComboTracker();
  const sign = createFinishSign();
  const inCroce = createInCroce();
  figures.load(Object.values(ROSTER).map((c) => c.id));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth; cssH = canvas.clientHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    // the scene shakes, the HUD and the buttons do not
    const { dx, dy } = effects.shake(state.tick);
    const scene = { ...view, offX: view.offX + dx * view.scale, offY: view.offY + dy * view.scale };
    stage.draw(ctx, scene, state);
    const winner = ['matchEnd', 'finish', 'fatality', 'finishFail'].includes(state.phase)
      ? (state.finish ? state.finish.winner : (state.result ? state.result.winner : null)) : null;
    const actors = inHands(state, inCroce.cast(state)); // who is drawn: the fighters, but for one who is held and for a scene of their own
    const poses = actors.map((f) => motion.pose(state, f, getChar(f.charId), { win: winner === f.idx && f.action === 'idle' && !f.waits }));
    const cast = castOf(actors, poses, (i) => effects.armored(i, state.tick)), lamps = stage.lamps();
    figures.floor(ctx, scene, cast, lamps);
    effects.drawFloor(ctx, scene, state.tick);
    const lying = (over) => { for (const z of state.hazards) if (isOver(z) === over) drawHazard(ctx, scene, z, colorOf(state, z.owner), { from: state.fighters[z.owner], calm: lessMotion.matches }); };
    lying(false);
    inCroce.behind(ctx, scene, state, lamps[0]);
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

  return { resize, draw, artCount: figures.count, artReady: figures.ready, get view() { return view; }, hudMetrics: () => hudMetrics(view), ring: () => ringAt(view) };
}
