import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS } from '../../src/data/atlas/index.js';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { getChar } from '../../src/data/roster.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN } from '../../src/sim/constants.js';
import { hashState } from '../../src/sim/hash.js';
import { step } from '../../src/sim/step.js';
import { createLoose, overFloor } from '../../src/render/loose.js';
import { hinge } from '../../src/render/skin-cutout.js';
import { createMotion } from '../../src/render/motion.js';
import { solve } from '../../src/render/rig.js';
import { newFight, place } from '../helpers/sim.js';

// plays `inputs` for fighter 0 and gives what swings on every tick
function film(s, inputs, opts) {
  const loose = createLoose(opts), motion = createMotion(), [f] = s.fighters, c = getChar(f.charId), k = c.stats.h / 200;
  const look = () => loose.swing(s, f, solve(HUMANOID, motion.pose(s, f, c), k), k);
  look();
  return inputs.map((bits) => { step(s, [bits, 0]); return look(); });
}
const start = (id = 'babbo') => place(newFight({ chars: [id, 'gesu'] }), 200, 850);

test('a piece at rest hangs where it hangs in the picture', () => {
  const piece = ATLAS.babbo.loose.tail, a = (piece.upright * Math.PI) / 180;
  const h = hinge(piece, { x1: 0, y1: 0, x2: 30 * Math.cos(a), y2: 30 * Math.sin(a) }, 1);
  assert.ok(Math.abs(h.angle - piece.rest) < 1e-9);
});
test('the tail of the hat stays behind when he starts, goes past when he stops, then hangs still', () => {
  const tail = film(start(), [...Array(30).fill(IN.RIGHT), ...Array(240).fill(0)]).map((o) => o.tail);
  assert.ok(Math.min(...tail.slice(0, 12)) < -5, `${tail.slice(0, 12)}`);
  assert.ok(Math.max(...tail.slice(30, 50)) > 5, `${tail.slice(30, 50)}`);
  assert.ok(Math.max(...tail.slice(-60).map(Math.abs)) < 3, `${tail.slice(-60)}`); // only the breath moves it
});
test('still for who asked for less motion', () => {
  for (const o of film(start(), Array(20).fill(IN.RIGHT), { calm: () => true })) assert.deepEqual(o, { tail: 0, beard: 0 });
});
test('the floor stops a piece on the side it comes from', () => {
  assert.equal(overFloor(-90, 30, 20, 4), -90); // out of reach
  assert.ok(Math.abs(overFloor(-100, 14, 20, 4) + 150) < 1e-9); // sin = -0.5
  assert.ok(Math.abs(overFloor(-80, 14, 20, 4) + 30) < 1e-9);
  assert.ok(Math.abs(overFloor(280, 14, 20, 4) - 330) < 1e-9); // the same, one turn later
  assert.equal(overFloor(10, 14, 20, 4), 10);
});
test('a whole fight: no piece goes past its limit or into the floor, the simulation is only read', () => {
  const cpu = ['inquisitore', 'parroco'], s = newFight({ cpu, seed: 5 }), plain = newFight({ cpu, seed: 5 });
  const loose = createLoose(), motion = createMotion();
  for (let i = 0; i < 1200; i++) {
    step(s, [cpuInput(s, 0), cpuInput(s, 1)]); step(plain, [cpuInput(plain, 0), cpuInput(plain, 1)]);
    for (const f of s.fighters) {
      const c = getChar(f.charId), k = c.stats.h / 200;
      const segs = solve(HUMANOID, motion.pose(s, f, c), k), { loose: pieces, unit } = ATLAS[f.charId];
      for (const [id, v] of Object.entries(loose.swing(s, f, segs, k))) {
        const q = pieces[id], h = hinge(q, segs.find((b) => b.id === q.on), k), up = f.y + h.y;
        const end = up + (q.len / unit) * k * Math.sin(((h.angle + v) * Math.PI) / 180) - q.r * k;
        assert.ok(end > -1e-6 || up < q.r * k, `tick ${s.tick} ${f.action} ${id}: ${end} under the floor`);
        assert.ok(Math.abs(v) <= q.limit + 1e-9 || end < 1e-6, `tick ${s.tick} ${id} ${v}`);
      }
    }
  }
  assert.equal(hashState(s), hashState(plain));
});
