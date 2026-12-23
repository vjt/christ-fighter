import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { applyHit } from '../../src/sim/combat.js';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { checkRoundEnd } from '../../src/sim/round.js';
import { newFight, place, run, tap } from '../helpers/sim.js';

// After the last blow, and after time-up, the bodies go on by themselves until the phase is over.
const mirror = (wins = [0, 0]) => { const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 500); s.wins = wins; return s; };
const kill = (s) => { s.fighters[1].hp = 20; tap(s, IN.LIGHT); run(s, 4); assert.equal(s.phase, 'ko'); return s; };
// the actions a fighter goes through while the phase lasts
function actions(s, i, inputs = [0, 0]) {
  const { phase } = s, seen = [];
  while (s.phase === phase) {
    if (seen.at(-1) !== s.fighters[i].action) seen.push(s.fighters[i].action);
    run(s, 1, ...inputs);
  }
  return seen;
}

test('the last blow throws the loser, and he stays on the floor', () => {
  assert.deepEqual(actions(kill(mirror()), 1), ['knockdown', 'down']);
  const s = kill(mirror());
  run(s, 89);
  const [w, l] = s.fighters;
  assert.equal(s.phase, 'ko'); assert.equal(l.y, 0); assert.ok(l.x > 500);
  assert.equal(w.action, 'idle', 'the winner has ended his blow');
});
test('before the finisher he gets up by himself, dazed', () => {
  const s = kill(mirror([1, 0]));
  assert.deepEqual(actions(s, 1), ['knockdown', 'down', 'getup', 'dizzy']);
  assert.equal(s.phase, 'finish'); assert.equal(s.fighters[1].action, 'dizzy');
});
test('no finisher, no getting up: the last blow of the last round leaves the match even', () => {
  const s = mirror([0, 1]); s.round = RULES.MAX_ROUNDS; kill(s);
  assert.deepEqual(actions(s, 1), ['knockdown', 'down']);
  assert.equal(s.phase, 'matchEnd'); assert.equal(s.result.winner, null); assert.equal(s.fighters[1].action, 'down');
});
test('a double KO: both fall and stay down', () => {
  for (const i of [0, 1]) {
    const s = mirror(); s.fighters[0].hp = 10; s.fighters[1].hp = 10;
    tap(s, IN.LIGHT, IN.LIGHT); run(s, 4);
    assert.equal(s.phase, 'ko'); assert.equal(s.roundWinner, null);
    assert.deepEqual(actions(s, i), ['knockdown', 'down']);
    assert.equal(s.round, 2);
  }
});
test('the Resurrezione cancels the blow: no KO, and he is not thrown', () => {
  const s = place(newFight(), 400, 500), [, g] = s.fighters;
  g.hp = 20; tap(s, IN.LIGHT); run(s, 4);
  assert.equal(s.phase, 'fight');
  assert.deepEqual([g.action, g.y, g.vx, g.vy], ['risorge', 0, 0, 0]);
});
test('a projectile flies on and hits nobody', () => {
  for (const how of ['ko', 'timeup']) {
    const s = place(newFight({ chars: ['babbo', 'babbo'] }), 300, 520), [a, b] = s.fighters;
    tap(s, IN.SPECIAL); run(s, getChar('babbo').moves.regalo.startup);
    assert.equal(s.projectiles.length, 1);
    if (how === 'ko') a.hp = 0; else s.timer = 1; // the one who threw it falls, or the time is up
    run(s, 1);
    assert.equal(s.phase, how);
    const { x } = s.projectiles[0], { hp } = b;
    run(s, 60);
    assert.ok(s.projectiles[0].x > x + 200, 'it is past him');
    assert.equal(b.hp, hp); assert.equal(b.action, 'idle');
    run(s, 30);
    assert.deepEqual(s.projectiles, []);
  }
});
test('nobody is at the controls', () => {
  const s = kill(mirror()), [w] = s.fighters;
  run(s, 40, IN.RIGHT | IN.HEAVY);
  const { x } = w;
  run(s, 40, IN.RIGHT | IN.HEAVY);
  assert.equal(w.x, x); assert.equal(w.action, 'idle');
});
test('the phase is long enough for the highest fall, inside the walls, whatever hits him', () => {
  for (const chars of [['babbo', 'babbo'], ['babbo', 'gesu']]) {
    for (const [id, m] of Object.entries(getChar('babbo').moves)) {
      if (!m.hitbox) continue;
      const s = newFight({ chars }), [w, l] = s.fighters, { jumpVy } = getChar(l.charId).stats;
      s.wins = [1, 0]; place(s, STAGE.WALL_R - 80, STAGE.WALL_R - 5); w.facing = 1;
      Object.assign(l, { y: (jumpVy * (jumpVy + 1)) / 2, action: 'jump', hp: 1 }); l.carisma.used = true;
      applyHit(s, w, l, m, false, l.x, l.y, id); checkRoundEnd(s);
      assert.equal(s.phase, 'ko', id);
      let up = null;
      while (s.phase === 'ko') {
        run(s, 1);
        assert.ok(l.x >= STAGE.WALL_L && l.x <= STAGE.WALL_R, id);
        if (up === null && l.action === 'dizzy') up = s.phaseTicks;
      }
      assert.ok(up !== null && up > 0 && up < RULES.KO_TICKS, `${id}: up at ${up}`);
      assert.equal(s.phase, 'finish');
    }
  }
});
