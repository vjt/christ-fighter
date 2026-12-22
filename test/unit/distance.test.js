import test from 'node:test';
import assert from 'node:assert/strict';
import { keepWithin } from '../../src/sim/boxes.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { newFight, place, run } from '../helpers/sim.js';

// The limit on the distance. In the game of today it never acts: here it is made shorter than the stage.
const TODAY = STAGE.APART;
STAGE.APART = 400;
const MID = 480, { LEFT, RIGHT } = IN;
// Every case is played four times: as written and in the mirror, and with the one on the left computed first and second.
function each(check) {
  for (const mirror of [false, true]) for (const first of [0, 1]) check({ mirror, first });
}
// Two fighters, the "one" on the left (on the right in the mirror) `apart` from the other; places come back as how far outward each has gone.
function stand({ mirror, first }, [one, other], apart = STAGE.APART) {
  const chars = first ? [other, one] : [one, other], s = newFight({ chars }), i = first, j = 1 - first, side = mirror ? 1 : -1;
  const x0 = MID + side * Math.floor(apart / 2), x1 = x0 - side * apart;
  s.fighters[i].x = x0; s.fighters[j].x = x1; s.fighters[i].facing = -side; s.fighters[j].facing = side;
  const away = [side > 0 ? RIGHT : LEFT, side > 0 ? LEFT : RIGHT], toward = [away[1], away[0]];
  const go = (n, a, b) => run(s, n, ...(first ? [b, a] : [a, b]));
  return { s, one: s.fighters[i], other: s.fighters[j], side, away, toward, go, out: () => [(s.fighters[i].x - x0) * side, (x1 - s.fighters[j].x) * side] };
}

test('today the limit is the distance between the walls', () => {
  assert.equal(TODAY, STAGE.WALL_R - STAGE.WALL_L);
});
test('what is too much is taken back from who moved away, half each if both did', () => {
  //      moved outward   apart before   where they end, outward from where they were
  for (const [one, other, before, wants] of [
    [5, 0, 400, [0, 0]], [5, 5, 400, [0, 0]], [5, 0, 398, [2, 0]], [5, 5, 396, [2, 2]], [5, 5, 395, [2, 2]], [10, 2, 396, [4, 0]], [7, -6, 400, [6, -6]], [5, -8, 400, [5, -8]], [0, 0, 400, [0, 0]],
  ]) each((how) => {
    const t = stand(how, ['babbo', 'gesu'], before), from = t.s.fighters.map((f) => f.x);
    t.one.x += t.side * one; t.other.x -= t.side * other;
    keepWithin(t.s, from); assert.deepEqual(t.out().map((x) => x + 0), wants, JSON.stringify([one, other, before, how]));
  });
});
test('who walks away stops there, and goes on as the other comes closer', () => each((how) => {
  const t = stand(how, ['gesu', 'bue']); // back 7, forward 6
  t.go(10, t.away[0], 0); assert.deepEqual(t.out().map((x) => x + 0), [0, 0]);
  t.go(10, t.away[0], t.away[1]); assert.deepEqual(t.out().map((x) => x + 0), [0, 0]);
  t.go(1, t.away[0], t.toward[1]); assert.deepEqual(t.out(), [6, -6]);
  t.go(9, t.away[0], t.toward[1]); assert.deepEqual(t.out(), [60, -60]);
}));
test('who is hit and flies stops at the limit, who hit him stays where he is, and it is no wall', () => each((how) => {
  const t = stand(how, ['babbo', 'babbo'], 390);
  Object.assign(t.one, { action: 'knockdown', actionTick: 0, y: 40, vy: 9, vx: 4 * t.side });
  t.go(6, 0, 0); assert.deepEqual(t.out().map((x) => x + 0), [10, 0]); assert.equal(t.one.vx, 4 * t.side); assert.equal(t.one.action, 'knockdown');
  // the push of a blow: at a wall it comes back on the attacker, here it does not
  const u = stand(how, ['babbo', 'babbo']);
  Object.assign(u.one, { action: 'hitstun', actionTick: 0, stun: 20, struck: true, vx: 9 * u.side });
  u.go(3, 0, 0); assert.deepEqual(u.out().map((x) => x + 0), [0, 0]); assert.equal(u.one.vx, 6 * u.side); assert.equal(u.one.struck, true);
}));
test('on a wider stage what is thrown flies as far as the stage goes', () => {
  const old = { ...STAGE }; Object.assign(STAGE, { W: 1600, WALL_R: 1550, APART: 1150 });
  try {
    const s = place(newFight({ chars: ['babbo', 'gesu'] }), 400, 1550); run(s, 1, IN.SPECIAL); let far = 0;
    for (let i = 0; i < 200; i++) { run(s, 1); for (const p of s.projectiles) far = Math.max(far, p.x); }
    assert.ok(far > 960, `${far}`);
  } finally { Object.assign(STAGE, old); }
});
