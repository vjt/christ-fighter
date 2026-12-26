import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { OWN } from '../../src/render/own/index.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { bonesOf } from '../../src/render/body.js';
import { createHands, WAYS, whereHit } from '../../src/render/grab.js';
import { createMotion } from '../../src/render/motion.js';
import { lowestSupport } from '../../src/render/rig.js';
import { headTop } from '../../src/render/skin-cutout.js';
import { lowestOf, tailOf } from '../../src/render/tail.js';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

// How the throw looks. The simulation keeps the two where they were; the drawing puts one in the hands of the other.
const BOTH = IN.LIGHT | IN.LOW_LIGHT, wide = (id) => getChar(id).stats.w;
// Every tick of a throw as it is drawn. `side`: 1, he who throws is on the left. `free`: the tick of the hold he gets free on.
function film(a, b, { gap = 30, side = 1, free = 0, at = 480 } = {}) {
  const s = place(newFight({ chars: side > 0 ? [a, b] : [b, a] }), at, at + (wide(a) + wide(b)) / 2 + gap), one = side > 0 ? 0 : 1, hands = createHands(), motion = createMotion(), out = [];
  for (let i = 0; i < 70; i++) {
    const o = s.fighters[1 - one], bits = [0, 0]; if (i === 1) bits[one] = BOTH; if (free && o.action === 'held' && o.actionTick === free - 1) bits[1 - one] = BOTH;
    step(s, bits); const was = JSON.stringify(s), seen = hands(s, s.fighters), poses = seen.map((f) => motion.pose(s, f, getChar(f.charId))); assert.equal(JSON.stringify(s), was, 'the drawing only reads');
    out.push({ real: s.fighters.map((f) => ({ ...f })), seen: seen.map((f) => ({ ...f })), bones: poses.map((p, k) => Object.fromEntries(bonesOf(getChar(seen[k].charId), p, getChar(seen[k].charId).stats.h / 200).map((x) => [x.id, x]))), hold: s.fighters[one].action === 'held', one, letGo: s.events.some((e) => e.type === 'letGo') });
  }
  return out;
}
const THROW = [...new Set([...ROSTER_ORDER, ...Object.keys(OWN)])]; // whose throw is drawn
for (const a of THROW) test(`${a} takes and throws each of the others, on either side: he is in the hands, he never jumps from one place to another`, () => {
  const { move, rig } = { move: getChar(a).moves.throw, rig: rigOf(getChar(a)) }, way = WAYS[move.by], most = way ? 60 : 25; assert.ok(rig.poses[move.pose] && rig.poses[move.then]); // over a back he goes as fast as a fist
  for (const b of ROSTER_ORDER) for (const side of [1, -1]) for (const free of [0, 1, 4, 10]) {
    const shots = film(a, b, { side, free }), name = `${a} on ${b}, side ${side}, free ${free}`, held = shots.filter((x) => x.hold); let last = null, his = null;
    assert.equal(held.length, free || RULES.HOLD_TICKS, name); assert.equal(shots.some((x) => x.letGo), free > 0, name);
    for (const { seen, bones, one } of shots) {
      const o = seen[1 - one]; for (const x of bones.flatMap(Object.values)) assert.ok([x.x1, x.y1, x.x2, x.y2].every(Number.isFinite), name);
      if (last) assert.ok(Math.hypot(o.x - last.x, o.y - last.y) < most, `${name}: ${Math.hypot(o.x - last.x, o.y - last.y)} in one tick`); last = o;
      const f = seen[one]; if (his) assert.ok(Math.hypot(f.x - his.x, f.y - his.y) < (way?.leaps ? 40 : 10), `${name}: who throws, ${Math.hypot(f.x - his.x, f.y - his.y)} in one tick`); his = f;
    }
    if (free) { const { real, seen } = shots.at(-1); assert.deepEqual(seen.map((f) => [f.x, f.y]), real.map((f) => [f.x, f.y]), name); continue; }
    const { seen, bones, one } = held.at(-1), f = seen[one], o = seen[1 - one], apart = (o.x - f.x) * f.facing, near = (wide(a) + wide(b)) / 2;
    assert.equal(f.action, 'attack');
    if (way?.kneels) { // the hand is on the top of his head, and he on the floor, lower and lower
      const was = shots.map(({ seen, bones, one, letGo }) => ({ o: seen[1 - one], f: seen[one], his: bones[1 - one], hand: Object.values(bones[one]).find((x) => way.by.test(x.id)), letGo })).filter(({ o }) => o.held); let low = Infinity;
      for (const [i, { o, f, his, hand, letGo }] of was.entries()) {
        const top = Math.max(his.head.y1, his.head.y2) + headTop(b) * (getChar(b).stats.h / 200); assert.ok(o.y === 0 && f.y === 0 && !letGo, name); if (i < way.ticks[0]) continue;
        assert.ok(Math.hypot(f.x + f.facing * hand.x2 - o.x - o.facing * his.head.x2, hand.y2 - top) < 1.5, `${name}, ${i}: the hand is at ${f.x + f.facing * hand.x2}, ${hand.y2}, the top of his head at ${o.x + o.facing * his.head.x2}, ${top}`); assert.ok(top <= low + 1e-6, name); low = top;
      }
      const stands = shots[0].bones[1 - one].head; assert.ok(low < Math.max(stands.y1, stands.y2) + headTop(b) * (getChar(b).stats.h / 200) - 20, `${name}: ${low}`); continue;
    }
    if (way) { // the ends of what holds him are at one point of him all the time that he is held, whichever way he is turned, and as they go round (`beside`: how much of it is towards us)
      for (const { seen, bones, letGo } of shots.filter((x) => x.seen[1 - one].held).slice(way.ticks[0])) {
        const [f, o] = [seen[one], seen[1 - one]], ends = Object.values(bones[one]).filter((x) => way.by.test(x.id)), mean = (k) => ends.reduce((sum, x) => sum + x[k], 0) / ends.length, { h } = getChar(b).stats, [up, behind] = way.at.map((v) => v * h), t = o.turn;
        const far = o.x - f.x, x = f.facing * mean('x2') - (way.whirls ? Math.sign(far) * Math.hypot(far, o.beside) : far), y = f.y + mean('y2') - o.y - h / 2; assert.ok(o.held && !letGo && ends.length === (way.spins ? 1 : 2), name);
        const off = Math.hypot(-o.facing * x - (behind * Math.cos(t) - up * Math.sin(t)), y - (up * Math.cos(t) + behind * Math.sin(t))); assert.ok(off < 1, `${name}: ${off.toFixed(1)} from where he is held`);
      }
      continue;
    }
    assert.ok(o.held && apart >= near - 1e-6, `${name}: ${apart}`);
    if (rig.id === 'serpent') { assert.equal(o.y, 0); continue; } // she is on him, and he is on his feet
    const tips = move.by ? [bones[one][move.by].x2] : ['armF_l', 'armB_l'].map((id) => bones[one][id].x2), hand = Math.max(...tips);
    assert.ok(o.y > 5, name); assert.ok(hand > apart - wide(b) / 2 - 12 && hand <= apart + 20, `${name}: hands at ${hand}, he is at ${apart}, ${wide(b)} wide`);
  }
});
test('nobody is taken by the face: who is short is lifted to the hands of who is tall, and at least as far as anybody', () => {
  for (const a of Object.keys(ROSTER)) {
    const { move, rig } = { move: getChar(a).moves.throw, rig: rigOf(getChar(a)) }; if (WAYS[move.by] || rig.id === 'serpent') continue;
    for (const b of Object.keys(ROSTER)) {
      const { seen, bones, one } = film(a, b).filter((x) => x.hold).at(-1), o = seen[1 - one], neck = o.y + (bones[1 - one].head ?? bones[1 - one].torso).y1, ends = (move.by ? [move.by] : ['armF_l', 'armB_l']).map((id) => bones[one][id].y2);
      assert.ok(o.y > 11 && neck > ends.reduce((x, y) => x + y, 0) / ends.length, `${a} on ${b}: ${ends}, his neck is at ${neck}, he is ${o.y} off the floor`);
    }
  }
});
test('who throws stands on the floor in every tick of it, whoever he is; who leaps at a neck is never under it, and comes back to it', () => {
  for (const a of THROW) for (const side of [1, -1]) for (const free of [0, 4]) {
    const c = getChar(a), rig = rigOf(c), k = c.stats.h / 200;
    film(a, 'babbo', { side, free }).forEach(({ seen, bones, one }, i) => {
      const f = seen[one], segs = Object.values(bones[one]), tail = tailOf(rig);
      const low = tail.length ? lowestOf(tail, [bones[one].tail1.y1, ...tail.map((b) => bones[one][b.id].y2)].map((y) => y / k)) : lowestSupport(rig, segs.map((s) => ({ ...s, x1: s.x1 / k, y1: s.y1 / k, x2: s.x2 / k, y2: s.y2 / k })));
      if (WAYS[c.moves.throw.by]?.leaps) { assert.ok(low * k + f.y > -1, `${a}, side ${side}, free ${free}, frame ${i}: ${low * k + f.y}`); if (i > 66) assert.ok(f.y === 0 && low < 0.5); return; }
      assert.equal(f.y, 0); assert.ok(Math.abs(low) < 0.5, `${a}, side ${side}, free ${free}, frame ${i}, ${f.action} ${f.actionTick}: ${low}`);
    });
  }
});
test('the star of a throw is on him where he is drawn, whoever throws; of any other blow it is where the match has it', () => {
  const at = (a, b, bits, side = 1) => { const s = place(newFight({ chars: side > 0 ? [a, b] : [b, a] }), 480, 480 + (wide(a) + wide(b)) / 2), one = side > 0 ? 0 : 1, all = []; for (let i = 0; i < 30; i++) { const keys = [0, 0]; keys[one] = i ? 0 : bits; step(s, keys); for (const e of s.events) if (e.type === 'hit') all.push([e, whereHit(e, s), createHands()(s, s.fighters)[1 - one]]); } assert.equal(all.length, 1, a); return all[0]; };
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (const side of [1, -1]) {
    const [match, seen, he] = at(a, b, BOTH, side); assert.deepEqual(seen, { ...match, x: he.x, y: he.y + getChar(b).stats.h / 2 }, `${a} throws ${b}, side ${side}`);
  }
  for (const a of ROSTER_ORDER) { const [match, seen] = at(a, 'gesu', IN.HEAVY); assert.equal(seen, match, a); }
});
test('who is shaken before he is thrown is swung back, and then forward, and one sees it', () => {
  for (const a of THROW.filter((id) => WAYS[getChar(id).moves.throw.by]?.shakes)) for (const side of [1, -1]) {
    const { shakes: [often, , far], ticks: [, from] } = WAYS[getChar(a).moves.throw.by], turns = film(a, 'gesu', { side, free: 0 }).map(({ seen, one }) => seen[1 - one]).filter((o) => o.held).slice(0, from).map((o) => o.turn);
    const back = turns.indexOf(Math.min(...turns)), forth = turns.indexOf(Math.max(...turns)); assert.ok(often === 2 && back < forth && turns[forth] - turns[back] > 1.5 * far, `${a}: ${turns.map((x) => x.toFixed(2))}`);
  }
});
test('who throws over the shoulder turns her back to him before she lets go, when the hand is over her head, and has turned round again when she stands', () => {
  for (const a of THROW.filter((id) => WAYS[getChar(id).moves.throw.by]?.spins)) for (const side of [1, -1]) for (const free of [0, 4]) {
    const shots = film(a, 'bue', { side, free }), { by } = WAYS[getChar(a).moves.throw.by], away = shots.map(({ real, seen, one }) => seen[one].facing !== real[one].facing), first = away.indexOf(true), last = away.lastIndexOf(true); if (free) { assert.equal(first, -1); continue; }
    const thrown = shots.findIndex(({ real, one }) => real[1 - one].y > 0); assert.ok(first > 0 && first < thrown && last > thrown && last < shots.length - 1 && away.slice(first, last + 1).every(Boolean), `${first} to ${last}, ${thrown}`);
    for (const i of [first, last + 1]) { const at = Object.values(shots[i].bones[shots[i].one]).find((x) => by.test(x.id)); assert.ok(Math.abs(at.x2) < 25 && at.y2 > 190, `${i}: ${at.x2}, ${at.y2}`); }
  }
});
test('at the walls he is not held behind them', () => {
  for (const [side, at] of [[1, STAGE.WALL_R - 100], [-1, STAGE.WALL_L]]) for (const { seen } of film('gesu', 'babbo', { side, at, gap: 0 })) for (const f of seen) assert.ok(f.x >= STAGE.WALL_L && f.x <= STAGE.WALL_R, `${f.x}`);
});
test('what happens is told, for the sounds: who starts which move, what leaves his hands, who lands, whose armor breaks, who is taken and let go', () => {
  const told = (chars, inputs, n = 90, set = () => {}) => { const s = place(newFight({ chars }), 400, 400 + (wide(chars[0]) + wide(chars[1])) / 2 + 10), all = []; set(s); for (let i = 0; i < n; i++) { step(s, inputs(i, s)); all.push(...s.events); } return all.filter((e) => e.type !== 'hit'); };
  const first = (bits, more = 0) => (i) => [i === 0 ? bits : 0, more];
  assert.deepEqual(told(['babbo', 'gesu'], first(IN.LIGHT), 20), [{ type: 'swing', idx: 0, move: 'L1' }]);
  assert.deepEqual(told(['babbo', 'gesu'], first(BOTH)).map((e) => [e.type, e.idx, e.move ?? e.thrown]), [['swing', 0, 'throw'], ['held', 1, undefined], ['land', 1, true]]);
  assert.deepEqual(told(['babbo', 'gesu'], (i, s) => [i === 0 ? BOTH : 0, s.fighters[1].action === 'held' ? BOTH : 0]).map((e) => e.type), ['swing', 'held', 'letGo']);
  assert.deepEqual(told(['babbo', 'gesu'], first(IN.UP)).map((e) => [e.type, e.idx, e.thrown]), [['land', 0, false]]);
  const cast = getChar('babbo').commands.special.n; assert.ok(getChar('babbo').moves[cast].projectile);
  assert.deepEqual(told(['babbo', 'gesu'], first(IN.SPECIAL), 30).slice(0, 2), [{ type: 'swing', idx: 0, move: cast }, { type: 'launch', idx: 0, move: cast }]);
  const heavy = getChar('giuseppe').moves.martello; assert.equal(heavy.armor, 1);
  const broken = told(['babbo', 'giuseppe'], (i) => [i === 0 ? IN.LIGHT : 0, 0], 12, (s) => Object.assign(s.fighters[1], { action: 'attack', moveId: 'martello', actionTick: 0, armorUsed: 1 })); assert.deepEqual(broken.map((e) => [e.type, e.idx]), [['swing', 0], ['armorBreak', 1]]);
});
