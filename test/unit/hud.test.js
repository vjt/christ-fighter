import test from 'node:test';
import assert from 'node:assert/strict';
import { createComboTracker, drawHud, figures } from '../../src/render/hud.js';
import { newFight, run } from '../helpers/sim.js';

test('what a round says is not said again in the next one, nor in the next match', () => {
  const combo = createComboTracker(), s = run(newFight(), 100);
  combo.update(s);
  const say = () => { combo.note({ type: 'resurrection', stage: 1 }, s.tick); combo.update(s); };
  say();
  assert.ok(combo.resText(s));
  s.round += 1; combo.update(s);
  assert.equal(combo.resText(s), null);
  say();
  const next = run(newFight(), 100); // the same second of another match
  combo.update(next);
  assert.equal(combo.resText(next), null);
});
test('the points stand over the inner end of his bar, away from the pause of the glass, with a point every three figures; a match without points shows none', () => {
  const view = { scale: 2, offX: 7, offY: 0 }, written = (points) => { const said = [], ctx = new Proxy({ measureText: () => ({ width: 10 }) }, { get: (t, k) => t[k] ?? ((...a) => { if (k === 'fillText') said.push([...a, t.textAlign]); }), set: (t, k, v) => { t[k] = v; return true; } }); drawHud(ctx, view, newFight(), null, Infinity, () => 1, points); return said; };
  const plain = written(null), more = written(1_260_500).filter(([text]) => !plain.some(([other]) => other === text)); assert.deepEqual(more, [['1.260.500', 7 + 430 * 2, 38 * 2, 'right']]);
  assert.deepEqual([0, 900, 1000, 98_700, 9_876_500].map(figures), ['0', '900', '1.000', '98.700', '9.876.500']); assert.ok(written(0).some(([text]) => text === '0'), 'zero is said too');
});
