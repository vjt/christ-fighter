import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { newFight, run, tap, place, HP } from '../helpers/sim.js';

const far = () => place(newFight(), 300, 700);

test('regalo appears after its startup', () => {
  const s = far();
  tap(s, IN.SPECIAL); run(s, 13);
  assert.equal(s.projectiles.length, 0);
  run(s, 1);
  assert.equal(s.projectiles.length, 1);
  assert.equal(s.projectiles[0].x, 360); assert.equal(s.projectiles[0].y, 120);
});

test('it arrives and hits for 70', () => {
  const s = far(); const [, f1] = s.fighters;
  tap(s, IN.SPECIAL);
  let n = 0; while (f1.hp === HP(s, 1) && n++ < 120) run(s, 1);
  run(s, 80);
  assert.equal(f1.hp, HP(s, 1) - 70);
  assert.equal(s.projectiles.length, 0);
});

test('blocked: 8 chip', () => {
  const s = place(far(), STAGE.WALL_R - 400, STAGE.WALL_R); const [, f1] = s.fighters;
  tap(s, IN.SPECIAL); run(s, 100, 0, IN.RIGHT);
  assert.equal(f1.hp, HP(s, 1) - 8);
});

test('one at a time', () => {
  const s = far(); const [f0] = s.fighters;
  tap(s, IN.SPECIAL); run(s, 40); tap(s, IN.SPECIAL);
  assert.equal(f0.action, 'idle'); assert.equal(s.projectiles.length, 1);
});

test('it expires', () => {
  const s = far();
  tap(s, IN.SPECIAL); run(s, 14);
  s.projectiles[0].life = 3; run(s, 3);
  assert.equal(s.projectiles.length, 0);
});

test('two projectiles cancel', () => {
  const s = far();
  tap(s, IN.SPECIAL, IN.SPECIAL); run(s, 100);
  assert.equal(s.projectiles.length, 0);
  assert.equal(s.fighters[0].hp, HP(s, 0)); assert.equal(s.fighters[1].hp, HP(s, 1));
});

test('acque lets projectiles through', () => {
  const s = place(newFight({ chars: ['gesu', 'babbo'] }), 300, 700); const [f0] = s.fighters;
  tap(s, IN.SPECIAL | IN.RIGHT); run(s, 8);
  s.projectiles.push({ owner: 1, move: 'regalo', x: f0.x, y: 100, vx: 0, vy: 0, g: 0, w: 40, h: 40, life: 5 });
  run(s, 3);
  assert.equal(f0.hp, HP(s, 0));
});

test('the hammer flies in an arc and ends on the floor', () => {
  const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 100, 900);
  tap(s, IN.SPECIAL); run(s, 15);
  assert.equal(s.projectiles.length, 0);
  const at = [];
  for (run(s, 1); s.projectiles.length; run(s, 1)) at.push([s.projectiles[0].x, s.projectiles[0].y]);
  assert.equal(at.length, 30);
  assert.deepEqual([at[0], at[9], at[29]], [[150, 150], [213, 195], [353, 5]]);
  assert.equal(Math.max(...at.map(([, y]) => y)), 195);
});

test('it lands on who is near, crouching or not, and falls short of who is far', () => {
  const lands = (d, down = 0) => {
    const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 100, 100 + d);
    run(s, 10, 0, down); tap(s, IN.SPECIAL, down); run(s, 60, 0, down);
    return s.fighters[1].hp === HP(s, 1) - 60;
  };
  for (const d of [60, 150, 200, 250, 300]) assert.equal(lands(d), true, `${d} away`);
  assert.equal(lands(350), false);
  assert.equal(lands(220, IN.DOWN), true);
  assert.equal(lands(100, IN.DOWN), false, 'over the head of who crouches next to him');
});
