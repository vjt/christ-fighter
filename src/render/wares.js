import { getMove } from '../sim/moves.js';
import { createCut } from './cut.js';
import { held, putTuft, tuft } from './props.js';
import { noise, sheetOf } from './supers.js';
import { worldToScreen } from './view.js';

// What comes off the things that are held, in a strong blow: a present out of the sack, one at a blow and never the same twice; the half of a plank that goes its way when it breaks, its splinters, and
// the sawdust that he blows off the other half. The things themselves are in tools.js. All of it goes by the tick of the game: it flies while the blow stops the two.
const W = 48, H = 40, BIG = 1.25, CELLS = { gifts: 3, half: 3 }; // units of a picture; how much larger than that it is seen; how many presents, and where the half of the plank is
const FLIES = { sack: { vx: 4.4, vy: 6, turn: 0.21, lasts: 74 }, plank: { vx: 5, vy: 8, turn: 0.37, lasts: 58 } }, FALL = 0.75, HOP = 0.35, FADES = 14; // units and radians a tick; of the first fall, how high it hops; ticks
const FAR = { sack: 50, plank: 54 }; // units from the hand it comes off at
const CHIPS = 9, FLIGHT = 24, BLOWS = { from: 6, to: 21 }, PUFFS = 6, LIPS = 30; // splinters, and the ticks they fly; ticks after the blow he blows in; puffs; units from the hand to the end of what he holds
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); }, shape = (g, ...at) => { g.beginPath(); for (let i = 0; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]); g.closePath(); g.fill(); };
// A little train, a panettone, coal, and the half of a plank. y up.
function paint(g, col) {
  if (col === 0) {
    g.fillStyle = '#2f9150'; g.fillRect(6, 10, 24, 12); g.fillStyle = '#d23a2c'; g.fillRect(27, 10, 14, 20); g.fillStyle = '#ffe08a'; g.fillRect(30.5, 19, 7, 7);
    g.fillStyle = '#23303c'; g.fillRect(25, 29, 18, 4); shape(g, 10, 21, 16, 21, 18, 31, 8, 31); g.fillStyle = '#f2c94c'; g.fillRect(6, 15, 21, 2.6); disc(g, 6, 16, 2.6);
    for (const [x, r] of [[12, 5], [23, 5], [36, 6]]) { g.fillStyle = '#23303c'; disc(g, x, r + 2, r); g.fillStyle = '#f2c94c'; disc(g, x, r + 2, r * 0.42); }
  }
  if (col === 1) {
    g.fillStyle = '#b8702b'; g.beginPath(); g.ellipse(24, 20, 18, 16, 0, 0, Math.PI); g.fill(); g.fillStyle = '#d99443'; g.beginPath(); g.ellipse(22, 22, 13, 11, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#5b2b12'; for (const [x, y] of [[13, 25], [20, 31], [28, 26], [34, 30], [24, 23]]) disc(g, x, y, 1.9);
    g.fillStyle = '#e9ded0'; shape(g, 6, 21, 42, 21, 39, 3, 9, 3); g.strokeStyle = '#b5493a'; g.lineWidth = 2; for (let x = 11; x < 40; x += 5) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + (x - 24) * 0.1, 20); g.stroke(); } // its paper
  }
  if (col === 2) {
    for (const [x, y, r] of [[13, 11, 9], [34, 11, 9.5], [24, 22, 10]]) { g.fillStyle = '#2b2d38'; shape(g, x - r, y - 0.5 * r, x - 0.3 * r, y - r, x + r, y - 0.6 * r, x + 0.9 * r, y + 0.5 * r, x + 0.1 * r, y + r, x - 0.8 * r, y + 0.6 * r); g.fillStyle = '#6c7288'; shape(g, x - 0.5 * r, y + 0.4 * r, x, y - 0.2 * r, x + 0.6 * r, y + 0.4 * r, x + 0.1 * r, y + 0.8 * r); }
    g.fillStyle = '#d23a2c'; for (const d of [-1, 1]) { shape(g, 24, 32, 24 + 10 * d, 38, 24 + 10 * d, 28); } disc(g, 24, 32.5, 2.6); // a present all the same: it has a bow
  }
  if (col === 3) {
    g.fillStyle = '#d49d58'; shape(g, 3, 25, 9, 23, 2, 21, 10, 19, 4, 15.5, 45, 15.5, 45, 25); g.strokeStyle = 'rgba(96, 58, 22, 0.6)'; g.lineWidth = 0.8; for (const y of [18, 21.4]) { g.beginPath(); g.moveTo(10, y); g.lineTo(45, y + 0.6); g.stroke(); }
  }
}
let sheet = null;

export function createWares({ calm = () => false } = {}) {
  const cut = createCut(); let things = [], chips = [], gifts = [0, 0], out = [false, false];
  // The end of what he holds, in units of the stage, `far` units of his from his hand.
  function endOf({ f, body, bones, size, tool }, far) { const { arm, a } = held(bones, tool.pose); return { x: f.x + body.facing * (arm.x2 + far * size * Math.cos(a)), y: f.y + arm.y2 + far * size * Math.sin(a) }; }
  // Where a thing is `t` ticks after it came off: up, down, one hop, and it lies.
  function flown({ x, y, dir, vx, vy, turn }, t) {
    const lands = (vy + Math.sqrt(vy * vy + 2 * FALL * y)) / FALL, up = HOP * (lands * FALL - vy), hops = (2 * up) / FALL, a = Math.max(0, Math.min(t - lands, hops)), n = Math.min(t, lands);
    return { x: x + dir * vx * (n + 0.5 * a), y: t < lands ? y + vy * t - (FALL * t * t) / 2 : up * a - (FALL * a * a) / 2, turn: t < lands ? dir * turn * (t - lands) : 0 }; // it comes down on its foot
  }
  return {
    note(e, state) {
      if (cut(state)) { things = []; chips = []; gifts = [0, 0]; }
      if (e.type === 'swing') out[e.idx] = false;
    },
    draw(ctx, view, state, cast) {
      const now = state.tick, k = view.scale;
      for (const one of cast) {
        const { f, tool } = one, move = f.action === 'attack' && tool ? getMove(f) : null, kind = move?.prop, since = move ? f.actionTick - move.startup : -1;
        if (since < 0 || !FLIES[kind]) continue;
        const breaks = kind === 'plank';
        if (!out[f.idx] && (!breaks || f.moveConnect === 'hit')) {
          const at = endOf(one, FAR[kind]); out[f.idx] = true;
          things.push({ ...at, ...FLIES[kind], dir: f.facing, born: now, cell: breaks ? CELLS.half : gifts[f.idx]++ % CELLS.gifts });
          if (breaks && !calm()) chips.push({ ...at, dir: f.facing, born: now });
        }
        if (!breaks || f.moveConnect !== 'hit' || since < BLOWS.from || since > BLOWS.to) continue;
        const from = endOf(one, LIPS), t = (since - BLOWS.from) / (BLOWS.to - BLOWS.from); ctx.save();
        for (let i = 0; i < PUFFS; i++) { // it goes before him, wider and thinner
          const u = Math.min(1, t * 1.5 - 0.08 * i); if (u <= 0) continue; const p = worldToScreen(view, from.x + f.facing * (8 + 95 * u * (1 - 0.09 * i)), from.y + 7 * Math.sin(2.4 * i) * (0.4 + u) + 10 * u * u);
          ctx.globalAlpha = 0.95 * (1 - u * u); putTuft(ctx, tuft('sawdust', '246, 214, 150', '206, 160, 92'), p, (9 + 24 * u) * k, i + 2 * u);
        }
        ctx.restore();
      }
      things = things.filter((p) => now - p.born < p.lasts); chips = chips.filter((p) => now - p.born < FLIGHT);
      if (things.length) sheet ??= sheetOf(W, H, CELLS.half + 1, 1, paint);
      for (const p of things) {
        const t = now - p.born, at = flown(p, t), { sx, sy } = worldToScreen(view, at.x, at.y + (p.cell === CELLS.half ? 4 : (BIG * H) / 2)), { img, px } = sheet, c = BIG * k * Math.cos(at.turn), s = BIG * k * Math.sin(at.turn);
        ctx.save(); if (p.lasts - t < FADES) ctx.globalAlpha = (p.lasts - t) / FADES; ctx.transform(p.dir * c, p.dir * s, -s, c, sx, sy); ctx.drawImage(img, p.cell * W * px, 0, W * px, H * px, -W / 2, -H / 2, W, H); ctx.restore();
      }
      for (const { x, y, dir, born } of chips) {
        const t = now - born + 1; ctx.save(); ctx.fillStyle = '#efc88a'; ctx.globalAlpha = Math.min(1, (FLIGHT - t + 1) / 8);
        for (let i = 0; i < CHIPS; i++) {
          const { sx, sy } = worldToScreen(view, x + dir * (9 * noise(i + 5) - 2.5) * t, Math.max(2, y + (1 + 6 * noise(i)) * t - 0.3 * t * t)), a = 6 * noise(i + 9) + 0.4 * t, l = (5 + 6 * noise(i + 3)) * k;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); ctx.fillRect(-l, -1.3 * k, 2 * l, 2.6 * k); ctx.restore();
        }
        ctx.restore();
      }
    },
    get count() { return things.length; },
  };
}
