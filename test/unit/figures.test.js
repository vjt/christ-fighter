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
const shown = (s, who = s.fighters) => { const motion = createMotion(); return castOf(s, who, who.map((f) => motion.pose(s, f, getChar(f.charId))), { flash: (f, i) => (i === 1 ? getChar(f.charId).skin.fx : null) }); };

test('the cast says who is drawn, how large, and which way his body is turned', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), [a, b] = shown(s);
  assert.deepEqual([a.f, b.f, a.char.id, b.char.id], [s.fighters[0], s.fighters[1], 'babbo', 'gesu']);
  assert.deepEqual([a.size, b.size], ['babbo', 'gesu'].map((id) => getChar(id).stats.h / 200)); assert.deepEqual([a.flash, b.flash], [null, getChar('gesu').skin.fx]);
  assert.equal(a.body, a.f); const [turned] = castOf(s, [s.fighters[0]], [{ ...a.pose, flip: true }]);
  assert.equal(turned.body.facing, -turned.f.facing); assert.equal(s.fighters[0].facing, 1, 'the match is not touched');
});
test('what is to be seen of each: the colour of a hit, a halo, a tool, a parcel', () => {
  const s = place(newFight({ chars: ['gesu', 'giuseppe'] }), 300, 420), [g, j] = s.fighters, seen = () => { const [a, b] = shown(s); return { a, b }; }, fx = (id) => getChar(id).skin.fx;
  assert.deepEqual([seen().a.flash, seen().b.flash], [null, fx('giuseppe')], 'as who is asked says'); assert.equal(castOf(s, [j], [seen().b.pose])[0].flash, null, 'and none, with nobody to ask');
  g.carisma = { used: false }; assert.equal(seen().a.halo, true, 'the Resurrezione is still to be spent'); g.carisma.used = true; assert.equal(seen().a.halo, false);
  assert.equal(castOf(s, [{ ...j, charId: 'madonna' }], [shown(s)[1].pose])[0].halo, true, 'she always has it');
  const tools = Object.fromEntries(Object.keys(getChar('giuseppe').moves).map((id) => { Object.assign(j, { action: 'attack', moveId: id, actionTick: 5 }); return [id, seen().b.tool]; }));
  assert.deepEqual([tools.H, tools.pialla.prop, tools.sega.prop, tools.L1], [{ prop: 'hammer', pose: 'bash' }, 'plane', 'saw', null]);
  Object.assign(j, { action: 'idle' }); assert.equal(seen().b.tool, null); j.holds = 'hammer'; assert.deepEqual(seen().b.tool, { prop: 'hammer', pose: 'idle' });
  assert.equal(seen().b.box, null); Object.assign(j, { action: 'boxed' }); Object.assign(s, { phase: 'fatality', phaseTicks: 0 }); const { stats } = getChar('giuseppe'), first = seen().b.box; assert.deepEqual([first.w, first.h, first.color], [stats.w, stats.h, getChar('gesu').skin.color]);
  s.phaseTicks = 149; const last = seen().b.box; assert.deepEqual([last.w, last.h], [last.side, last.side]); Object.assign(s, { phase: 'matchEnd', phaseTicks: 0 }); assert.deepEqual(seen().b.box, last, 'and he stays so when the match ends');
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
