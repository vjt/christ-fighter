import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { getChar } from '../../src/data/roster.js';
import { resolveCombat } from '../../src/sim/combat.js';
import { newFight, run, tap, place, HP } from '../helpers/sim.js';

// cH on a standing opponent; returns after the hit step and its 9 hitstop steps
function knock() {
  const s = place(newFight(), 400, 480);
  tap(s, IN.DOWN | IN.LOW_HEAVY); run(s, 7);
  run(s, 1);
  assert.equal(s.fighters[1].action, 'knockdown');
  const x = s.fighters[1].x;
  run(s, 9);
  return { s, x };
}

test('down for 24 ticks, getting up for 14, then idle', () => {
  const { s } = knock(); const f1 = s.fighters[1];
  run(s, 19);
  assert.equal(f1.action, 'down'); assert.equal(f1.y, 0);
  run(s, 24); assert.equal(f1.action, 'getup');
  run(s, 14); assert.equal(f1.action, 'idle');
});

test('the arc moves the defender 76 units away', () => {
  const { s, x } = knock();
  run(s, 19);
  assert.equal(s.fighters[1].x, x + 76);
});

test('no damage while down or getting up', () => {
  const { s } = knock(); const [f0, f1] = s.fighters;
  run(s, 19);
  assert.equal(f1.action, 'down');
  const hp = f1.hp;
  const strike = () => { f0.x = f1.x - 80; f0.action = 'idle'; f0.actionTick = 0; f0.moveId = null; tap(s, IN.LIGHT); run(s, 6); };
  strike();
  assert.equal(f1.hp, hp); assert.equal(f1.action, 'down');
  run(s, 18);
  assert.equal(f1.action, 'getup');
  strike();
  assert.equal(f1.hp, hp);
});

test('a hit on a jumping fighter knocks it down', () => {
  const s = place(newFight(), 400, 480); const f1 = s.fighters[1];
  tap(s, 0, IN.UP); run(s, 2);
  tap(s, IN.LIGHT);
  run(s, 4);
  assert.equal(f1.hp, HP(s, 1) - 25 * 0 - 30);
  assert.equal(f1.action, 'knockdown');
});

test('who is thrown by one blow is not touched by the next one of the same tick', () => {
  const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 500), [a, d] = s.fighters, { cH } = getChar('babbo').moves;
  d.hp = 40; d.held = IN.RIGHT; // he guards the parcel, standing: the sweep goes under
  Object.assign(a, { action: 'attack', moveId: 'cH', actionTick: cH.startup });
  s.projectiles.push({ owner: 0, move: 'regalo', x: d.x, y: 120, w: 40, h: 40, vx: 6, vy: 0, g: 0, life: 99 });
  resolveCombat(s);
  assert.deepEqual([d.action, d.hp], ['knockdown', 0]); // it was: guarding, with 1 health
  assert.deepEqual(s.events.filter((e) => e.type === 'hit').map((e) => e.move), ['cH']);
});
