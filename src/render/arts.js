import { getChar } from '../data/roster.js';
import { STAGE } from '../sim/constants.js';
import { createCut } from './cut.js';
import { drawFish } from './props.js';
import { noise, put, sheetOf } from './supers.js';

// What a strong blow leaves over the bodies when it lands: the fish of Gesù, which multiplies in the face of who takes it. The clock is the tick of the match: they go on while the game stands still for the blow, and that is when they are seen.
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
    },
  };
}
// From here on: units from the floor at `x`, along `way`, y down.
function units(ctx, view, x, way) { const k = view.scale; ctx.transform(k * way, 0, 0, k, view.offX + x * k, view.offY + STAGE.FLOOR_Y * k); }
