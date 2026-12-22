import test from 'node:test';
import assert from 'node:assert/strict';
import { createComboTracker } from '../../src/render/hud.js';
import { newFight, run } from '../helpers/sim.js';

test('what a round says is not said again in the next one, nor in the next match', () => {
  const combo = createComboTracker(), s = run(newFight(), 100);
  combo.update(s);
  const say = () => { combo.note({ type: 'resurrection', stage: 1 }, s.tick); s.fighters[1].comboHits = 2; combo.update(s); s.fighters[1].comboHits = 0; };
  say();
  assert.ok(combo.resText(s)); assert.equal(combo.get(0, s), 2);
  s.round += 1; combo.update(s);
  assert.equal(combo.resText(s), null); assert.equal(combo.get(0, s), 0);
  say();
  const next = run(newFight(), 100); // the same second of another match
  combo.update(next);
  assert.equal(combo.resText(next), null); assert.equal(combo.get(0, next), 0);
});
