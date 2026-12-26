import test from 'node:test';
import assert from 'node:assert/strict';
import { findFatality } from '../../src/sim/finish.js';
import { FATALITIES } from '../../src/data/fatalities.js';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';

test('the table: each has one on anyone, and Giuseppe his own on Gesu', () => {
  assert.equal(findFatality('babbo', 'gesu').id, 'pacco_regalo');
  assert.equal(findFatality('babbo', 'babbo').id, 'pacco_regalo');
  assert.equal(findFatality('babbo', 'giuseppe').id, 'pacco_regalo');
  assert.equal(findFatality('giuseppe', 'gesu').id, 'in_croce');
  const own = Object.fromEntries(FATALITIES.filter((f) => f.victim === '*').map((f) => [f.performer, f.id])); assert.deepEqual(ROSTER_ORDER.filter((id) => !own[id]), []); assert.deepEqual(Object.keys(own).filter((id) => !ROSTER[id]), []); assert.equal(FATALITIES.length, 11);
  for (const w of ROSTER_ORDER) for (const l of ROSTER_ORDER) assert.equal(findFatality(w, l).id, w === 'giuseppe' && l === 'gesu' ? 'in_croce' : own[w], `${w} on ${l}`);
});
test('the most specific row wins', () => {
  const t = [
    { id: 'a', performer: 'babbo', victim: '*' },
    { id: 'b', performer: '*', victim: 'gesu' },
    { id: 'c', performer: 'babbo', victim: 'gesu' },
  ];
  assert.equal(findFatality('babbo', 'gesu', t).id, 'c');
  assert.equal(findFatality('babbo', 'gesu', t.slice(0, 2)).id, 'b');
  assert.equal(findFatality('babbo', 'babbo', t).id, 'a');
});
