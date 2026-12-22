import { createCut } from './cut.js';
import { noise, soft } from './effects.js';
import { worldToScreen } from './view.js';

const GOLD = '#ffd54a', MOTES = 16, RISE = 70, FLAT = 0.2; // ticks that a mote takes to go up; how flat a ring on the floor is seen
const SAND = 60, RUNS = 34; // grains, and ticks that they take to be gone

// The light of the Trasfigurazione. Behind the bodies: while he stands still for it (`glow`, from cast.js, 0 to 1) a ring on the floor closes on him, so that both read how long it takes,
// and more and more gold goes up; who has it (`gold`) keeps the light. In front of them: when it is lost, or spent, it runs off him like sand.
export function createGlory({ calm = () => false } = {}) {
  const had = [0, 0], sand = [], cut = createCut();
  return {
    behind(ctx, view, state, cast) { const still = calm(); for (const one of cast) if (one.glow && !one.gone) light(ctx, view, state.tick, one, still); },
    front(ctx, view, state, cast) {
      if (cut(state)) { had.fill(0); sand.length = 0; }
      for (const { f, char, glow } of cast) {
        if (had[f.idx] > glow) sand.push({ born: state.tick, x: f.x, y: f.y, h: char.stats.h, w: char.stats.w, much: had[f.idx] });
        had[f.idx] = glow;
      }
      while (sand.length && (state.tick - sand[0].born > RUNS || state.tick < sand[0].born)) sand.shift();
      if (!calm()) for (const s of sand) run(ctx, view, state.tick - s.born, s);
    },
  };
}
function light(ctx, view, tick, { f, char, glow, gold }, still) {
  const k = view.scale, h = char.stats.h, { sx, sy } = worldToScreen(view, f.x, f.y + 0.55 * h), floor = worldToScreen(view, f.x, 0).sy;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (!gold) {
    const r = (0.6 * char.stats.w + 0.9 * h * (1 - glow)) * k;
    ctx.globalAlpha = 0.55 + 0.45 * glow; ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2, (3 + 2 * glow) * k); ctx.beginPath(); ctx.ellipse(sx, floor, r, FLAT * r, 0, 0, 2 * Math.PI); ctx.stroke();
  }
  const r = h * (0.45 + 0.3 * glow + (still ? 0 : 0.03 * Math.sin(tick / 9))) * k; ctx.globalAlpha = gold ? 0.55 : 0.2 + 0.6 * glow; ctx.drawImage(soft(GOLD), sx - r, sy - r, 2 * r, 2 * r);
  ctx.fillStyle = GOLD;
  if (!still) for (let j = 0; j < MOTES * glow * (gold ? 0.5 : 1); j++) {
    const t = ((tick + RISE * noise(j)) % RISE) / RISE, x = sx + (noise(3.7 * j) - 0.5) * char.stats.w * 1.6 * k, y = floor - (f.y + t * h * 1.15) * k;
    ctx.globalAlpha = Math.sin(Math.PI * t); ctx.beginPath(); ctx.arc(x, y, (3 - 1.8 * t) * k, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.restore();
}
function run(ctx, view, t, { x, y, h, w, much }) {
  ctx.save(); ctx.fillStyle = GOLD; ctx.globalAlpha = 1 - t / (RUNS + 1);
  for (let j = 0; j < SAND * much; j++) {
    const from = y + h * (0.2 + 0.8 * noise(j)), at = Math.max(0, from - 0.3 * t * t), { sx, sy } = worldToScreen(view, x + (noise(5.3 * j) - 0.5) * w * (1.2 + 0.03 * t), at);
    ctx.beginPath(); ctx.arc(sx, sy, (2 + 1.6 * noise(1.9 * j)) * view.scale, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.restore();
}
