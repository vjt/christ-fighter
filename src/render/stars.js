import { FONT } from '../data/font.js';
import { getChar } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { T } from '../data/strings.js';
import { RULES } from '../sim/constants.js';
import { poseFor } from './poses.js';
import { solve } from './rig.js';
import { headTop } from './skin-cutout.js';
import { worldToScreen } from './view.js';

const STARS = 5, WIDE = 38, FLAT = 10, SIZE = 9, FALL = 26; // units, and ticks
const turned = (left) => -(0.04 * left + 0.0005 * left * left); // radians, with so many ticks left: slower and slower
const WORDS = { up: 34, px: 24 };

// Where the top of his head is while he sways, in units of the scene.
function crownOf(f, tick) {
  const char = getChar(f.charId), k = char.stats.h / 200, head = solve(rigOf(char), poseFor(f, char, tick), k).find((s) => s.id === 'head');
  return { x: f.x + f.facing * head.x2, y: f.y + head.y2 + headTop(char.id) * k };
}
function star(ctx, x, y, r) {
  ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = (j * Math.PI) / 5 - Math.PI / 2, d = j % 2 ? 0.45 * r : r; ctx.lineTo(x + d * Math.cos(a), y + d * Math.sin(a)); }
  ctx.closePath(); ctx.stroke(); ctx.fill();
}
// The stars that go round the head of who is dizzy in a fight: fewer the less it lasts, and one falls off each time he presses something, so that he sees it helps.
// For a player, not for the computer, what he can do about it. Who wants less motion sees them stand still, and be fewer.
export function createStars({ calm = () => false } = {}) {
  const falls = [], pressed = [0, 0];
  return function draw(ctx, view, state) {
    for (const f of state.fighters) {
      const n = state.phase === 'fight' && f.action === 'dizzy' ? Math.round((RULES.DIZZY_TICKS - f.stun - f.actionTick) / RULES.DIZZY_PRESS) : 0; // how often he has pressed: the rest is time
      if (n > pressed[f.idx] && !calm()) falls.push({ born: state.tick, side: n % 2 ? 1 : -1, ...crownOf(f, state.tick) });
      pressed[f.idx] = n;
    }
    while (falls.length && (state.tick - falls[0].born > FALL || state.tick < falls[0].born)) falls.shift();
    if (state.phase === 'fight') for (const f of state.fighters) if (f.action === 'dizzy') round(ctx, view, state, f, calm());
    for (const { born, side, x, y } of falls) {
      const t = state.tick - born, k = view.scale, { sx, sy } = worldToScreen(view, x + side * (WIDE + 2.2 * t), y + 3 * t - 0.32 * t * t);
      ctx.save(); ctx.globalAlpha = 1 - t / (FALL + 1); ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd54a'; ctx.lineWidth = Math.max(1.5, 3 * k); star(ctx, sx, sy, SIZE * k); ctx.restore();
    }
  };
}
function round(ctx, view, state, f, still) {
  const k = view.scale, at = crownOf(f, state.tick), { sx, sy } = worldToScreen(view, at.x, at.y);
  ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd54a'; ctx.lineWidth = Math.max(1.5, 3 * k);
  const count = Math.max(1, Math.ceil((STARS * f.stun) / RULES.DIZZY_TICKS)), ring = Array.from({ length: count }, (_, j) => (still ? 0 : turned(f.stun)) + (j * 2 * Math.PI) / count).sort((a, b) => Math.sin(a) - Math.sin(b)); // the near ones over the far ones
  for (const a of ring) star(ctx, sx + WIDE * k * Math.cos(a), sy + FLAT * k * Math.sin(a), SIZE * k * (1 + 0.25 * Math.sin(a)));
  if (state.config.cpu[f.idx] === null) {
    ctx.font = `900 ${WORDS.px * k}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = Math.max(2, 4 * k); ctx.fillStyle = '#ffffff';
    ctx.strokeText(T.wake, sx, sy - WORDS.up * k); ctx.fillText(T.wake, sx, sy - WORDS.up * k);
  }
  ctx.restore();
}
