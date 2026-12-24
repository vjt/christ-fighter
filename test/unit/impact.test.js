import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createImpact } from '../../src/render/impact.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, place } from '../helpers/sim.js';

// Plays `inputs` (what fighter 0 presses, or [his, the other's]) and gives what is seen at every tick: the shake of the stage, how far from his place each one is drawn, the colour over each.
function play(im, s, inputs, other = 0) {
  return inputs.map((bits) => {
    step(s, Array.isArray(bits) ? bits : [bits, other]);
    for (const e of s.events) im.note(e, s);
    const { dx, dy } = im.shake(s), shown = im.struck(s, s.fighters);
    const lights = im.blows(s).filter((b) => b.born === s.tick && b.much > 0).map(({ much, way, at }) => [much, way, at]); // what the lights of the place are told of this tick
    return { dx, dy, off: shown.map((f, i) => f.x - s.fighters[i].x), flash: shown.map((f) => im.flash(f)), events: s.events.map((e) => e.type), lights, x: s.fighters.map((f) => f.x) };
  });
}
const press = (bit, n = 40) => [bit, ...Array(n).fill(0)];
const near = (opts) => place(newFight(opts), 400, 480);
const from = (seen, what = 'hit') => seen.slice(seen.findIndex((x) => x.events.includes(what))); // from the tick of the blow on
const fx = (id) => getChar(id).skin.fx, H = getChar('babbo').moves.H.hitstop;
const full = () => { const s = near(); s.fighters[0].meter = 1000; return s; };
const dying = () => { const s = near({ chars: ['babbo', 'giuseppe'] }); s.fighters[1].hp = 5; return s; };
const top = (seen, k = 'dx') => Math.max(...seen.map((x) => Math.abs(x[k])));

test('who is hit trembles along the blow as long as the game stands still for it, less at each tick; who hits does not', () => {
  const seen = from(play(createImpact(), near(), press(IN.HEAVY))), off = seen.slice(0, H).map((x) => x.off[1]);
  assert.equal(off[0], 3);
  off.forEach((d, i) => { assert.equal(Math.sign(d), i % 2 ? -1 : 1, `tick ${i}`); assert.ok(!i || Math.abs(d) < Math.abs(off[i - 1]), `tick ${i}`); });
  assert.ok(seen.slice(H).every((x) => x.off[1] === 0)); assert.ok(seen.every((x) => x.off[0] === 0));
  assert.equal(from(play(createImpact(), near(), press(IN.LIGHT)))[0].off[1], 1);
  assert.equal(from(play(createImpact(), full(), press(IN.SUPER, 80)))[0].off[1], 5);
  assert.equal(from(play(createImpact(), dying(), press(IN.HEAVY)))[0].off[1], 5, 'the blow that ends the round');
  assert.equal(from(play(createImpact(), near(), press(IN.HEAVY).map((b) => [0, b])))[0].off[0], -3, 'from the other side');
});
test('who is hit has the colour of who gave the blow for its first three ticks, by the clock of the match and not by his own, which stands still', () => {
  for (const bit of [IN.HEAVY, IN.LIGHT]) {
    const seen = from(play(createImpact(), near(), press(bit)));
    assert.deepEqual(seen.slice(0, 4).map((x) => x.flash[1]), [fx('babbo'), fx('babbo'), fx('babbo'), null]); assert.ok(seen.every((x) => x.flash[0] === null));
  }
});
test('behind his guard nobody has a colour; under a strong blow he trembles a little, under a quick one he does not', () => {
  const seen = from(play(createImpact(), near(), press(IN.HEAVY), IN.RIGHT)), jab = from(play(createImpact(), near(), press(IN.LIGHT), IN.RIGHT));
  assert.ok(seen.every((x) => x.flash[1] === null)); assert.equal(Math.abs(seen[0].off[1]), 1);
  assert.ok(jab.length > 1 && jab.every((x) => x.off[1] === 0 && x.flash[1] === null));
});
test('who takes a hit without flinching has his own colour as long as the game stands still for it, and does not tremble', () => {
  const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 400, 480);
  const seen = from(play(createImpact(), s, [[IN.HEAVY, 0], [0, 0], [0, IN.LIGHT], ...Array(30).fill([0, 0])]));
  const glow = seen.filter((x) => x.flash[0] !== null);
  assert.equal(glow.length, getChar('babbo').moves.L1.hitstop); assert.ok(glow.every((x) => x.flash[0] === fx('giuseppe')));
  assert.ok(seen.every((x) => x.off[0] === 0));
});
test('who is taken and thrown neither has a colour nor trembles', () => {
  const seen = play(createImpact(), place(newFight(), 400, 470), press(IN.LIGHT | IN.LOW_LIGHT, 80));
  assert.ok(seen.some((x) => x.events.includes('held')) && seen.some((x) => x.events.includes('hit'))); assert.ok(seen.every((x) => x.off[1] === 0 && x.flash[1] === null));
});
test('less motion: nobody trembles; the colour of the hit stays', () => {
  const seen = from(play(createImpact({ calm: () => true }), near(), press(IN.HEAVY)));
  assert.ok(seen.every((x) => x.off[1] === 0)); assert.deepEqual(seen.slice(0, 4).map((x) => x.flash[1]), [fx('babbo'), fx('babbo'), fx('babbo'), null]);
});
test('a blow leaves nothing behind, a new match starts clean, and no body is made in a frame', () => {
  const im = createImpact(), s = near(), seen = from(play(im, s, press(IN.HEAVY, 100)));
  assert.equal(im.struck(s, s.fighters), s.fighters); assert.ok(seen.slice(-40).every((x) => x.off[1] === 0 && x.flash[1] === null));
  const t = near(); play(im, t, press(IN.HEAVY, 9));
  const shown = im.struck(t, t.fighters); assert.notEqual(shown[1], t.fighters[1]); assert.equal(shown[0], t.fighters[0]);
  assert.equal(im.struck(t, t.fighters), shown); assert.equal(im.struck(t, t.fighters)[1], shown[1]);
  assert.deepEqual(Object.keys(shown[1]), Object.keys(t.fighters[1])); assert.equal(t.fighters[1].x, Math.round(t.fighters[1].x), 'the match is not touched');
  const n = near(); assert.equal(im.struck(n, n.fighters), n.fighters); assert.equal(im.flash(n.fighters[1]), null);
});

test('the stage is pushed the way the blow went, more for a harder one; a quick blow leaves it still', () => {
  const jab = play(createImpact(), near(), press(IN.LIGHT)), heavy = play(createImpact(), near(), press(IN.HEAVY));
  const sup = play(createImpact(), full(), press(IN.SUPER, 80)), last = play(createImpact(), dying(), press(IN.HEAVY));
  assert.equal(top(jab), 0); assert.ok(from(jab).length > 1);
  assert.deepEqual([heavy, sup, last].map((seen) => from(seen)[0].dx), [6, 12, 14], 'to the right, at once; the blow that ends the round is the hardest');
  assert.deepEqual([top(heavy), top(heavy, 'dy'), top(sup)], [6, 0, 12]);
  assert.ok(from(heavy)[1].dx < 0, 'and it swings back');
  assert.equal(from(play(createImpact(), near(), press(IN.HEAVY).map((b) => [0, b])))[0].dx, -6, 'from the other side');
});
test('the lights of the place are told of the blows that push the stage along the floor: how hard of the hardest, which way, and where; one blow is told once', () => {
  const told = (seen) => from(seen)[0];
  const heavy = told(play(createImpact(), near(), press(IN.HEAVY))), sup = told(play(createImpact(), full(), press(IN.SUPER, 80))), last = told(play(createImpact(), dying(), press(IN.HEAVY)));
  assert.deepEqual(heavy.lights, [[6 / 14, 1, heavy.x[1]]]); assert.deepEqual(sup.lights, [[12 / 14, 1, sup.x[1]]]);
  assert.deepEqual(last.lights, [[1, 1, last.x[1]]], 'the blow that ends the round is the hardest, and it is one blow, not two');
  assert.deepEqual(told(play(createImpact(), near(), press(IN.HEAVY).map((b) => [0, b]))).lights.map(([, way]) => way), [-1], 'from the other side');
  assert.ok(play(createImpact(), near(), press(IN.LIGHT)).every((x) => x.lights.length === 0), 'a quick blow tells them nothing');
  assert.ok(play(createImpact(), near(), press(IN.HEAVY), IN.RIGHT).every((x) => x.lights.length === 0), 'nor one behind a guard');
  const thrown = play(createImpact(), place(newFight(), 400, 470), press(IN.LIGHT | IN.LOW_LIGHT, 80));
  assert.ok(from(thrown, 'land')[0].dy > 0 && thrown.every((x) => x.lights.length === 0), 'a body that comes down pushes the stage, and tells the lights nothing');
  // what is told is the same few, written over; a new match starts clean
  const im = createImpact(), s = near(); play(im, s, press(IN.HEAVY, 9)); const ring = im.blows(s); assert.ok(ring.some((b) => b.much > 0 && b.born > 0));
  assert.equal(im.blows(near()), ring); assert.ok(ring.every((b) => b.born < -1e8), 'no blow yet');
});
test('whoever steps on the nail shakes the stage too', () => {
  const im = createImpact(), s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 400, 600);
  assert.equal(top(play(im, s, press(IN.SPECIAL | IN.LEFT, 40))), 0); // it is on the floor
  s.fighters[1].x = s.hazards[0].x + 20;
  assert.equal(top(play(im, s, [0, 0, 0, 0])), 7);
});
test('a body that comes down on the floor shakes the stage up and down, by its weight; who lands on his feet does not', () => {
  const thrown = play(createImpact(), place(newFight(), 400, 470), press(IN.LIGHT | IN.LOW_LIGHT, 80)), fall = from(thrown, 'land');
  assert.equal(top(thrown), 0, 'the throw itself: nothing, he is in the hands of the other'); assert.deepEqual([fall[0].dx, fall[0].dy], [0, 6]); assert.ok(fall[1].dy < 0);
  assert.equal(from(play(createImpact(), dying(), press(IN.HEAVY)), 'land')[0].dy, 6 * getChar('giuseppe').skin.bulk);
  const jump = play(createImpact(), place(newFight(), 300, 800), press(IN.UP, 60));
  assert.ok(jump.some((x) => x.events.includes('land'))); assert.equal(top(jump, 'dy'), 0);
});
test('the stage is still behind a guard and for who asked for less motion; a shake leaves nothing behind, a new match starts clean, and nothing is made in a frame', () => {
  assert.equal(top(play(createImpact(), near(), press(IN.HEAVY), IN.RIGHT)), 0);
  const calm = play(createImpact({ calm: () => true }), dying(), press(IN.HEAVY)); assert.deepEqual([top(calm), top(calm, 'dy')], [0, 0]);
  const im = createImpact(), s = near(); play(im, s, press(IN.HEAVY, 100)); assert.deepEqual(im.shake(s), { dx: 0, dy: 0 });
  const t = near(); play(im, t, press(IN.HEAVY, 9)); assert.notEqual(im.shake(t).dx, 0); assert.equal(im.shake(t), im.shake(t));
  assert.deepEqual(im.shake(near()), { dx: 0, dy: 0 });
});
test('what a scene makes come down pushes the stage up and down when it lands, and not before; the lights hear nothing of it; less motion: not at all', () => {
  for (const calm of [false, true]) {
    const im = createImpact({ calm: () => calm }), s = near(), seen = []; im.stomp(s, 12, 18, 5);
    for (let i = 0; i < 30; i++) { const { dx, dy } = im.shake(s); seen.push(dy); assert.ok(!dx); assert.ok(im.blows(s).every((b) => b.much === 0)); step(s, [0, 0]); }
    assert.deepEqual([seen[4], seen[5], seen[23]], [0, calm ? 0 : 12, 0]); assert.equal(seen.some((dy) => dy < 0), !calm);
  }
});
