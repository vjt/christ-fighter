import test from 'node:test';
import assert from 'node:assert/strict';
import { castOf } from '../../src/render/figures/cast.js';
import { createPainted } from '../../src/render/figures/painted.js';
import { footprint } from '../../src/render/figures/shadows.js';
import { createMotion } from '../../src/render/motion.js';
import { computeView } from '../../src/render/view.js';
import { getChar } from '../../src/data/roster.js';
import { STAGE } from '../../src/sim/constants.js';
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
test('what is to be seen of each: the colour of a hit, a halo, a tool, and nothing of who is hidden', () => {
  const s = place(newFight({ chars: ['gesu', 'giuseppe'] }), 300, 420), [g, j] = s.fighters, seen = () => { const [a, b] = shown(s); return { a, b }; }, fx = (id) => getChar(id).skin.fx;
  assert.deepEqual([seen().a.flash, seen().b.flash], [null, fx('giuseppe')], 'as who is asked says'); assert.equal(castOf(s, [j], [seen().b.pose])[0].flash, null, 'and none, with nobody to ask');
  g.carisma = { used: false }; assert.equal(seen().a.halo, true, 'the Resurrezione is still to be spent'); g.carisma.used = true; assert.equal(seen().a.halo, false);
  assert.equal(castOf(s, [{ ...j, charId: 'madonna' }], [shown(s)[1].pose])[0].halo, true, 'she always has it');
  const tools = Object.fromEntries(Object.keys(getChar('giuseppe').moves).map((id) => { Object.assign(j, { action: 'attack', moveId: id, actionTick: 5 }); return [id, seen().b.tool]; }));
  assert.deepEqual([tools.H, tools.pialla.prop, tools.sega.prop, tools.L1], [{ prop: 'plank', pose: 'crack' }, 'plane', 'saw', null]);
  Object.assign(j, { moveId: 'H', actionTick: 14, moveConnect: 'block' }); assert.equal(seen().b.tool.prop, 'plank', 'on a guard it holds'); j.moveConnect = 'hit'; assert.equal(seen().b.tool.prop, 'stub', 'it broke on him');
  Object.assign(j, { action: 'idle', moveConnect: null }); assert.equal(seen().b.tool, null); j.holds = 'hammer'; assert.deepEqual(seen().b.tool, { prop: 'hammer', pose: 'idle' });
  assert.equal(seen().b.gone, false); assert.equal(castOf(s, [{ ...j, hidden: true }], [seen().b.pose])[0].gone, true, 'a scene has him');
  const { ctx, calls } = paper(), painted = createPainted(), both = shown(s, [g, { ...j, hidden: true }]); painted.floor(ctx, view, both, LAMPS); painted.draw(ctx, view, both, LAMPS, s); assert.ok(calls.length > 20); assert.equal(calls.filter(([k]) => k === 'transform').length, 1, 'one shadow, his own');
});
test('a blow with a turn of the whole body is known: in 3D he turns round in it by degrees', () => {
  const spins = (id, moveId) => { const s = place(newFight({ chars: [id, 'gesu'] }), 300, 420); if (moveId) Object.assign(s.fighters[0], { action: 'attack', moveId, actionTick: 3 }); return shown(s)[0].spins; };
  assert.deepEqual([spins('giuseppe', 'K2'), spins('giuseppe', 'H'), spins('giuseppe'), spins('asinello', 'doppio')], [true, false, false, false]);
});
test('who sweeps a leg from under the other one steps to his side, toward us: by degrees, all of it while the blow is out, and back', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), [f] = s.fighters, { K2, L3 } = getChar('babbo').moves, at = (moveId, actionTick) => { Object.assign(f, { action: 'attack', moveId, actionTick }); return shown(s)[0].beside; };
  const all = Array.from({ length: K2.startup + K2.active + K2.recovery + 1 }, (_, t) => at('K2', t)), out = all.slice(K2.startup, K2.startup + K2.active + 1); assert.ok(out.every((v) => v === K2.beside) && K2.beside > 20, `${out}`);
  assert.deepEqual([all[0], all.at(-1)], [0, 0]); assert.ok(all.every((v, i) => !i || Math.abs(v - all[i - 1]) < K2.beside / 5)); assert.equal(at('L3', L3.startup), 0); Object.assign(f, { action: 'idle' }); assert.equal(shown(s)[0].beside, 0);
});
test('who has somebody between his legs is painted in two parts: the far leg, the other one, and then all the rest of him', () => {
  const s = place(newFight({ chars: ['giuseppe', 'gesu'] }), 300, 400), [j, g] = s.fighters; Object.assign(j, { action: 'attack', moveId: 'throw', actionTick: 5 });
  const lines = (astride) => { const { ctx, calls } = paper(); createPainted().draw(ctx, view, shown(s, [{ ...j, astride }, { ...g, action: 'hitstun', held: true }]), LAMPS, s); return calls.filter(([k]) => k === 'stroke').length; }; // of two mannequins
  assert.equal(lines(true), lines(false), 'nothing twice and nothing left out');
});
test('who is under the floor stands as he would on it, and is cut there, with his shadow; who is about to be buried is made ready for it', () => {
  const s = place(newFight({ chars: ['bue', 'gesu'] }), 300, 420), [, g] = s.fighters, on = shown(s)[1]; const low = { ...g, y: -150 }, under = shown(s, [low])[0];
  assert.deepEqual(under.bones, on.bones); assert.deepEqual(under.pose, on.pose); assert.deepEqual([on.cut, under.cut], [false, true]);
  const clips = (one) => { const { ctx, calls } = paper(), painted = createPainted(); painted.floor(ctx, view, [one], LAMPS); painted.draw(ctx, view, [one], LAMPS, s); return calls.flatMap(([k], i) => (k === 'clip' ? [calls.slice(0, i).findLast(([x]) => x === 'rect')] : [])); };
  const cuts = clips(under); assert.deepEqual(cuts[0], ['rect', -1e4, 0, 2e4, 1e4], 'the shadow, in its own units'); assert.equal(cuts.at(-1)[4], view.offY + STAGE.FLOOR_Y * view.scale); assert.equal(cuts.length, 2); assert.deepEqual(clips(on), []);
  for (const [fatality, cut] of [['seminatore', [false, true]], ['conversione', [false, false]]]) { s.finish = { winner: 0, fatality, beat: 0, results: [] }; assert.deepEqual(shown(s).map((x) => x.cut), cut, fatality); }
});
test('who is turned over by a scene goes round the middle of his body, his shadow and the spot under him too: more than zero, his head goes to where he faces', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), quarter = Math.PI / 2;
  for (const f of s.fighters) {
    const over = shown(s, [{ ...f, turn: quarter }]), { ctx, calls } = paper(), painted = createPainted(), half = getChar(f.charId).stats.h / 2; painted.floor(ctx, view, over, LAMPS); painted.draw(ctx, view, over, LAMPS, s);
    assert.deepEqual(calls.filter(([k]) => k === 'rotate').map(([, a]) => a), [-quarter * f.facing, quarter * f.facing], 'in the world y goes up, on the screen down');
    const [shade, , mid] = calls.filter(([k]) => k === 'translate').map(([, ...at]) => at); assert.deepEqual(shade, [f.x, half]); assert.deepEqual(mid, [view.offX + f.x * view.scale, view.offY + (STAGE.FLOOR_Y - half) * view.scale]);
    assert.deepEqual(over[0].bones, shown(s, [f])[0].bones, 'the pose is the same');
    const lying = footprint(over[0]), standing = footprint(shown(s, [f])[0]), head = Math.max(...over[0].bones.map((b) => b.y2)); assert.ok(lying.r - lying.l > 1.5 * (standing.r - standing.l)); assert.ok(Math.abs((f.facing > 0 ? lying.r - f.x : f.x - lying.l) - (head - half)) < 1, 'the head is that way');
  }
});
test('who is made smaller by a scene is it over his feet, in every bone; he is turned over about the middle of what is left of him, and his shadow goes with him', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), [f] = s.fighters, third = 1 / 3, [whole] = shown(s), [small] = shown(s, [{ ...f, scale: third }]);
  assert.equal(small.size, whole.size * third); small.bones.forEach((b, i) => { for (const k of ['x1', 'y1', 'x2', 'y2']) assert.ok(Math.abs(b[k] - whole.bones[i][k] * third) < 1e-9, `${b.id}.${k}`); });
  const wide = (one) => { const { l, r } = footprint(one); return r - l; }; assert.ok(Math.abs(wide(small) - wide(whole) * third) < 1e-9);
  const { ctx, calls } = paper(), painted = createPainted(), over = shown(s, [{ ...f, scale: third, y: 50, turn: 1 }]), half = 50 + (getChar('babbo').stats.h / 2) * third; painted.floor(ctx, view, over, LAMPS); painted.draw(ctx, view, over, LAMPS, s);
  const [shade, , mid] = calls.filter(([k]) => k === 'translate').map(([, ...at]) => at); assert.ok(Math.abs(shade[1] - half) < 1e-9); assert.ok(Math.abs(mid[1] - (view.offY + (STAGE.FLOOR_Y - half) * view.scale)) < 1e-9);
});
test('who is pressed flat by a scene is so many times as wide and as tall, over his feet, and so is his shadow; turned over, he goes round the middle of what is left', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), pressed = [1.2, 0.5];
  for (const f of s.fighters) {
    const one = shown(s, [{ ...f, pressed }]), draws = (cast) => { const { ctx, calls } = paper(), painted = createPainted(); painted.floor(ctx, view, cast, LAMPS); painted.draw(ctx, view, cast, LAMPS, s); return calls; }, calls = draws(one), at = calls.flatMap(([k, ...a], i) => (k === 'scale' && a[0] === 1.2 && a[1] === 0.5 ? [calls[i - 1]] : []));
    assert.deepEqual(at, [['translate', f.x, f.y], ['translate', view.offX + f.x * view.scale, view.offY + STAGE.FLOOR_Y * view.scale]]); assert.ok(!draws(shown(s, [f])).some(([k, a, b]) => k === 'scale' && a === 1.2 && b === 0.5));
    const flat = footprint(one[0]), standing = footprint(shown(s, [f])[0]); assert.ok(Math.abs((flat.r - f.x) - 1.2 * (standing.r - f.x)) < 1e-9 && Math.abs((flat.l - f.x) - 1.2 * (standing.l - f.x)) < 1e-9); assert.deepEqual(one[0].bones, shown(s, [f])[0].bones);
    const mid = draws(shown(s, [{ ...f, pressed, turn: 1 }])).find(([k]) => k === 'translate'); assert.deepEqual(mid, ['translate', f.x, getChar(f.charId).stats.h / 4]);
  }
});
test('the painted bodies know one lantern, the nearer: their shadows fall away from it, both the same way', () => {
  const painted = createPainted(), leans = (x0, x1) => { const { ctx, calls } = paper(); painted.floor(ctx, view, shown(place(newFight(), x0, x1)), LAMPS); return calls.filter(([k]) => k === 'transform').map(([, , , c]) => Math.sign(c)); };
  assert.deepEqual(leans(500, 700), [1, 1]); assert.deepEqual(leans(900, 1100), [-1, -1]); assert.deepEqual(leans(200, 300), [-1, -1]);
});
test('who strikes is drawn after the other; one alone is drawn too', () => {
  const painted = createPainted(), s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), first = () => { const { ctx, calls } = paper(); painted.draw(ctx, view, shown(s), LAMPS, s); return calls.find(([k]) => k === 'moveTo')[1]; };
  const middle = view.offX + 360 * view.scale; assert.ok(first() < middle);
  Object.assign(s.fighters[0], { action: 'attack', moveId: 'L3', actionTick: 8 }); assert.ok(first() > middle);
  for (const i of [0, 1]) { for (const f of s.fighters) f.front = f.idx === i; assert.equal(first() < middle, i === 1, 'or whom a scene says'); }
  const { ctx, calls } = paper(); painted.draw(ctx, view, shown(s, [s.fighters[0]]), LAMPS, s); assert.ok(calls.length > 20);
});
