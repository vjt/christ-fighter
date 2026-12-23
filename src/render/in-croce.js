import { getChar } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { STAGE } from '../sim/constants.js';
import { bonesOf } from './body.js';
import { T as WORDS } from '../data/strings.js';
import { canvas, CROSS, picture, putTool, timber } from './props.js';
import { castShadow, drawSpot, nearest } from './lighting.js';
import { worldToScreen } from './view.js';

// In Croce, the finisher of San Giuseppe on Gesù, as a crib theatre would play it:
// painted wood, a figurine, nails that are sparks. The simulation knows the taps and nothing of the scene:
// who stands where, who swings and what flies is decided here, and only drawn.
const HAMMER = 148; // from this far the hammer of his strong punch ends on the near hand
const WALK = 40; // ticks to get to their places; the first tap counts from the 50th
const SWUNG = 8; // the tick of that punch the swing begins at, so that it lands HIT ticks after the tap
const HIT = 6, FLIGHT = 10;
const LIFT = 28, LIFT_FROM = 26, LIFT_TICKS = 34; // the cross goes up when the last nail is in
const NAILED = ['dizzy', 'nail1', 'nail2'];
const ACTS = new Set(['finish', 'fatality', 'finishFail', 'matchEnd']);

const isOn = (state) => !!state.finish && state.finish.fatality === 'in_croce' && ACTS.has(state.phase);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => t * t * (3 - 2 * t);

// How far from the middle his hands are on the beam, the near one (toward the one with the hammer) and the far one: painted, where the pose has them.
export function reachOf(char) {
  const wrist = (id) => Math.round(Math.abs(bonesOf(char, rigOf(char).poses.onCross, char.stats.h / 200).find((b) => b.id === id).x2));
  return { near: wrist('armB_l'), far: wrist('armF_l') };
}
// Where the two end up: `side` is the side of the cross he stands on. The cross is where Gesù is, or as near as
// leaves room for its beam and for him. `half`: of the beam, as long as his arms need.
export function places(state, reach = reachOf(getChar(state.fighters[1 - state.finish.winner].charId))) {
  const w = state.fighters[state.finish.winner], l = state.fighters[1 - state.finish.winner];
  const side = w.x < l.x || (w.x === l.x && w.facing > 0) ? -1 : 1;
  const half = Math.ceil(Math.max(reach.near, reach.far)) + CROSS.past, room = half + 12, apart = HAMMER + reach.near;
  const x = side < 0 ? clamp(l.x, 60 + apart, STAGE.W - room) : clamp(l.x, room, STAGE.W - 60 - apart);
  return { side, cross: x, winner: x + side * apart, half, reach };
}
const lift = (state) => {
  if (state.phase === 'fatality') return LIFT * smooth(clamp((state.phaseTicks - LIFT_FROM) / LIFT_TICKS, 0, 1));
  return state.phase === 'matchEnd' && state.result.fatality ? LIFT : 0;
};

const ROUGH = [[0, '#5a3d22'], [0.25, '#8f6539'], [0.65, '#6e4a28'], [1, '#33200f']], Q = 3; // pixels to a unit
const cross = (half) => picture(`cross ${half}`, () => canvas(2 * half * Q, (CROSS.top + CROSS.below) * Q, (g) => {
  const { beam, top, post, below } = CROSS;
  g.scale(Q, Q);
  g.save(); g.translate(half, 0); g.rotate(Math.PI / 2); timber(g, 0, -post / 2, top + below, post, 1.5, ROUGH); g.restore();
  g.fillStyle = 'rgba(0, 0, 0, 0.35)'; g.fillRect(half - post / 2, top - beam + 9, post, 4); // the shade of the beam on the post
  timber(g, 1, top - beam - 9, 2 * half - 2, 18, 2, ROUGH);
  g.fillStyle = 'rgba(30, 16, 5, 0.55)'; // knots
  for (const [x, y, r] of [[-74, 0, 3], [-35, 3, 2], [54, -2, 3.4], [0, 62, 3], [-4, 118, 2.4], [3, 190, 3]]) { g.beginPath(); g.ellipse(half + x, top - beam + y, r * 1.5, r * 0.8, 0, 0, Math.PI * 2); g.fill(); }
  g.save(); g.translate(half, 14); g.rotate(-0.035); // the board, by the hand that wrote the one on the manger
  timber(g, -46, -8, 92, 17, 1.2, [[0, '#e0c48e'], [1, '#b08d56']]);
  g.fillStyle = '#3a2410'; g.font = 'bold 9.4px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(WORDS.crossSign, 0, 1, 86);
  g.restore();
}));
// Standing at x, `up` units out of the hole it stands in.
function drawCross(ctx, view, x, up, half) {
  const { top, below } = CROSS, k = view.scale, high = top + up, a = worldToScreen(view, x - half, high);
  ctx.drawImage(cross(half), 0, 0, 2 * half * Q, Math.min(high, top + below) * Q, a.sx, a.sy, 2 * half * k, high * k);
}
// A nail at a point of the screen: flying along `angle`, or in the wood (null), when only its head shows.
function drawNail(ctx, { sx, sy }, k, angle) {
  if (angle !== null) { putTool(ctx, 'nail', { sx, sy }, k, 1, angle); return; }
  ctx.fillStyle = '#dfe6ea'; ctx.strokeStyle = '#1c2226'; ctx.lineWidth = 1.2 * k;
  ctx.beginPath(); ctx.arc(sx, sy, 3.6 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx - k, sy - k, 1.2 * k, 0, Math.PI * 2); ctx.fill();
}

// `reach(state, i)`: as reachOf, for a body that is not the painted one.
export function createInCroce(reach = () => undefined) {
  let seen = null, taps = []; // the match tick of each good tap
  const since = (state, i) => (taps[i] === undefined ? Infinity : state.tick - taps[i]);
  const lands = (i) => (i ? HIT + FLIGHT : HIT); // ticks from the tap to the nail in its place

  // Where the nails go: the near hand, the far one, the feet.
  const targets = ({ side, cross, reach: r }) => [[cross + side * r.near, CROSS.beam], [cross - side * r.far, CROSS.beam], [cross, CROSS.feet]];
  const now = (state) => places(state, reach(state, 1 - state.finish.winner));

  return {
    isOn,
    note(e, state, effects) {
      if (seen !== state) { seen = state; taps = []; }
      if (!isOn(state) || e.type !== 'finishBeat' || !e.ok) return;
      taps[e.beat] = state.tick;
      const p = now(state), [x, y] = targets(p)[e.beat];
      const at = { x, y, dir: e.beat ? -p.side : p.side };
      effects.glint(state, at, lands(e.beat)); effects.bleed(state, at, lands(e.beat));
    },

    // The fighters as the scene wants them: copies, the state is not touched.
    cast(state) {
      if (!isOn(state)) return state.fighters;
      const { side, cross, winner } = now(state), { finish, phase, phaseTicks } = state;
      const t = phase === 'finish' ? Math.min(1, phaseTicks / WALK) : 1, good = finish.results.filter(Boolean).length;
      return state.fighters.map((f) => {
        const mine = f.idx === finish.winner, to = mine ? winner : cross, facing = mine ? -side : side;
        const shown = { ...f, facing, x: f.x + (to - f.x) * t };
        if (t < 1 && Math.abs(to - f.x) > 2) shown.action = (to - f.x) * facing > 0 ? 'walkF' : 'walkB';
        else if (!mine && phase === 'finish') shown.action = NAILED[good];
        if (!mine) return { ...shown, y: f.action === 'crucified' ? lift(state) : f.y };
        const { startup, active, recovery } = getChar(f.charId).moves.H, tick = SWUNG + since(state, good - 1);
        if (good && tick < startup + active + recovery) Object.assign(shown, { action: 'attack', moveId: 'H', actionTick: tick });
        return { ...shown, holds: 'hammer', waits: phase === 'finish' };
      });
    },

    behind(ctx, scene, state, lamps) {
      if (!isOn(state)) return;
      const { cross: x, half } = now(state), up = lift(state);
      castShadow(ctx, scene, nearest(lamps, x), x, (g) => { g.rect(x - CROSS.post / 2, 0, CROSS.post, CROSS.top + up); g.rect(x - half, CROSS.beam + up - 9, 2 * half, 18); });
      drawSpot(ctx, scene, { l: x - 16, r: x + 16, up: 0 });
      drawCross(ctx, scene, x, up, half);
    },

    // `segs`: the bones of the one on the cross, `f`: he as cast() gave him. The nails of the hands are where the hands go, the one of the feet on the foot
    front(ctx, scene, state, f, segs) {
      if (!isOn(state) || f.action === 'ko') return;
      const foot = segs.find((b) => b.id === 'footF'), p = now(state), at = targets(p), from = at[0], k = scene.scale;
      state.finish.results.forEach((ok, i) => {
        const d = since(state, i);
        if (!ok || d < HIT) return;
        if (d >= lands(i)) { // in: only its head shows
          const [x, y] = i < 2 ? [at[i][0], at[i][1] + f.y] : [f.x + f.facing * foot.x1, f.y + foot.y1];
          drawNail(ctx, worldToScreen(scene, x, y), k, null);
          return;
        }
        const t = (d - HIT) / FLIGHT, [x, y] = at[i], bow = i === 1 ? 90 : 20; // over his head, or down to his feet
        const point = (u) => worldToScreen(scene, from[0] + (x - from[0]) * u, from[1] + (y - from[1]) * u + bow * 4 * u * (1 - u));
        const a = point(t), b = point(t + 0.02);
        drawNail(ctx, a, k, Math.atan2(b.sy - a.sy, b.sx - a.sx));
      });
    },
  };
}
