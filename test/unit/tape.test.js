import test from 'node:test';
import assert from 'node:assert/strict';
import { createTape } from '../../src/app/tape.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { ladderOf } from '../../src/data/roster.js';
import { judge } from '../../src/sim/judge.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { createPlayer } from '../helpers/player.js';

// The page plays, somebody else counts: what the tape has kept is worth, to who plays it again, the points that were shown.
const LEVEL = 'chierichetto';
// One match on the tape, up to its end or for `most` ticks. `as`: how well he plays; null: he stands there.
function match(tape, { chars, seed, as = 'inquisitore', cpu = [null, LEVEL], most = Infinity }) {
  const state = createMatch({ chars, cpu, seed }), plays = as ? createPlayer(as, seed) : () => 0;
  for (let i = 0; i < most && state.phase !== 'matchEnd'; i++) { const word = plays(state); step(state, [word, cpu[1] ? cpuInput(state, 1) : 0]); tape.hear(word, state); }
  return state;
}
const ladder = (saint) => { const game = { ladder: { rungs: ladderOf(saint), at: 0 } }, tape = createTape(game), next = (more) => match(tape, { chars: [saint, game.ladder.rungs[game.ladder.at]], ...more }); return { game, tape, next }; };

test('a climb is kept match after match, and its points with it, until the top; what is kept is worth what was shown', () => {
  const { game, tape, next } = ladder('bue'), { rungs } = game.ladder; let shown = 0;
  for (let seed = 1; game.ladder.at < rungs.length; seed++) {
    assert.equal(tape.done, null, `rung ${game.ladder.at + 1}`); const state = next({ seed }); assert.equal(state.result.winner, 0); assert.ok(tape.points(state) > shown); shown = tape.points(state); game.ladder.at += 1;
    for (let i = 0; i < 5; i++) { step(state, [16, 0]); tape.hear(16, state); } assert.equal(tape.points(state), shown, 'after its end nothing is kept');
  }
  const { done } = tape; assert.equal(done.points, shown); assert.deepEqual([done.mode, done.saint, done.level, done.from, done.matches.length], ['ladder', 'bue', LEVEL, 0, rungs.length]); assert.equal(judge(done), shown);
});
test('who loses is done; who tries that rung again begins there with nothing; a match that he goes away from is not in it', () => {
  const { game, tape, next } = ladder('gesu'); assert.equal(next({ seed: 1 }).result.winner, 0); game.ladder.at = 1;
  const left = next({ seed: 2, most: 300 }), before = tape.points(left); assert.equal(tape.done, null); assert.ok(before > 0);
  const lost = next({ seed: 3, as: null }); assert.equal(lost.result.winner, 1); const { done } = tape; assert.equal(done.from, 0); assert.equal(done.matches.length, 2); assert.deepEqual(done.matches.map(([seed]) => seed), [1, 3]); assert.equal(judge(done), done.points); assert.equal(done.points, before, 'he has touched nobody in the second');
  const again = next({ seed: 4, most: 1 }); assert.equal(tape.done, null); assert.equal(tape.points(again), 0); assert.equal(tape.points(lost), null, 'that match is not the one that is played');
  for (let seed = 5; game.ladder.at < game.ladder.rungs.length; seed++) { assert.equal(next({ seed }).result.winner, 0); game.ladder.at += 1; } assert.deepEqual([tape.done.from, tape.done.matches.length], [1, game.ladder.rungs.length - 1]); assert.equal(judge(tape.done), tape.done.points);
});
test('a duel counts if it is won, and is over with its match', () => {
  const tape = createTape({ ladder: null }), chars = ['babbo', 'asinello'], won = match(tape, { chars, seed: 1 }); assert.equal(won.result.winner, 0);
  const { done } = tape; assert.deepEqual([done.mode, done.saint, done.rival, done.level, done.matches.length], ['duel', 'babbo', 'asinello', LEVEL, 1]); assert.equal(judge(done), done.points); assert.equal(done.points, tape.points(won));
  const lost = match(tape, { chars, seed: 2, as: null }); assert.equal(lost.result.winner, 1); assert.equal(tape.done, null);
  assert.ok(match(tape, { chars, seed: 3 }).result.winner === 0 && tape.done !== done);
});
test('nothing is kept, nor shown, where nobody plays against the computer', () => {
  for (const cpu of [[null, null], ['parroco', null], ['parroco', 'parroco']]) { const tape = createTape({ ladder: null }), state = match(tape, { chars: ['babbo', 'gesu'], seed: 1, cpu, most: 200 }); assert.equal(tape.points(state), null); assert.equal(tape.done, null); }
  const { game, tape, next } = ladder('babbo'); next({ seed: 1 }); game.ladder = null; const state = match(tape, { chars: ['babbo', 'gesu'], seed: 2, cpu: [null, null], most: 5 }); assert.equal(tape.points(state), null); assert.equal(tape.done, null);
});
