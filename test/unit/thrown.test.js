import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import pacco from '../../src/sim/carismi/pacco.js';
import { lend } from '../helpers/lend.js';

// What is thrown may have more than one form, and be heavy: on numbers lent to three of them.
const thing = { x: 60, y: 100, w: 40, h: 40, vx: 6, life: 100, damage: 50, chip: 5, hitstun: 20, blockstun: 16, hitstop: 10, push: 8 };
const cast = (projectile, more = {}) => ({ kind: 'special', startup: 5, recovery: 10, guard: 'mid', projectile: { ...thing, ...projectile }, cancel: [], pose: 'cast', ...more });
const special = { n: 'plain', f: 'heavy', u: 'plain', b: 'plain' };
const { getChar, newFight, place, run, runCollect, tap } = await lend({
  babbo: { moves: { plain: cast({ forms: { big: { y: 80, w: 90, h: 90, damage: 80 } } }), heavy: cast({ heavy: true }), all: { ...cast({ heavy: true, damage: 200 }), kind: 'super', startup: 1 } }, commands: { special, super: 'all' } },
  giuseppe: { moves: { bastone: { kind: 'special', startup: 3, active: 30, recovery: 10, damage: 40, chip: 0, hitstun: 10, blockstun: 10, hitstop: 5, push: 5, guard: 'mid', armor: 1, hitbox: { x: 40, y: 100, w: 20, h: 20 }, cancel: [], pose: 'jab' } }, commands: { special: { n: 'bastone', f: 'bastone', u: 'bastone', b: 'bastone' } } },
  asinello: { moves: { sasso: cast({}) } },
});
const AHEAD = [IN.SW_RIGHT, IN.SW_LEFT];
const fight = (chars = ['babbo', 'babbo'], x0 = 400, x1 = 900) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (ev) => ev.filter((e) => e.type === 'hit');
const flying = (s) => s.projectiles.map((p) => [p.owner, p.move]);

test('a form is other numbers over the plain ones, from the moment that it leaves until it lands; his Carisma says which', () => {
  const asked = []; pacco.formOf = (state, f, move) => { asked.push(move.pose); return f.idx === 0 ? 'big' : null; };
  try {
    const s = fight(); tap(s, IN.SPECIAL, IN.SPECIAL); run(s, 4); assert.equal(s.projectiles.length, 0); run(s, 1);
    assert.deepEqual(s.projectiles.map((p) => [p.owner, p.y, p.w, p.h, p.vx, p.form]), [[0, 80, 90, 90, 6, 'big'], [1, 100, 40, 40, -6, undefined]]);
    assert.deepEqual(asked, ['cast', 'cast'], 'once for each, on the tick on which it leaves');
    s.projectiles.splice(1); assert.deepEqual(hits(runCollect(s, 90)).map((e) => e.damage), [80]);
  } finally { delete pacco.formOf; }
});
test('two that meet are both gone; a heavy one goes on through a plain one, and two heavy ones stop each other', () => {
  for (const [one, other, left] of [[0, 0, []], [AHEAD[0], 0, [[0, 'heavy']]], [0, AHEAD[1], [[1, 'heavy']]], [AHEAD[0], AHEAD[1], []]]) {
    const s = fight(['babbo', 'babbo'], 400, 1100); tap(s, IN.SPECIAL | one, IN.SPECIAL | other); run(s, 6); assert.equal(s.projectiles.length, 2);
    for (let i = 0; i < 50; i++) run(s, 1); assert.deepEqual(flying(s), left);
  }
});
test('a super that is thrown breaks armor as every super does; what is thrown by a special does not', () => {
  for (const [press, meter, armored] of [[IN.SPECIAL, 0, true], [IN.SUPER, RULES.METER_MAX, false]]) {
    const s = fight(['babbo', 'giuseppe'], 400, 640); s.fighters[0].meter = meter; tap(s, press); const ev = [];
    for (let i = 0; i < 90 && !hits(ev).length; i++) ev.push(...runCollect(s, 1, 0, s.fighters[1].action === 'attack' ? 0 : IN.SPECIAL));
    assert.equal(!!hits(ev)[0].armored, armored); assert.equal(s.fighters[1].action === 'attack', armored);
  }
});
test('what takes the things of the other one out of the air leaves his own, and a heavy one', () => {
  for (const [press, left] of [[0, [[1, 'sasso']]], [AHEAD[0], [[0, 'heavy'], [1, 'sasso']]]]) {
    const s = fight(['babbo', 'asinello'], 300, 600); tap(s, IN.SPECIAL | press); while (!(s.projectiles[0]?.x >= 410)) run(s, 1);
    s.projectiles.push({ ...s.projectiles[0], owner: 1, move: 'sasso', x: 580, vx: 0 }); // in the bray too
    tap(s, 0, IN.SPECIAL); run(s, getChar('asinello').moves.raglio.startup); assert.deepEqual(flying(s), left);
  }
});
test('a heavy one goes on through a double, which is gone; another is spent on it', () => {
  for (const [press, left] of [[0, []], [AHEAD[0], [[0, 'heavy']]]]) {
    const s = fight(['babbo', 'gesu'], 300, 1100); s.doubles.push({ owner: 1, dx: -300, life: 300 }); tap(s, IN.SPECIAL | press); while (s.doubles.length) run(s, 1); assert.deepEqual(flying(s), left);
  }
});
