import { getChar } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { T } from '../data/strings.js';
import { poseFor } from './poses.js';
import { solve } from './rig.js';
import { headTop } from './skin-cutout.js';
import { worldToScreen } from './view.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const STARS = 4, WIDE = 38, FLAT = 10, SIZE = 9, TURN = 10; // units, and ticks for a radian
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
// The stars that go round the head of who is dizzy in a fight, and for a player, not for the computer, what he can do about it.
export function drawStars(ctx, view, state) {
  if (state.phase !== 'fight') return;
  for (const f of state.fighters) {
    if (f.action !== 'dizzy') continue;
    const k = view.scale, at = crownOf(f, state.tick), { sx, sy } = worldToScreen(view, at.x, at.y);
    ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd54a'; ctx.lineWidth = Math.max(1.5, 3 * k);
    const ring = Array.from({ length: STARS }, (_, j) => state.tick / TURN + (j * 2 * Math.PI) / STARS).sort((a, b) => Math.sin(a) - Math.sin(b)); // the near ones over the far ones
    for (const a of ring) star(ctx, sx + WIDE * k * Math.cos(a), sy + FLAT * k * Math.sin(a), SIZE * k * (1 + 0.25 * Math.sin(a)));
    if (state.config.cpu[f.idx] === null) {
      ctx.font = `900 ${WORDS.px * k}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = Math.max(2, 4 * k); ctx.fillStyle = '#ffffff';
      ctx.strokeText(T.wake, sx, sy - WORDS.up * k); ctx.fillText(T.wake, sx, sy - WORDS.up * k);
    }
    ctx.restore();
  }
}
