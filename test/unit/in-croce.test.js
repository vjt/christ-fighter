import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { hashState } from '../../src/sim/hash.js';
import { createEffects } from '../../src/render/effects.js';
import { createInCroce, places } from '../../src/render/in-croce.js';
import { newFight, place, run, tap } from '../helpers/sim.js';

// Giuseppe is one blow from the match, and lands it.
function lastBlow({ used = true, chars = ['giuseppe', 'gesu'], x = [300, 380] } = {}) {
  const s = place(newFight({ chars }), ...x);
  s.wins = [1, 0]; s.fighters[1].hp = 10;
  if (chars[1] === 'gesu') s.fighters[1].carisma.used = used;
  run(s, 1); // they turn to face each other
  tap(s, IN.LIGHT);
  return s;
}
function atFinish(opts) {
  const s = lastBlow(opts);
  while (s.phase === 'fight' || s.phase === 'ko') run(s, 1);
  return s;
}
const tapAt = (s, p) => { while (s.phaseTicks < p - 1) run(s, 1); tap(s, IN.LIGHT); return s.events; };

test('In Croce: three taps, a nail each, and the match ends with it', () => {
  const s = atFinish(), [, l] = s.fighters;
  assert.equal(s.phase, 'finish');
  assert.deepEqual(s.finish, { fatality: 'in_croce', winner: 0, beat: 0, results: [] }); assert.equal(l.action, 'dizzy');
  const events = [90, 180, 270].flatMap((p) => [...tapAt(s, p)]);
  assert.deepEqual(events, [0, 1, 2].map((beat) => ({ type: 'finishBeat', beat, ok: true })).concat({ type: 'fatality', id: 'in_croce' }));
  assert.equal(s.phase, 'fatality'); assert.equal(l.action, 'crucified');
  run(s, 149); assert.equal(s.phase, 'fatality');
  run(s, 1); assert.equal(s.phase, 'matchEnd');
  assert.deepEqual(s.result, { winner: 0, fatality: 'in_croce', forgiven: false });
});
test('a Gesu who can still rise does; the others have another finisher', () => {
  const s = lastBlow({ used: false });
  for (let i = 0; i < 300; i++) { run(s, 1); assert.notEqual(s.phase, 'finish'); }
  assert.ok(s.fighters[1].hp > 0 && s.fighters[1].carisma.used);
  assert.equal(atFinish({ chars: ['giuseppe', 'babbo'] }).finish.fatality, 'regola_arte', 'the cross is for him alone');
});
test('the scene fits the stable wherever the match ended, and touches nothing of the match', () => {
  for (const x of [[60, 130], [130, 60], [300, 380], [380, 300], [840, 905], [905, 840]]) {
    const s = atFinish({ x }), scene = createInCroce(), effects = createEffects(), why = `${x}`;
    const p = places(s), hash = hashState(s);
    assert.ok(p.cross - p.half >= 0 && p.cross + p.half <= STAGE.W && p.winner >= STAGE.WALL_L && p.winner <= STAGE.WALL_R, `${why}: ${JSON.stringify(p)}`);
    assert.equal(Math.sign(s.fighters[0].x - s.fighters[1].x), p.side, `${why}: he stays on his side`);
    effects.watch(s); for (const e of s.events) scene.note(e, s, effects);
    let last = scene.cast(s);
    assert.equal(hashState(s), hash);
    for (let i = 0; i < 500 && s.phase !== 'matchEnd'; i++) {
      run(s, 1);
      if ([90, 180, 270].includes(s.phaseTicks + 1) && s.phase === 'finish') tap(s, IN.LIGHT);
      for (const e of s.events) scene.note(e, s, effects);
      const now = scene.cast(s);
      now.forEach((f, j) => assert.ok(Math.abs(f.x - last[j].x) <= 14, `${why}: ${f.charId} jumps from ${last[j].x} to ${f.x}`));
      last = now;
    }
    assert.equal(s.result.fatality, 'in_croce');
    assert.deepEqual(last.map((f) => f.x), [p.winner, p.cross]);
  }
});
test('the parcel has no scene of its own', () => {
  const s = atFinish({ chars: ['babbo', 'gesu'] });
  assert.equal(s.finish.fatality, 'pacco_regalo');
  assert.equal(createInCroce().cast(s), s.fighters);
});
