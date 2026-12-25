import { girthOf } from '../body.js';
import { castShadow, drawSpot, nearest, traceBody } from '../lighting.js';
import { aboutMiddle, pressedAt } from '../view.js';

// The shadows that are painted, of the painted bodies and of those in 3D for who wants light graphics. They know one lantern: the one nearer to the middle of the two.
export const lampOf = (lamps, cast) => nearest(lamps, cast.reduce((sum, { f }) => sum + f.x, 0) / cast.length);

// What one of the cast covers of the floor, for his shadow: the body and the feet, not the arms.
export function footprint({ f, char, body, bones }) {
  const a = (f.turn ?? 0) * f.facing * body.facing, sin = Math.sin(a), cos = Math.cos(a), [wide, tall] = f.pressed ?? [1, 1], over = (x, y) => body.x + body.facing * (x * wide * cos + (y - char.stats.h / 2) * tall * sin); // where it is when he is turned over
  const xs = bones.filter((s) => !s.id.startsWith('arm')).flatMap((s) => [over(s.x1, s.y1), over(s.x2, s.y2)]);
  return { l: Math.min(...xs), r: Math.max(...xs), up: Math.max(0, f.y) };
}

// The shadows of the cast, flat on the floor, and the dark spot under them.
export function flatShadows(ctx, view, cast, lamps) {
  const lamp = lampOf(lamps, cast);
  for (const one of cast.filter((x) => !x.gone)) {
    const { f, char, pose, size, bones, body } = one;
    castShadow(ctx, view, lamp, f.x, (g) => {
      const trace = () => traceBody(g, body, bones, girthOf(char, pose, size)); if (!f.turn && !f.pressed) { trace(); return; }
      g.save(); if (f.turn) aboutMiddle(g, f.x, f.y + (char.stats.h / 2) * (f.pressed?.[1] ?? 1), -f.turn * f.facing); if (f.pressed) pressedAt(g, f.x, f.y, f.pressed); trace(); g.restore();
    }, f.y < 0);
    drawSpot(ctx, view, footprint(one));
  }
}
