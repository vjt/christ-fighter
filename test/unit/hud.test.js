import test from 'node:test';
import assert from 'node:assert/strict';
import pacco from '../../src/sim/carismi/pacco.js';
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

// Every bar that is filled, with its colour, as strings; `gauge`: what the Carisma of Babbo Natale shows, who has nothing that fills.
function bars(gauge) {
  const all = [], t = { measureText: (x) => ({ width: 10 * x.length }) }, ctx = new Proxy(t, { get: (o, k) => (k in o ? o[k] : k === 'fillRect' ? (...at) => all.push([o.fillStyle, (o.globalAlpha ?? 1).toFixed(1), ...at.map(Math.round)].join(' ')) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  pacco.gauge = gauge; try { drawHud(ctx, { scale: 2, offX: 10, offY: 20 }, newFight({ chars: ['babbo', 'babbo'] })); } finally { delete pacco.gauge; } return all;
}
const more = (a, b) => a.filter((x) => !b.includes(x)), FULL_W = 400, Y = 20 + 87 * 2, LEFT = 10 + 50 * 2, RIGHT = 10 + (530 + 380) * 2 - FULL_W;
test('what the Carisma of a fighter fills is under his FEDE, fills from the outside in, and is bright while it is on', () => {
  const at = (lit) => more(bars(() => ({ full: 300, now: 75, lit })), bars(() => null)).map((b) => b.split(' ').slice(1)); // without the colour
  assert.deepEqual(at(false), [['1.0', LEFT, Y, FULL_W, 10], ['0.6', LEFT, Y, 100, 10], ['1.0', RIGHT, Y, FULL_W, 10], ['0.6', RIGHT + 300, Y, 100, 10]].map((l) => l.map(String))); assert.ok(at(true)[1][0] > 0.6);
});
