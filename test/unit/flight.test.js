import test from 'node:test';
import assert from 'node:assert/strict';
import { above, cross, FLIGHT, flight, near, room, unitOf } from '../../src/app/flight.js';
import { BOX, LARGE, roadsOf, WORLD } from '../../src/app/roads.js';
import { ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { HOME } from '../../src/render/late.js';

// The page as it is at each size (measured, 27 December 2026): the screen; the title, with the longest name in it; the button; how wide and high the name of a place is.
const PAGES = [
  [[568, 320], { l: 44, t: 6, r: 524, b: 37 }, { l: 407, t: 250, r: 552, b: 306 }, [125, 24]], [[667, 375], { l: 93, t: 6, r: 574, b: 37 }, { l: 506, t: 305, r: 651, b: 361 }, [125, 24]], [[844, 390], { l: 182, t: 6, r: 662, b: 37 }, { l: 683, t: 320, r: 828, b: 376 }, [125, 24]],
  [[1024, 768], { l: 56, t: 12, r: 968, b: 77 }, { l: 813, t: 693, r: 1007, b: 753 }, [165, 32]], [[1920, 1080], { l: 320, t: 17, r: 1600, b: 109 }, { l: 1576, t: 940, r: 1888, b: 1052 }, [240, 49]],
], ladders = [...new Set(ROSTER_ORDER.map((id) => ladderOf(id).map((c) => HOME[c]).join()))].map((s) => s.split(',')), { size, places } = WORLD;
const each = (fn) => { for (const [screen, title, main, name] of PAGES) for (const homes of ladders) { const roads = roadsOf(homes); for (const [i, next] of homes.entries()) { const spot = places[next], to = near(screen, size, spot, { title, main, name }), way = flight(screen, size, i ? roads[i - 1] : [], to, spot, { title, main }); fn({ screen, title, main, name, spot, to, ...way, u: unitOf(screen), why: `${screen.join('x')}, ${homes}, ${next}` }); } } };
const boxOf = (spot, k, [x, y, z], u) => { const [X, Y] = [x + spot[0] * u * z, y + spot[1] * u * z], q = k * u * z; return { l: X - (BOX[0] / 2) * q, t: Y - (BOX[1] / 2) * q, r: X + (BOX[0] / 2 + 2.5) * q, b: Y + (BOX[1] / 2) * q }; };

test('the camera begins above all of the map and ends near the next place, which is whole then, with its name, and as large as it gets', () => each(({ screen: [w, h], title, main, name: [wide, high], spot, to, frames, large, u, why }) => {
  const [x, y, z] = above([w, h], size), off = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))); assert.ok(x >= 0 && y >= 0 && x + size[0] * u * z <= w && y + size[1] * u * z <= h, why);
  assert.ok(off(frames[0], [x, y, z]) < 0.5, `${why}: it begins at ${frames[0]}`); assert.ok(off(frames.at(-1), to) < 0.5, `${why}: it ends at ${frames.at(-1)} and not at ${to}`); assert.equal(to[2], 1); assert.equal(large.at(-1), LARGE); assert.equal(large[0], 1);
  const b = boxOf(spot, LARGE, to, u), n = { l: (b.l + b.r - 2.5 * LARGE * u) / 2 - wide / 2, t: b.b, r: (b.l + b.r - 2.5 * LARGE * u) / 2 + wide / 2, b: b.b + high }; assert.ok(b.l >= 0 && b.r <= w && b.t >= title.b && n.b <= h, why); assert.ok(!cross(b, main) && !cross(n, main), why);
}));
test('who stands in the corner where the button is has his name beside it, and is whole', () => { // nobody does today
  for (const [screen, title, main, name] of PAGES) { const spot = [size[0] - 31, size[1] - 27], u = unitOf(screen), to = near(screen, size, spot, { title, main, name }), b = boxOf(spot, LARGE, to, u), x = to[0] + spot[0] * u, n = { l: x - name[0] / 2, t: b.b, r: x + name[0] / 2, b: b.b + name[1] }; assert.ok(!cross(n, main) && !cross(b, main) && n.l > 0 && n.b < screen[1] && b.r < screen[0] && b.t > title.b, screen.join('x')); }
});
test('neither the title nor the button lies on the next place at any moment of the way', () => each(({ title, main, spot, frames, large, u, why }) => { for (const [i, view] of frames.entries()) { const b = boxOf(spot, large[i], view, u); assert.ok(!cross(b, title) && !cross(b, main), `${why}: at ${i} hundredths`); } }));
test('it sets out, goes and stops without a jerk, and the parchment fills the screen as soon as it can', () => each(({ screen: [w, h], frames, u, why }) => {
  const by = frames.slice(1).map(([x, y, z], i) => { const [X, Y, Z] = frames[i]; return [((w / 2 - X) / Z) * z + x - w / 2, ((h / 2 - Y) / Z) * z + y - h / 2]; }); // how far what is in the middle goes from one to the next
  for (const [i, [x, y]] of by.entries()) if (i) assert.ok(Math.hypot(x - by[i - 1][0], y - by[i - 1][1]) < h * 0.003, `${why}: at ${i} hundredths`); for (const e of [by[0], by.at(-1)]) assert.ok(Math.hypot(...e) < h * 0.0015, why);
  for (const [x, y, z] of frames) if (size[0] * u * z > 1.15 * w && size[1] * u * z > 1.15 * h) assert.ok(Math.max(x, y, w - x - size[0] * u * z, h - y - size[1] * u * z) < h * 0.08, `${why}: too much of the table`);
}));
test('the dashes of the last stretch come one after the other while it goes, and the last before it stands', () => each(({ when }) => { const at = [0.1, 0.3, 0.5, 0.7, 0.9].map(when); for (const [i, ms] of at.entries()) assert.ok(ms > (at[i - 1] ?? 0.2 * FLIGHT) && ms < 0.95 * FLIGHT, `${at}`); }));
test('a name is said where it has room: whole on the screen, on nothing that is taken, and the first one that wants a room has it', () => {
  const b = (l, t) => ({ l, t, r: l + 100, b: t + 20 }); assert.deepEqual(room([500, 300], [b(10, 10), b(60, 20), b(60, 40), b(390, 100), b(397, 200), b(200, 200)], [b(250, 210)]), [true, false, true, true, false, false]);
});
