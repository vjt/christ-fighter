import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { FATALITIES } from '../../src/data/fatalities.js';
import { T } from '../../src/data/strings.js';
import { GRADES } from '../../src/render/comic.js';

test('credits are the owner\'s seven lines, exactly', () => {
  assert.equal(T.creditsHeader, 'Riconoscimenti');
  assert.deepEqual(T.credits, [
    'dante alighieri per l’idea',
    'camms per il nome',
    'michele s per l’abilità resurrection',
    'ivoermejo per mezzo gioco: tutte le musiche, la trasfigurazione, la moltiplicazione, i finali, la radio e le barre di street fighter',
    'guly per il rutto atomico',
    'germano per le scoregge umide',
    'matty per l’incoraggiamento',
  ]);
});
test('every fighter the player can meet has a name, a Carisma and its line', () => {
  for (const id of ROSTER_ORDER) for (const k of ['name', 'carisma', 'line']) assert.ok(T.chars[id]?.[k], `${id}.${k}`);
});
test('every finisher has three words and a name', () => {
  for (const { id } of FATALITIES) {
    const { beats, name } = T.fatalities[id];
    assert.equal(beats.length, 3, id); assert.ok(beats.every(Boolean) && name, id);
  }
  assert.deepEqual(Object.keys(T.fatalities).sort(), FATALITIES.map((r) => r.id).sort());
});

test('the words of the blows are all there: comic.js writes nothing for one that is missing', () => {
  for (const id of ROSTER_ORDER) assert.ok(T.closers[id]?.length && T.closers[id].every(Boolean), id);
  assert.deepEqual(Object.keys(T.closers).sort(), [...ROSTER_ORDER].sort()); assert.ok(T.lands.length && T.lands.every(Boolean));
  for (const n of GRADES) assert.ok(T[`combo${n}`], `combo${n}`);
});

test('a button has one name wherever it is written', () => {
  const words = []; (function all(x) { if (typeof x === 'string') words.push(x); else if (x) Object.values(x).forEach(all); })(T);
  for (const w of words) assert.doesNotMatch(w, /\b(COLPO|BOTTA|ALTO|BASSO)\b/, w); // the names of before
});
