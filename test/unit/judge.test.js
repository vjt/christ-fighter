import test from 'node:test';
import assert from 'node:assert/strict';
import { ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { judge, Refused, TICKS } from '../../src/sim/judge.js';
import { createWords, wordsOf } from '../../src/sim/words.js';
import { climb, first, fought } from '../helpers/climb.js';

const refused = (played, why) => assert.throws(() => judge(played), (e) => e instanceof Refused && why.test(e.message), `${why}`);
const won = (one) => one.state.result.winner === 0, some = first((seed) => climb({ saint: 'bue', as: 'parroco', seed }), ({ all, top }) => !top && all.length >= 3), { run } = some;
const with1 = (i, change) => ({ ...run, matches: run.matches.map((m, n) => (n === i ? change(m) : m)) });

test('the words of a match go into a line of text and come out as they were', () => {
  for (const all of [[], [0], [0, 0, 0], [1, 2, 2, 16383, 16383, 0], Array(36 ** 2 + 5).fill(7), some.all[0].words]) { const w = createWords(); for (const one of all) w.add(one); if (all.length) assert.deepEqual(wordsOf(w.text, all.length), all); else assert.equal(w.text, ''); }
  const w = createWords(); for (const one of [0, 0, 0, 16, 2]) w.add(one); assert.equal(w.text, '0*3 g 2'); w.add(2); assert.equal(w.text, '0*3 g 2*2', 'and it goes on');
  for (const bad of ['', ' ', '0 ', '0*0', '-1', '0*', '*3', '0**3', 'cn4', 'zzz', '0*zzzzz', '1.5', 'A', '0\n0', undefined, null, 7.5, {}]) assert.equal(wordsOf(bad, 1000), null, JSON.stringify(bad));
  assert.equal(wordsOf('0*a', 9), null); assert.equal(wordsOf('0*a', 10).length, 10); assert.equal(wordsOf('0*zzzz '.repeat(1000).trim(), TICKS), null, 'and nothing long is made of it');
});
test('a climb and a duel, as the page sends them, are worth what they were worth when they were played', () => {
  assert.equal(judge(run), some.points); assert.equal(judge(JSON.parse(JSON.stringify(run))), some.points);
  const top = first((seed) => climb({ saint: 'gesu', level: 'chierichetto', seed }), (c) => c.top); assert.equal(top.run.matches.length, ladderOf('gesu').length); assert.equal(judge(top.run), top.points);
  const again = first((seed) => climb({ saint: 'gesu', as: 'parroco', seed, from: 3 }), (c) => c.all.length === 1); assert.equal(judge(again.run), again.points); assert.ok(again.points > 0);
  for (const rival of ROSTER_ORDER) { const one = first((seed) => fought({ saint: 'bue', rival, seed }), won); assert.equal(judge(one.duel), one.worth, `against ${rival}`); }
});
test('what does not play out is refused', () => {
  const n = run.matches.length; assert.ok(n >= 3);
  refused({ ...run, matches: run.matches.slice(0, -1) }, /not over/); refused({ ...run, matches: [...run.matches, run.matches[0]] }, /went on after a match|too many/); refused({ ...run, matches: run.matches.slice(1) }, /no end|after its end|not over|not won|no such rung/);
  refused(with1(0, ([seed, words]) => [seed, `${words} 0`]), /after its end/); refused(with1(0, ([seed, words]) => [seed, words.slice(0, words.lastIndexOf(' '))]), /no end/);
  refused(with1(0, ([, words]) => [12345, words]), /no end|after its end|not over|not won|no such rung/); refused({ ...run, saint: 'babbo' }, /no end|after its end|not over|not won|no such rung/); refused({ ...run, level: 'inquisitore' }, /no end|after its end|not over|not won|no such rung/);
  const lost = first((seed) => fought({ saint: 'bue', rival: 'gesu', seed, as: 'chierichetto', level: 'inquisitore' }), (one) => !won(one)); refused(lost.duel, /not won/);
  const one = first((seed) => fought({ saint: 'bue', rival: 'gesu', seed }), won); refused({ ...one.duel, matches: [...one.duel.matches, ...one.duel.matches] }, /too many/); refused({ ...one.duel, rival: 'madonna' }, /no end|after its end|not over|not won|no such rung/);
});
test('whatever comes in instead of a match, it is refused and never breaks', () => {
  const rungs = ladderOf(run.saint).length;
  for (const saint of ['pippo', '__proto__', 'constructor', null, 7, ['bue']]) refused({ ...run, saint }, /no such saint/);
  for (const level of ['facile', '__proto__', 'constructor', 'toString', null, undefined, ['parroco']]) refused({ ...run, level }, /no such level/);
  for (const mode of ['lessons', undefined, null, {}]) refused({ ...run, mode }, /neither/); for (const from of [-1, rungs, 1.5, '0', NaN, null, 1e9]) refused({ ...run, from }, /no such rung/);
  for (const rival of ['pippo', undefined, null, '__proto__']) refused({ ...run, mode: 'duel', rival }, /nobody/);
  for (const matches of [undefined, null, [], {}, 'x', 7, Array(rungs + 1).fill(run.matches[0])]) refused({ ...run, matches }, /too many matches, or none/);
  for (const match of [null, [], [1], ['1', '0'], [1, 0], [1, null], [-1, '0'], [1.5, '0'], [2 ** 31, '0'], [NaN, '0'], [1, ''], [1, ['0']], '10', { 0: 1, 1: '0' }]) refused({ ...run, matches: [match] }, /not a match/);
  refused({ ...run, matches: [[1, '0*zzzz']] }, /not a match/); refused({ ...run, matches: [[1, '0*50']] }, /no end/);
});
