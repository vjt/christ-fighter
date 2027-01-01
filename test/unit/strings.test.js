import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { FATALITIES } from '../../src/data/fatalities.js';
import { T } from '../../src/data/strings.js';
import { GRADES } from '../../src/render/comic.js';
import '../../src/render/finishers.js';

test('credits are the owner\'s eight lines, exactly', () => {
  assert.equal(T.creditsHeader, 'Riconoscimenti');
  assert.deepEqual(T.credits, [
    'dante alighieri per l’idea',
    'camms per il nome',
    'michele s per l’abilità resurrection',
    'IvoErMejo per tutte le musiche e molti altri suggerimenti',
    'guly per il rutto atomico',
    'germano per le scoregge umide',
    'matty per l’incoraggiamento',
    'Lombax85 per il multiplayer',
  ]);
});
test('every fighter who can be met, and who has words already, has a name, a Carisma and its line', () => {
  for (const id of new Set([...ROSTER_ORDER, ...Object.keys(T.chars)])) for (const k of ['name', 'carisma', 'line']) assert.ok(T.chars[id]?.[k], `${id}.${k}`);
});
test('every finisher has three words and a name', () => {
  for (const { id } of FATALITIES) {
    const { beats, name } = T.fatalities[id];
    assert.equal(beats.length, 3, id); assert.ok(beats.every(Boolean) && name, id);
  }
  assert.deepEqual(Object.keys(T.fatalities).sort(), FATALITIES.map((r) => r.id).sort());
});
test('the first page has the words of the finishers of the six, and of those that came later their names alone, which the card and the page of the end have too', async () => {
  const first = (await import('../../src/data/strings.js?first')).T.fatalities, whole = ['pacco_regalo', 'in_croce', 'ultima_cena', 'regola_arte', 'fuga_egitto', 'seminatore', 'conversione'];
  for (const { id } of FATALITIES) if (!whole.includes(id)) assert.deepEqual(Object.keys(first[id]), ['name'], id);
});

test('the words of the blows are all there: comic.js writes nothing for one that is missing', () => {
  for (const id of ROSTER_ORDER) assert.ok(T.closers[id]?.length && T.closers[id].every(Boolean), id);
  assert.deepEqual(Object.keys(T.closers).sort(), Object.keys(T.chars).sort()); assert.ok(T.lands.length && T.lands.every(Boolean));
  for (const n of GRADES) assert.ok(T[`combo${n}`], `combo${n}`);
});

test('a button has one name wherever it is written', () => {
  const words = []; (function all(x) { if (typeof x === 'string') words.push(x); else if (x) Object.values(x).forEach(all); })(T);
  for (const w of words) assert.doesNotMatch(w, /\b(COLPO|BOTTA|ALTO|BASSO)\b/, w); // the names of before
});
