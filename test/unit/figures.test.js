import test from 'node:test';
import assert from 'node:assert/strict';
import { castOf } from '../../src/render/figures/cast.js';
import { createPainted } from '../../src/render/figures/painted.js';
import { createMotion } from '../../src/render/motion.js';
import { computeView } from '../../src/render/view.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, place } from '../helpers/sim.js';

// What draws the bodies (src/render/figures/), on a canvas that writes down what it is asked.
const view = computeView(960, 540), LAMPS = [{ x: 400, y: 196 }, { x: 1200, y: 196 }];
function paper() {
  const calls = [], grad = { addColorStop() {} };
  return { calls, ctx: new Proxy({}, { get: (t, k) => t[k] ?? ((...a) => { calls.push([k, ...a]); return k.startsWith('create') ? grad : undefined; }), set: (t, k, v) => { t[k] = v; return true; } }) };
}
const shown = (s, who = s.fighters) => { const motion = createMotion(); return castOf(who, who.map((f) => motion.pose(s, f, getChar(f.charId))), (i) => i === 1); };

test('the cast says who is drawn, how large, and which way his body is turned', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), [a, b] = shown(s);
  assert.deepEqual([a.f, b.f, a.char.id, b.char.id], [s.fighters[0], s.fighters[1], 'babbo', 'gesu']);
  assert.deepEqual([a.size, b.size], ['babbo', 'gesu'].map((id) => getChar(id).stats.h / 200)); assert.deepEqual([a.armored, b.armored], [false, true]);
  assert.equal(a.body, a.f); const [turned] = castOf([s.fighters[0]], [{ ...a.pose, flip: true }]);
  assert.equal(turned.body.facing, -turned.f.facing); assert.equal(s.fighters[0].facing, 1, 'the match is not touched');
});
test('the painted bodies know one lantern, the nearer: their shadows fall away from it, both the same way', () => {
  const painted = createPainted(), leans = (x0, x1) => { const { ctx, calls } = paper(); painted.floor(ctx, view, shown(place(newFight(), x0, x1)), LAMPS); return calls.filter(([k]) => k === 'transform').map(([, , , c]) => Math.sign(c)); };
  assert.deepEqual(leans(500, 700), [1, 1]); assert.deepEqual(leans(900, 1100), [-1, -1]); assert.deepEqual(leans(200, 300), [-1, -1]);
});
test('who strikes is drawn after the other; one alone is drawn too', () => {
  const painted = createPainted(), s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), first = () => { const { ctx, calls } = paper(); painted.draw(ctx, view, shown(s), LAMPS, s); return calls.find(([k]) => k === 'moveTo')[1]; };
  const middle = view.offX + 360 * view.scale; assert.ok(first() < middle);
  Object.assign(s.fighters[0], { action: 'attack', moveId: 'H', actionTick: 10 }); assert.ok(first() > middle);
  const { ctx, calls } = paper(); painted.draw(ctx, view, shown(s, [s.fighters[0]]), LAMPS, s); assert.ok(calls.length > 20);
});
