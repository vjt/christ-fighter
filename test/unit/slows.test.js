import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { lend } from '../helpers/lend.js';

// What lies there and slows who walks in it, on a field lent to Babbo Natale; and a super that a computer does from farther than others.
const { getChar, newFight, place, run, runCollect, cpuInput, step } = await lend({ babbo: {
  moves: { field: { kind: 'special', startup: 10, recovery: 10, guard: 'mid', hazard: { x: 150, y: 0, w: 140, h: 60, life: 180, max: 1, slows: 50 }, cancel: [], pose: 'cast' } },
  commands: { special: { n: 'regalo', f: 'field', u: 'camino', b: 'comignolo' } }, ai: { superWithin: 900 },
} });
const { stats: { walkF, walkB, jumpVx } } = getChar('gesu');
const fight = (x0, x1, chars = ['babbo', 'gesu']) => run(place(newFight({ chars }), x0, x1), 1);
const field = (x, owner = 0) => ({ owner, move: 'field', x, y: 0, w: 140, h: 60, life: 180 });

test('who walks in it goes half as far, forward and back, and as far as ever out of it; nobody is hurt', () => {
  const walked = (bits, fields) => { const s = fight(200, 900), [, o] = s.fighters; s.hazards = fields; assert.deepEqual(runCollect(s, 5, 0, bits).filter((e) => e.type === 'hit'), []); return o.x - 900; };
  assert.equal(walked(IN.LEFT, [field(900)]), -5 * Math.floor(walkF / 2)); assert.equal(walked(IN.RIGHT, [field(900)]), 5 * Math.floor(walkB / 2)); assert.equal(walked(IN.LEFT, [field(1100)]), -5 * walkF);
  assert.equal(walked(IN.LEFT, [field(900), field(890)]), -5 * Math.floor(walkF / 2), 'two are no slower than one');
});
test('not who made it, and not who jumps over it', () => {
  const s = fight(900, 200), [f] = s.fighters; s.hazards = [field(900)]; run(s, 5, IN.LEFT); assert.equal(900 - f.x, 5 * getChar('babbo').stats.walkF);
  const t = fight(200, 900), [, o] = t.fighters; t.hazards = [field(900)]; run(t, 1, 0, IN.UP | IN.LEFT); while (o.y === 0) run(t, 1, 0, IN.LEFT); const { x } = o; run(t, 5, 0, IN.LEFT); assert.equal(o.x - x, -5 * jumpVx);
});
test('the computer does its super from as far as its plan says', () => {
  const supers = (id, dist) => { let n = 0; for (let seed = 1; seed <= 20; seed++) { const s = run(place(newFight({ chars: [id, 'gesu'], cpu: ['parroco', null], seed }), 300, 300 + dist), 1), [f] = s.fighters; f.meter = 1000; for (let i = 0; i < 40 && f.meter; i++) step(s, [cpuInput(s, 0), 0]); n += !f.meter; } return n; };
  assert.ok(supers('babbo', 700) > 10); assert.equal(supers('gesu', 700), 0);
});
