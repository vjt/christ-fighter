import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, run, tap, place } from '../helpers/sim.js';

const GAP = (getChar('babbo').stats.w + getChar('gesu').stats.w) / 2;

test('walking into the opponent pushes him to the wall', () => {
  const s = newFight(); const [f0, f1] = s.fighters;
  for (let i = 0; i < 400; i++) {
    tap(s, IN.RIGHT);
    assert.ok(f1.x - f0.x >= GAP, `gap ${f1.x - f0.x} at step ${i}`);
  }
  assert.equal(f1.x, STAGE.WALL_R); assert.equal(f0.x, STAGE.WALL_R - GAP);
});
test('a jumper passes over', () => {
  const s = newFight({ chars: ['gesu', 'babbo'] }); const [f0, f1] = s.fighters;
  place(s, 630 - GAP, 630);
  tap(s, IN.UP | IN.RIGHT); run(s, 40);
  assert.equal(f0.x, 840); assert.equal(f1.x, 630);
  assert.equal(f0.facing, -1); assert.equal(f1.facing, 1);
});
