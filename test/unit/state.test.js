import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { newFight, place, run, tap } from '../helpers/sim.js';

const clean = (s) => {
  for (const f of s.fighters) { assert.equal(f.armorUsed, 0); assert.deepEqual(f.status, { poison: 0, charged: 0 }); }
  assert.deepEqual(s.hazards, []);
};

test('armor, poison and hazards start at nothing, and again with every round', () => {
  clean(createMatch({}));
  const s = newFight({ chars: ['babbo', 'babbo'] });
  for (const f of s.fighters) { f.armorUsed = 1; f.status.poison = 200; }
  s.hazards.push({ owner: 0, move: 'none', x: 480, y: 0, w: 10, h: 10, life: 9999 });
  s.fighters[1].hp = 0;
  while (s.round === 1) run(s, 1);
  assert.equal(s.phase, 'intro');
  clean(s);
});
test('a parcel flies level', () => {
  const s = place(newFight(), 200, 850);
  tap(s, IN.SPECIAL);
  while (!s.projectiles.length) run(s, 1);
  const [{ y, vy, g }] = s.projectiles;
  assert.deepEqual([vy, g], [0, 0]);
  for (let i = 0; i < 30; i++) { run(s, 1); assert.equal(s.projectiles[0].y, y); }
});
test('back and SPECIALE is the up special for who has no special of his own there', () => {
  for (const [chars, move] of [[['babbo', 'gesu'], 'camino'], [['gesu', 'babbo'], 'ascensione']]) {
    const s = place(newFight({ chars }), 300, 700);
    tap(s, IN.SPECIAL | IN.LEFT);
    assert.equal(s.fighters[0].moveId, move);
  }
});
