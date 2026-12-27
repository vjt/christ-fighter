import { BOX, LARGE, smooth } from './roads.js';

// The camera over the map: from where it looks at the end, the way it takes to get there, and what may be said of the places that it sees then. Only numbers: what is on the page is measured and moved by map.js.
// The world is as large as when the camera is near (`u`: pixels to a unit), so nothing is ever shown larger than it was made; from above it is smaller. A view is [x, y, z]: the world begins at x, y of the screen, z times as large.
export const FLIGHT = 2500; // milliseconds
const NEAR = [114, 64], AIR = 8, AWAY = 4, FRAMES = 100; // how many units one sees at least when the camera is near; the air round what is on the page, in pixels; how far past the edge of the parchment the camera goes on its way, in units
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const v = clamp(t, 0, 1); return v * v * v * (v * (6 * v - 15) + 10); }; // slow, fast, slow: neither a start nor a stop is felt
const WIDE = BOX[0] / 2 + 2.5, HIGH = BOX[1] / 2; // of a place, from its middle: to the right, where the face stands out, and down
export const unitOf = ([w, h]) => Math.min(w / NEAR[0], h / NEAR[1]);

// All of it, in the middle of the screen.
export function above([w, h], [W, H], u = unitOf([w, h])) { const z = Math.min((0.98 * w) / (W * u), (0.98 * h) / (H * u)); return [(w - W * u * z) / 2, (h - H * u * z) / 2, z]; }

// Near the place at `spot`, which stands in the middle of what `title` leaves free, with its name (`name`: how wide and how high), and the name beside the button (`main`). The parchment fills the screen, where that can be.
export function near(screen, size, spot, { title, main, name: [wide, high] }) {
  const [w, h] = screen, u = unitOf(screen), [x, y] = spot.map((v) => v * u), half = HIGH * LARGE * u, fit = (v, room, all) => (all < room ? (all - room) / 2 : clamp(v, 0, all - room));
  let left = fit(x - w / 2, w, size[0] * u), top = fit(y + high / 2 - (title.b + h) / 2, h, size[1] * u);
  top = Math.min(top, y - half * 1.12 - AIR - title.b); top = Math.max(top, y + half + high + AIR - h, x + WIDE * LARGE * u + AIR - left > main.l ? y + half + AIR - main.t : -Infinity);
  if (y + half + high + AIR - top > main.t) left = Math.max(left, x + wide / 2 + AIR - main.l);
  return [-left, -top, 1];
}

// The way from above to the view `to`, along `road` (in units; without one, straight down) to the place at `spot`: what is looked at goes from the middle of the map to the road and along it, while the camera comes down, and the place grows. As
// keyframes, the views and how large the place is; and `when(part)`: at which moment the camera is over that part of the road, from 0 to 1.
export function flight(screen, size, road, to, spot, { title, main }) {
  const u = unitOf(screen), from = above(screen, size, u), [w, h] = screen, middle = [size[0] / 2, size[1] / 2], last = [(w / 2 - to[0]) / u, (h / 2 - to[1]) / u], way = road.length ? road : [last], end = way.at(-1);
  // a hand does not follow each bend: the road, smoother, and drawn to where the camera has to be at the end
  const line = smooth(way, 80).map((p, i) => p.map((v, a) => v + (last[a] - end[a]) * ease(way.length > 1 ? i / (way.length - 1) : 1)));
  const over = (part) => { const i = part * (line.length - 1), k = Math.min(Math.floor(i), Math.max(0, line.length - 2)); return line[k].map((v, a) => mix(v, (line[k + 1] ?? line[k])[a], i - k)); }, gone = (t) => ease((t - 0.18) / 0.7);
  // the parchment fills the screen on the way too: past its edge the camera is held back, the more the further, by AWAY units at the most. Where it ends past the edge, for the title or the button, it comes there
  const held = (v, a, z) => { const half = screen[a] / 2 / (u * z), lo = Math.min(half, middle[a]), hi = size[a] - lo, past = Math.max(lo - v, v - hi, 0), back = AWAY * (1 - Math.exp(-past / AWAY)); return past ? (v < lo ? lo - back : hi + back) : v; }, rest = last.map((v, a) => v - held(v, a, 1));
  const parts = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES), deep = parts.map((t) => from[2] ** (1 - ease(t / 0.8))), large = parts.map((t) => mix(1, LARGE, ease((t - 0.45) / 0.5)));
  const seen = smooth(parts.map((t, i) => { const down = ease(t / 0.7); return over(gone(t)).map((v, a) => held(mix(middle[a], v, down), a, deep[i]) + rest[a] * down); }), 80);
  // and nothing of the page lies on the place meanwhile: the camera goes as far up or down as it has to, from a little before to a little after
  const must = seen.map(([x, y], i) => { const q = u * deep[i], at = h / 2 + (spot[1] - y) * q, half = HIGH * large[i] * q; return Math.min(0, at - half - AIR - title.b) || (w / 2 + (spot[0] - x + WIDE * large[i]) * q + AIR > main.l ? Math.max(0, at + half + AIR - main.t) : 0); });
  let lift = must.map((v) => [v]); for (let k = 0; k < 300; k++) lift = smooth(lift, 1).map(([v], i) => [must[i] > 0 ? Math.max(v, must[i]) : Math.min(v, must[i] || v)]);
  lift = smooth(lift, 10);
  return { frames: deep.map((z, i) => [w / 2 - seen[i][0] * u * z, h / 2 - seen[i][1] * u * z - lift[i][0], z]), large, when: (part) => FLIGHT * parts.find((t) => gone(t) >= part) };
}

export const cross = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
// What has room at the end: of these boxes, in the order in which they matter, those that are whole on the screen and lie on nothing that is `taken`, nor on one that has its room already.
export function room([w, h], boxes, taken) {
  const kept = [...taken]; return boxes.map((b) => { const free = b.l >= 4 && b.t >= 4 && b.r <= w - 4 && b.b <= h - 4 && !kept.some((k) => cross(b, k)); if (free) kept.push(b); return free; });
}
