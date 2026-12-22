import { computeView } from './view.js';
import { drawFighter, drawPoseSheet, footprint } from './skin-dummy.js';
import { artCount, artReady, loadArt } from './skin-cutout.js';
import { drawFps, drawHud, hudMetrics, createComboTracker, createFinishSign, ringAt } from './hud.js';
import { drawTouchOverlay } from './touch-overlay.js';
import { createEffects } from './effects.js';
import { inHands } from './grab.js';
import { createInCroce } from './in-croce.js';
import { createLoose } from './loose.js';
import { createMotion } from './motion.js';
import { bonesOf, girthOf } from './body.js';
import { castShadow, drawSpot, traceBody } from './lighting.js';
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
  const loose = createLoose({ calm: () => lessMotion.matches });
  const combo = createComboTracker();
  const sign = createFinishSign();
  const inCroce = createInCroce();
  loadArt(Object.fromEntries(Object.values(ROSTER).map((c) => [c.id, c.skin.fx])));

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
    const sizes = actors.map((f) => getChar(f.charId).stats.h / 200);
    const bones = poses.map((pose, i) => bonesOf(getChar(actors[i].charId), pose, sizes[i], actors[i].y));
    const [lamp] = stage.lamps(), bodies = actors.map((f, i) => (poses[i].flip ? { ...f, facing: -f.facing } : f)); // the way each body is turned
    bodies.forEach((f, i) => {
      const on = footprint(f, bones[i]);
      castShadow(ctx, scene, lamp, f.x, f.action === 'boxed' ? (g) => g.rect(on.l, on.up, on.r - on.l, on.r - on.l)
        : (g) => traceBody(g, f, bones[i], girthOf(getChar(f.charId), poses[i], sizes[i])));
      drawSpot(ctx, scene, on);
    });
    effects.drawFloor(ctx, scene, state.tick);
    const lying = (over) => { for (const z of state.hazards) if (isOver(z) === over) drawHazard(ctx, scene, z, colorOf(state, z.owner), { from: state.fighters[z.owner], calm: lessMotion.matches }); };
    lying(false);
    inCroce.behind(ctx, scene, state, lamp);
    const lit = { sx: scene.offX + lamp.x * scene.scale, sy: scene.offY + lamp.y * scene.scale };
    // who strikes is in front: a fist or a tool is not behind the one it lands on
    const swings = bodies.map((f, i) => loose.swing(state, f, bones[i], sizes[i])), strikes = (i) => actors[i].action === 'attack';
    const show = (i, part) => drawFighter(ctx, scene, actors[i], state, { debug: !!flags.debug, pose: poses[i], swing: swings[i], lamp: lit, armored: effects.armored(i, state.tick), part });
    const order = strikes(0) && !strikes(1) ? [1, 0] : [0, 1];
    if (actors[order[0]].held && poses[order[1]].tail) show(order[1], 'behind'); // the end of her tail goes round behind him
    show(order[0]); show(order[1], actors[order[0]].held && poses[order[1]].tail ? 'front' : 'whole');
    lying(true);
    if (inCroce.isOn(state)) inCroce.front(ctx, scene, state, actors[1 - winner], bones[1 - winner]);
    for (const p of state.projectiles) drawProjectile(ctx, scene, p, colorOf(state, p.owner));
    effects.drawHits(ctx, scene, state.tick);
    if (bare) return;
    drawHud(ctx, view, state, combo, sign.since(state));
    if (overlay) drawTouchOverlay(ctx, overlay.layout, view, overlay);
    if (fps) drawFps(ctx, view, fps.layout, fps.now);
  }

  return { resize, draw, artCount, artReady, get view() { return view; }, hudMetrics: () => hudMetrics(view), ring: () => ringAt(view) };
}
