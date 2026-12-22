import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';
import { step } from '../../src/sim/step.js';

// Gesu's Resurrezione would cancel these deaths: the round-flow tests use two Babbos.
const mirror = () => newFight({ chars: ['babbo', 'babbo'] });

test('intro lasts 90 steps, then the fight starts', () => {
  const s = createMatch({}); const [f0] = s.fighters;
  const ev = runCollect(s, 1, IN.RIGHT);
  assert.ok(ev.some((e) => e.type === 'round' && e.n === 1));
  run(s, 88, IN.RIGHT);
  assert.equal(s.phase, 'intro'); assert.equal(f0.x, STAGE.START_X[0]);
  run(s, 1, IN.RIGHT);
  assert.equal(s.phase, 'fight');
  run(s, 1, IN.RIGHT);
  assert.equal(f0.x, STAGE.START_X[0] + 8);
});

test('timer', () => {
  const s = newFight();
  assert.equal(s.timer, 3600);
  run(s, 60); assert.equal(s.timer, 3540);
  s.hitstop = 5; run(s, 5);
  assert.equal(s.timer, 3540);
});

function ko1(s) {
  place(s, 400, 500);
  s.fighters[1].hp = 20;
  tap(s, IN.LIGHT); run(s, 4);
}

test('a KO scores, then the next round starts', () => {
  const s = mirror(); const [f0, f1] = s.fighters;
  f0.meter = 123;
  ko1(s);
  assert.equal(s.phase, 'ko');
  run(s, 90);
  assert.deepEqual(s.wins, [1, 0]);
  assert.equal(s.round, 2); assert.equal(s.phase, 'intro');
  assert.equal(f0.hp, HP(s, 0)); assert.equal(f1.hp, HP(s, 1));
  assert.equal(f0.x, STAGE.START_X[0]); assert.equal(f1.x, STAGE.START_X[1]);
  assert.equal(f0.meter, 153);
  assert.deepEqual(s.projectiles, []);
});

test('a second KO ends the match', () => {
  const s = mirror();
  ko1(s); run(s, 90);
  run(s, 90); assert.equal(s.phase, 'fight');
  ko1(s); run(s, 90);
  assert.equal(s.phase, 'finish'); // Babbo won by a KO: he may finish him
  while (s.phase === 'finish') run(s, 1); // nobody taps
  run(s, RULES.FINISH_FAIL_TICKS);
  assert.equal(s.phase, 'matchEnd');
  assert.deepEqual(s.result, { winner: 0, fatality: null, forgiven: false });
  const wins = [...s.wins], round = s.round;
  run(s, 100);
  assert.deepEqual(s.wins, wins); assert.equal(s.round, round);
  assert.equal(s.phase, 'matchEnd');
});

test('time-up by percentage', () => {
  const s = mirror();
  s.timer = 1;
  s.fighters[0].hp = Math.floor(HP(s, 0) * 40 / 100);
  s.fighters[1].hp = Math.floor(HP(s, 1) * 60 / 100);
  tap(s);
  assert.equal(s.phase, 'timeup');
  run(s, 90);
  assert.deepEqual(s.wins, [0, 1]);
});

test('time-up draw replays the round', () => {
  const s = mirror();
  s.timer = 1;
  s.fighters[0].hp = HP(s, 0) / 2; s.fighters[1].hp = HP(s, 1) / 2;
  const ev = runCollect(s, 1);
  assert.ok(ev.some((e) => e.type === 'roundEnd' && e.winner === null));
  run(s, 90);
  assert.deepEqual(s.wins, [0, 0]); assert.equal(s.round, 2);
});

test('double KO on the same step is a draw', () => {
  const s = mirror(); const [f0, f1] = s.fighters;
  place(s, 400, 500); f0.hp = 10; f1.hp = 10;
  tap(s, IN.LIGHT, IN.LIGHT); run(s, 4);
  assert.equal(f0.hp, 0); assert.equal(f1.hp, 0);
  assert.equal(s.phase, 'ko'); assert.equal(s.roundWinner, null);
  run(s, 90);
  assert.deepEqual(s.wins, [0, 0]);
});

test('five rounds at most', () => {
  for (const [wins, winner] of [[[1, 1], null], [[1, 0], 0]]) {
    const s = mirror();
    s.round = 5; s.wins = wins; s.timer = 1;
    step(s, [0, 0]);
    run(s, 90);
    assert.equal(s.phase, 'matchEnd');
    assert.equal(s.result.winner, winner);
  }
});

test('a lethal blow on the last tick of the clock: Gesu still rises, and only then the time is up', () => {
  const go = (timer) => {
    const s = place(newFight(), 400, 500), [, g] = s.fighters;
    g.hp = 20; if (timer) s.timer = timer;
    tap(s, IN.LIGHT);
    let n = 1;
    for (; g.hp > 0; n++) run(s, 1);
    return { s, g, n };
  };
  const { s, g } = go(go(0).n); // the clock and his health end together
  assert.deepEqual([s.timer, s.phase, g.action], [0, 'fight', 'risorge']);
  while (s.phase === 'fight') run(s, 1);
  assert.deepEqual([s.phase, g.hp, g.carisma.rising], ['timeup', 250, 0]);
});
