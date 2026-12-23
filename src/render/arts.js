import { getChar } from '../data/roster.js';
import { STAGE } from '../sim/constants.js';
import { getMove } from '../sim/moves.js';
import { createCut } from './cut.js';
import { drawFish } from './props.js';
import { noise, put, sheetOf } from './supers.js';

// What a strong blow leaves over the bodies when it lands: the fish of Gesù, which multiplies in the face of who takes it; and what the
// donkey has torn off with his teeth. The clock is the tick of the match: they go on while the game stands still for the blow, and that is when they are seen.
// Everything is painted once, at every turn it is shown at: a thing costs one call.
const UP = 2; // pixels a unit

// --- Pani e pesci, without the loaves: one, two, four, eight, each out of the one before, and then they fly ----------------------------------
const FISH = { long: 25, cell: 48, turns: 16, bends: 2 }, SPLIT = 2, DOUBLES = 3; // units; ticks from one doubling to the next, and how many
const FAN = [0, 1.2, 3.1, 5], OUT = [0, 13, 20, 27], AIM = 1.25; // radians they are spread over, and units from the face, after each doubling; which way the middle of them goes, from straight ahead of him
const school = () => (fishes ??= sheetOf(FISH.cell, FISH.cell, FISH.turns, FISH.bends, (g, col, row) => {
  g.translate(FISH.cell / 2, FISH.cell / 2); g.rotate((2 * Math.PI * col) / FISH.turns); g.scale(1, -1);
  drawFish(g, { scale: 1, offX: 0, offY: -STAGE.FLOOR_Y }, { x: 0, y: -8, w: FISH.long, h: 16, dir: 1, tick: row ? 0 : Math.PI / 0.7 });
}, { px: UP }));
let fishes = null;
const angle = (n, i) => AIM + FAN[n] * ((i + 0.5) / 2 ** n - 0.5);
function multiply(ctx, p, age, tick) {
  const sheet = school(), n = Math.min(DOUBLES, Math.floor(age / SPLIT)), u = Math.min(1, (age - n * SPLIT + 1) / SPLIT), t = Math.max(0, age - p.stop);
  for (let i = 0; i < 2 ** n; i++) {
    const from = n ? angle(n - 1, i >> 1) : AIM, a = from + (angle(n, i) - from) * u, r = n ? OUT[n - 1] + (OUT[n] - OUT[n - 1]) * u : 0;
    fly(p.x + r * Math.cos(a), p.up + r * Math.sin(a), (4 + 4 * noise(i)) * Math.cos(a), 4 + (4 + 3 * noise(i + 9)) * Math.sin(a), t, 6);
    const way = at.down ? (Math.cos(a) < 0 ? Math.PI : 0) : t ? Math.atan2(at.vy, (4 + 4 * noise(i)) * Math.cos(a)) : a; // it goes where it looks; on the floor it lies, and flaps
    put(ctx, sheet, turnOf(way, FISH.turns), ((tick + 3 * i) >> 2) & 1, at.x, at.up - FISH.cell / 2);
  }
}

// --- What he has torn off, between his teeth ------------------------------------------------------------------------------------------------
const RAG = { w: 30, h: 44, ways: 4, up: 6, ahead: 21 }, rags = new Map(); // `up`, `ahead`: his mouth, in rig units from his neck, along the bone of his head and before it
function ragOf(color) {
  if (!rags.has(color)) rags.set(color, sheetOf(RAG.w, RAG.h, RAG.ways, 1, (g, col) => {
    const s = [-5, -1.5, 2, 5][col]; g.fillStyle = color; g.beginPath(); g.moveTo(11, 42); g.quadraticCurveTo(6 + s / 2, 26, 3 + s, 10); g.lineTo(9 + s, 14); g.lineTo(12 + s, 4); g.lineTo(17 + s, 12); g.lineTo(22 + s, 6); g.quadraticCurveTo(23 + s / 2, 28, 19, 42); g.fill();
    g.fillStyle = 'rgba(0, 0, 0, 0.22)'; g.fill(); g.strokeStyle = 'rgba(0, 0, 0, 0.35)'; g.lineWidth = 1.6; for (const x of [11, 17]) { g.beginPath(); g.moveTo(15, 41); g.quadraticCurveTo(x + s / 2, 27, x + s, 15); g.stroke(); } // the folds
  }, { px: UP }));
  return rags.get(color);
}
// While the game stands still the cloth is between his mouth and the chest of the other; then it is his.
function tear(ctx, { f, bones, size }, from, state) {
  const { x1, y1, x2, y2 } = bones.find((b) => b.id === 'head'), k = size / Math.hypot(x2 - x1, y2 - y1), ux = k * (x2 - x1), uy = k * (y2 - y1), x = x1 + RAG.up * ux + RAG.ahead * uy, up = f.y + y1 + RAG.up * uy - RAG.ahead * ux;
  const { skin } = from.char, color = from.other ? skin.alt : skin.color;
  if (state.hitstop === 0) { put(ctx, ragOf(color), (state.tick >> 2) % RAG.ways, 0, x, up - RAG.h); return; }
  const his = from.bones.find((b) => b.id === 'torso'), to = (from.f.x - f.x) * f.facing + from.body.facing * f.facing * (0.3 * his.x1 + 0.7 * his.x2), at = from.f.y + 0.3 * his.y1 + 0.7 * his.y2;
  const mid = (x + to) / 2, y = -(up + at) / 2; // drawn tight: narrow at his teeth, and the threads run to them
  ctx.beginPath(); ctx.moveTo(x - 3, -up - 3); ctx.quadraticCurveTo(mid, y - 3, to + 6, -at - 17); ctx.quadraticCurveTo(to - 3, -at, to + 6, -at + 17); ctx.quadraticCurveTo(mid, y + 5, x - 3, -up + 4); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#1c120a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.beginPath(); for (const v of [-7, 1, 8]) { ctx.moveTo(x, -up); ctx.quadraticCurveTo(mid, y + v / 4, to, -at + v); } ctx.stroke();
}

// Where something thrown from (x, up) is after `t` ticks: it stops on the floor, `low` units under its middle. Into `at`, the same one each time.
const at = { x: 0, up: 0, vy: 0, down: false }, PULL = 0.62;
function fly(x, up, vx, vy, t, low) {
  const high = Math.max(0, up - low), lands = (vy + Math.sqrt(vy * vy + 2 * PULL * high)) / PULL, n = Math.min(t, lands);
  at.x = x + vx * n; at.up = Math.max(low, up + vy * n - (PULL * n * n) / 2); at.vy = vy - PULL * n; at.down = t >= lands;
}
const turnOf = (a, turns) => ((Math.round((a * turns) / (2 * Math.PI)) % turns) + turns) % turns;

const LEAVES = { fish: { made: school, draw: multiply } }, LIFE = 62, FADES = 12; // by what he strikes with (`prop`); ticks
export function createArts({ calm = () => false } = {}) {
  const cut = createCut(), left = [null, null]; // by who struck
  const enter = ({ fighters }) => { left.fill(null); for (const f of fighters) for (const { prop } of Object.values(getChar(f.charId).moves)) LEAVES[prop]?.made(); }; // painted when he comes on the stage, not at the blow
  return {
    note(ev, state) {
      if (cut(state)) enter(state);
      if (ev.type !== 'hit' || ev.blocked) return;
      const att = state.fighters[ev.attacker], move = getChar(att.charId).moves[ev.move], leaves = LEAVES[move?.prop];
      if (leaves) left[ev.attacker] = { draw: leaves.draw, born: state.tick, stop: move.hitstop, on: ev.defender, dir: att.facing, x: ev.x, up: ev.y, much: 1 };
    },
    // Over the bodies. `view`: that of the stage; `cast`: who is drawn in this frame (cast.js).
    draw(ctx, view, state, cast) {
      if (cut(state)) enter(state);
      for (let i = 0; i < left.length; i++) {
        const p = left[i], age = p && state.tick - p.born; if (!p) continue;
        if (age >= LIFE || (calm() && age >= p.stop)) { left[i] = null; continue; }
        const him = age < p.stop ? cast.find(({ f }) => f.idx === p.on) : null, neck = him?.bones.find((b) => b.id === 'head'); // on his face, as long as the game stands still
        if (neck) { p.x = him.f.x + him.body.facing * neck.x1; p.up = him.f.y + neck.y1; }
        p.much = Math.min(1, (LIFE - age) / FADES);
        ctx.save(); units(ctx, view, 0, 1); ctx.globalAlpha = p.much; p.draw(ctx, p, age, state.tick); ctx.restore();
      }
      for (const one of cast) {
        const { f } = one, move = f.action === 'attack' ? getMove(f) : null, from = cast.find((x) => x !== one);
        if (from && move?.kind === 'throw' && move.by === 'head' && f.moveConnect === 'hit') { ctx.save(); units(ctx, view, f.x, f.facing); tear(ctx, one, from, state); ctx.restore(); }
      }
    },
  };
}
// From here on: units from the floor at `x`, along `way`, y down.
function units(ctx, view, x, way) { const k = view.scale; ctx.transform(k * way, 0, 0, k, view.offX + x * k, view.offY + STAGE.FLOOR_Y * k); }
