import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createImpact } from '../../src/render/impact.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, place } from '../helpers/sim.js';

// Plays `inputs` (what fighter 0 presses, or [his, the other's]) and gives what is seen at every tick: how far from his place each one is drawn, the colour over each.
function play(im, s, inputs, other = 0) {
  return inputs.map((bits) => {
    step(s, Array.isArray(bits) ? bits : [bits, other]);
    for (const e of s.events) im.note(e, s);
    const shown = im.struck(s, s.fighters);
    return { off: shown.map((f, i) => f.x - s.fighters[i].x), flash: shown.map((f) => im.flash(f)), events: s.events.map((e) => e.type) };
  });
}
const press = (bit, n = 40) => [bit, ...Array(n).fill(0)];
const near = (opts) => place(newFight(opts), 400, 480);
const from = (seen, what = 'hit') => seen.slice(seen.findIndex((x) => x.events.includes(what))); // from the tick of the blow on
const fx = (id) => getChar(id).skin.fx, H = getChar('babbo').moves.H.hitstop;
const full = () => { const s = near(); s.fighters[0].meter = 1000; return s; };
const dying = () => { const s = near({ chars: ['babbo', 'giuseppe'] }); s.fighters[1].hp = 5; return s; };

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
