import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, SWIPE_TICKS, STAGE } from '../../src/sim/constants.js';
import { specialDir } from '../../src/sim/moves.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

test('specialDir', () => {
  assert.equal(specialDir(IN.SPECIAL), 'n');
  assert.equal(specialDir(IN.SPECIAL | IN.RIGHT), 'r');
  assert.equal(specialDir(IN.SPECIAL | IN.LEFT), 'l');
  assert.equal(specialDir(IN.SPECIAL | IN.UP), 'u');
  assert.equal(specialDir(IN.SPECIAL | IN.DOWN), 'd');
  assert.equal(specialDir(IN.SPECIAL | IN.SW_UP | IN.RIGHT), 'u');
  assert.equal(specialDir(IN.SPECIAL | IN.SW_RIGHT | IN.DOWN), 'r');
  assert.equal(specialDir(IN.SPECIAL | IN.UP | IN.RIGHT), 'u');
});
test('forward is where he looks when the move starts: a swipe just before he lands on the other side', () => {
  for (const [id, forward] of [['babbo', 'slitta'], ['gesu', 'acque'], ['giuseppe', 'pialla']]) {
    const s = place(newFight({ chars: [id, 'babbo'] }), 500, 400), [a] = s.fighters;
    Object.assign(a, { action: 'jump', y: 30, vy: -14, facing: 1 }); // he has gone over him and still looks right
    tap(s, IN.SPECIAL | IN.SW_LEFT); run(s, 6);
    assert.deepEqual([a.moveId, a.facing], [forward, -1]);
  }
});
test('a rising blow goes straight up, whatever was pushing him', () => {
  for (const id of ['babbo', 'gesu', 'giuseppe']) {
    const s = place(newFight({ chars: [id, 'babbo'] }), 500, 860), [a] = s.fighters;
    a.vx = -12; tap(s, IN.SPECIAL | IN.UP);
    while (a.y === 0) run(s, 1);
    const x = a.x;
    assert.ok(500 - x <= 12 * 13 / 2, `${id}: slid ${500 - x} before he left the ground`);
    while (a.action === 'attack') run(s, 1);
    assert.equal(a.x, x, id);
  }
});

test('slitta advances', () => {
  const s = place(newFight(), 300, 700); const [f0] = s.fighters;
  tap(s, IN.SPECIAL | IN.RIGHT); run(s, 43);
  assert.equal(f0.x, 390); assert.equal(f0.action, 'attack');
  run(s, 1); assert.equal(f0.action, 'idle');
});

test('camino rises and lands', () => {
  const s = place(newFight(), 300, 700); const [f0] = s.fighters;
  tap(s, IN.SPECIAL | IN.UP); run(s, 5);
  assert.equal(f0.y, 14);
  run(s, 40);
  assert.equal(f0.y, 0); assert.equal(f0.action, 'attack');
  run(s, 1); assert.equal(f0.action, 'idle');
});

test('camino cannot be hit early', () => {
  const s = place(newFight(), 400, 480); const [f0, f1] = s.fighters;
  f0.facing = 1;
  tap(s, IN.SPECIAL | IN.UP, IN.LIGHT);
  run(s, 6);
  assert.equal(f0.hp, HP(s, 0));
});

test('back is the up special, for who has none of his own there', () => {
  let s = place(newFight({ chars: ['gesu', 'babbo'] }), 300, 700);
  tap(s, IN.SPECIAL | IN.SW_LEFT); assert.equal(s.fighters[0].moveId, 'ascensione');
  s = place(newFight({ chars: ['gesu', 'babbo'] }), 300, 700);
  tap(s, IN.SPECIAL | IN.LEFT); assert.equal(s.fighters[0].moveId, 'ascensione');
});

test('a direction without a move falls back to neutral', () => {
  const s = place(newFight(), 300, 700);
  tap(s, IN.SPECIAL | IN.DOWN);
  assert.equal(s.fighters[0].moveId, 'regalo');
});

test('the jump squat can be abandoned', () => {
  const s = place(newFight(), 300, 700); const [f0] = s.fighters;
  tap(s, IN.UP); tap(s, IN.SPECIAL | IN.UP);
  assert.equal(f0.moveId, 'camino');
  let jumped = false;
  for (let i = 0; i < 60; i++) { run(s, 1); if (f0.action === 'jump') jumped = true; }
  assert.equal(jumped, false);
});

test('cancel from a normal into slitta', () => {
  const s = place(newFight(), 400, 500); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 5);
  tap(s, IN.SPECIAL | IN.RIGHT); run(s, 17);
  assert.equal(f1.hp, HP(s, 1) - 140);
  assert.equal(f1.comboHits, 2);
  assert.equal(f1.action, 'knockdown');
});

test('chip: blocked slitta costs 12, never lethal', () => {
  let s = place(newFight(), STAGE.WALL_R - 80, STAGE.WALL_R);
  s.fighters[1].hp = HP(s, 1);
  tap(s, IN.SPECIAL | IN.RIGHT, IN.RIGHT); run(s, 14, 0, IN.RIGHT);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 12);
  s = place(newFight(), STAGE.WALL_R - 80, STAGE.WALL_R); s.fighters[1].hp = 5;
  tap(s, IN.SPECIAL | IN.RIGHT, IN.RIGHT); run(s, 14, 0, IN.RIGHT);
  assert.equal(s.fighters[1].hp, 1);
});

// A swipe that starts on a button first gives the button's attack. Out of reach that attack misses.
for (const chars of [['babbo', 'gesu'], ['gesu', 'babbo']]) {
  const sp = getChar(chars[0]).commands.special, { moves } = getChar(chars[0]);
  test(`${chars[0]}: a swipe from any button gives the special as soon as the attack has missed`, () => {
    for (const held of [0, IN.DOWN]) {
      for (const button of ['LIGHT', 'HEAVY', 'LOW_LIGHT', 'LOW_HEAVY']) {
        for (const [swipe, id] of [[IN.SW_RIGHT, sp.f], [IN.SW_UP, sp.u], [IN.SW_DOWN, sp.n]]) {
          for (let late = 1; late <= SWIPE_TICKS; late++) {
            const s = place(newFight({ chars }), 300, 700), [f0] = s.fighters;
            tap(s, IN[button] | held);
            const m = moves[f0.moveId], missed = m.startup + m.active;
            run(s, late - 1, held);
            tap(s, IN.SPECIAL | swipe | held); run(s, Math.max(0, missed - late), held);
            assert.equal(f0.moveId, id, `${button} held ${held}, ${late} ticks later`);
            assert.equal(f0.actionTick, 0, `${button} held ${held}, ${late} ticks later`);
          }
        }
      }
    }
  });
}
test('in reach the attack connects first, whenever the swipe is seen, and the special is its cancel', () => {
  for (const [button, id] of [[IN.LIGHT, 'L1'], [IN.HEAVY, 'H']]) {
    for (let late = 1; late <= SWIPE_TICKS; late++) {
      const s = place(newFight(), 400, 480);
      const ev = [...runCollect(s, 1, button), ...runCollect(s, late - 1), ...runCollect(s, 1, IN.SPECIAL | IN.SW_RIGHT), ...runCollect(s, 50)];
      assert.deepEqual(ev.filter((e) => e.type === 'hit').map((e) => e.move), [id, 'slitta'], `${late} ticks later`);
    }
  }
});
test('after SWIPE_TICKS a whiffed normal is committed', () => {
  const s = place(newFight(), 300, 700);
  tap(s, IN.HEAVY); run(s, SWIPE_TICKS);
  tap(s, IN.SPECIAL | IN.SW_RIGHT);
  assert.equal(s.fighters[0].moveId, 'H');
});
test('a special that whiffs is not cancelled into another one', () => {
  const s = place(newFight(), 300, 700);
  tap(s, IN.SPECIAL | IN.RIGHT); run(s, 3);
  tap(s, IN.SPECIAL | IN.UP);
  assert.equal(s.fighters[0].moveId, 'slitta');
});
