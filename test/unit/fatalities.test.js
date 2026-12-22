import test from 'node:test';
import assert from 'node:assert/strict';
import { findFatality } from '../../src/sim/finish.js';
import { FATALITIES } from '../../src/data/fatalities.js';

test('the table: Babbo on anyone, Giuseppe on Gesu, Gesu never', () => {
  assert.equal(findFatality('babbo', 'gesu').id, 'pacco_regalo');
  assert.equal(findFatality('babbo', 'babbo').id, 'pacco_regalo');
  assert.equal(findFatality('babbo', 'giuseppe').id, 'pacco_regalo');
  assert.equal(findFatality('giuseppe', 'gesu').id, 'in_croce');
  for (const [w, l] of [['gesu', 'babbo'], ['gesu', 'giuseppe'], ['giuseppe', 'babbo'], ['giuseppe', 'giuseppe']]) assert.equal(findFatality(w, l), null, `${w} on ${l}`);
  assert.equal(FATALITIES.length, 2);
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
