import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { newFight, run, tap, place } from '../helpers/sim.js';

// Babbo is one KO from the match; lands it and runs to the first tick of 'finish'.
function atFinish(opts = {}) {
  const s = place(newFight(opts), 400, 500);
  s.wins = [1, 0];
  s.fighters[1].hp = 20; s.fighters[1].carisma.used = true;
  tap(s, IN.LIGHT); run(s, 4);
  assert.equal(s.phase, 'ko');
  while (s.phase === 'ko') run(s, 1);
  assert.equal(s.phase, 'finish'); assert.equal(s.phaseTicks, 0);
  return s;
}
// presses so that the step sees phaseTicks === p
function pressAt(s, p, bit = IN.LIGHT) {
  while (s.phaseTicks < p - 1) run(s, 1);
  tap(s, bit);
}

test('three good taps: the fatality, then the match ends with it', () => {
  const s = atFinish();
  for (const p of [90, 180, 270]) pressAt(s, p);
  assert.equal(s.phase, 'fatality'); assert.equal(s.fighters[1].action, 'finished');
  run(s, 149); assert.equal(s.phase, 'fatality');
  run(s, 1);
  assert.equal(s.phase, 'matchEnd'); assert.equal(s.result.fatality, 'pacco_regalo'); assert.equal(s.result.winner, 0);
});
test('the edges of the windows', () => {
  const s = atFinish();
  for (const p of [50, 220, 230]) pressAt(s, p);
  assert.equal(s.phase, 'fatality');
  const t = atFinish(); pressAt(t, 49);
  assert.deepEqual([t.phase, t.finish.beat], ['finish', 0]);
  pressAt(t, 50); assert.equal(t.finish.beat, 1);
});
test('every attack button counts, the loser cannot press', () => {
  const s = atFinish();
  pressAt(s, 90, IN.LOW_HEAVY); pressAt(s, 180, IN.HEAVY); pressAt(s, 270, IN.SUPER);
  assert.equal(s.phase, 'fatality');
  const t = atFinish();
  while (t.phaseTicks < 89) run(t, 1);
  tap(t, 0, IN.LIGHT); // fighter 1 is the loser
  assert.equal(t.finish.beat, 0);
});
test('no press: it fails at 131, then the match ends without a fatality', () => {
  const s = atFinish();
  while (s.phaseTicks < 130) run(s, 1);
  assert.equal(s.phase, 'finish');
  run(s, 1); assert.equal(s.phase, 'finishFail'); assert.equal(s.fighters[1].action, 'ko');
  run(s, 60);
  assert.equal(s.phase, 'matchEnd'); assert.equal(s.result.fatality, null); assert.equal(s.result.forgiven, false);
});
test('presses outside the windows do nothing: whoever taps like mad finishes him', () => {
  const s = atFinish();
  for (const p of [1, 5, 30, 49, 90, 91, 131, 139, 180, 229, 270]) pressAt(s, p);
  assert.equal(s.phase, 'fatality'); assert.deepEqual(s.finish.results, [true, true, true]);
  const mad = atFinish();
  while (mad.phase === 'finish') tap(mad, mad.phaseTicks % 7 ? 0 : IN.LIGHT);
  assert.equal(mad.phase, 'fatality');
});
test('a beat missed after two good ones fails', () => {
  const s = atFinish();
  pressAt(s, 90); pressAt(s, 180); run(s, 131);
  assert.equal(s.phase, 'finishFail'); assert.deepEqual(s.finish.results, [true, true, false]);
});
test('Gesu has a finisher like the others, and forgives who he does not finish', () => {
  const done = atFinish({ chars: ['gesu', 'babbo'] }); for (const p of [90, 180, 270]) pressAt(done, p); assert.deepEqual([done.phase, done.fighters[1].action], ['fatality', 'finished']); run(done, 150); assert.deepEqual(done.result, { winner: 0, fatality: 'ultima_cena', forgiven: false });
  const missed = atFinish({ chars: ['gesu', 'babbo'] }); pressAt(missed, 90); run(missed, 131); assert.equal(missed.phase, 'finishFail'); run(missed, 60); assert.deepEqual(missed.result, { winner: 0, fatality: null, forgiven: true });
});
test('a match won on time-up has no finisher', () => {
  const s = newFight();
  s.wins = [1, 0]; s.timer = 1; s.fighters[1].hp = 100;
  run(s, 2); assert.equal(s.phase, 'timeup');
  run(s, 90);
  assert.equal(s.phase, 'matchEnd'); assert.equal(s.result.fatality, null); assert.equal(s.result.forgiven, false);
});
test('the computer as winner completes it most of the time', () => {
  let done = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = atFinish({ seed, cpu: ['inquisitore', null] });
    while (s.phase !== 'matchEnd') step(s, [cpuInput(s, 0), 0]);
    if (s.result && s.result.fatality) done += 1;
  }
  assert.ok(done >= 15, `done ${done}`);
});
