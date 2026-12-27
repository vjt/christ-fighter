import test from 'node:test';
import assert from 'node:assert/strict';
import { BOX, dashesOf, drawnOn, LARGE, nameOf, roadsOf, WORLD } from '../../src/app/roads.js';
import { ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { HOME } from '../../src/render/late.js';

// Where the places stand is written by hand, and the roads find their way by themselves: these say when a place stands where they cannot (docs/places.md, "One more place"). That `ink` is what is drawn is seen on the pictures: test/browser/map.shared.js.
const ladders = [...new Set(ROSTER_ORDER.map((id) => ladderOf(id).map((c) => HOME[c]).join()))].map((s) => s.split(',')), { places, chest, size } = WORLD, all = Object.entries(places), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// What a drawing takes, `k` times as large, with the face at its right, and a unit of air. And the chest.
const box = ([x, y], k = 1) => [x - (BOX[0] / 2) * k - 1, y - (BOX[1] / 2) * k - 1, x + (BOX[0] / 2 + 2.5) * k + 1, y + (BOX[1] / 2) * k + 1], CHEST = [chest[0] - 10, chest[1] - 8, chest[0] + 10, chest[1] + 9], hit = (u, v) => u[0] < v[2] && v[0] < u[2] && u[1] < v[3] && v[1] < u[3];
const cut = ([p, q], [r, s]) => { const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0; };

test('every home is on the map, with a name, its ink, and room for it when it is the next one: then it is larger, and lies on nobody, nor its name', () => {
  assert.deepEqual(Object.keys(places).sort(), [...new Set(Object.values(HOME))].sort()); assert.deepEqual(Object.keys(T.places).sort(), Object.keys(places).sort());
  for (const one of [...Object.keys(places), 'chest']) assert.ok(WORLD.ink[one].length === 16 && WORLD.ink[one].every((r) => r >= 4 && r <= 17), one);
  for (const [one, at] of all) {
    const big = box(at, LARGE), name = nameOf(at, LARGE); for (const [l, t, r, b] of [big, name]) assert.ok(l >= 4 && t >= 4 && r <= size[0] - 4 && b <= size[1] - 4, `${one} goes over the edge of the parchment`);
    for (const [other, there] of [['the chest', null], ...all]) if (other !== one) { const [its, said] = there ? [box(there), nameOf(there)] : [CHEST, CHEST]; assert.ok(!hit(big, its) && !hit(name, its) && !hit(big, said), `${one}, when it is large, and ${other}`); }
  }
});
test('on no ladder does a road cross another, go over a place, a face or a name, or end far from the ink; and each is seen as one road, of three dashes at least, wherever one stands', () => {
  const drawn = drawnOn(WORLD), next = Object.fromEntries(all.map(([one]) => [one, drawnOn(WORLD, one)]));
  for (const homes of ladders) {
    const roads = roadsOf(homes), way = [...homes, 'chest'], why = (i) => `${homes}: from ${way[i]} to ${way[i + 1]}`, lines = roads.map((r) => r.slice(1).map((p, i) => [r[i], p])); assert.equal(roads.length, homes.length);
    for (const [i, a] of lines.entries()) for (const [j, b] of lines.entries()) if (j > i) assert.ok(!a.some((s) => b.some((q) => cut(s, q))), `${why(i)} crosses the one ${why(j)}`);
    for (const [i, road] of roads.entries()) {
      if (way[i] === way[i + 1]) { assert.deepEqual(road, []); continue; }
      const dashes = dashesOf(road, drawn), spot = (one) => places[one] ?? chest, points = dashes.flat(); assert.ok(dashes.length >= 3, why(i));
      for (const p of points) for (const [one, at] of all) { const [l, t, r, b] = nameOf(at); assert.ok(p[0] < l || p[0] > r || p[1] < t || p[1] > b, `${why(i)}: over the name of ${one}`); if (one !== way[i] && one !== way[i + 1]) assert.ok(Math.abs(p[0] - at[0]) > BOX[0] / 2 || Math.abs(p[1] - at[1]) > BOX[1] / 2, `${why(i)}: over ${one}`); }
      for (const [one, p] of [[way[i], points[0]], [way[i + 1], points.at(-1)]]) { const at = spot(one), long = far(p, at); let off = 0; while (!drawn(p.map((v, a) => v + ((at[a] - v) * off) / long))) off += 0.1; assert.ok(off < 3.5, `${why(i)}: ${off.toFixed(1)} from ${one}`); }
      for (const one of new Set(homes)) { const seen = dashes.map((d) => (d.some(next[one]) ? ' ' : '-')).join('').trim(); assert.ok(seen.length >= 3 && !seen.includes(' '), `${why(i)}, when one goes to ${one}: "${seen}"`); }
    }
  }
});
test('from one dash to the next it is as far as from any other, and a road is the same each time', () => {
  const [homes] = ladders, drawn = drawnOn(WORLD); assert.deepEqual(roadsOf(homes), roadsOf(homes));
  for (const road of roadsOf(homes)) { const steps = dashesOf(road, () => false); for (const [i, [a]] of steps.entries()) if (i) assert.ok(Math.abs(far(a, steps[i - 1][0]) - 3) < 0.7, `${far(a, steps[i - 1][0])}`); assert.deepEqual(dashesOf(road, () => true), []); assert.ok(!dashesOf(road, drawn).flat().some(drawn)); }
});
