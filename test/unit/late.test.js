import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMatch } from '../../src/sim/match.js';
import { createFight } from '../../src/render/fight.js';
import { createLate, HOME, LATE } from '../../src/render/late.js';
import { createLook } from '../../src/render/look.js';

const fileOf = (name) => path.join('src', 'render', `${name}.js`), nameOf = (file) => path.relative(path.join('src', 'render'), file).replace(/\.js$/, ''); // from late.js, which asks for it by that
const needs = (file) => [...fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export)\b[^;'"]*['"](\.[^'"]+)['"]/gm)].map(([, to]) => path.join(path.dirname(file), to));
// A module and all that it cannot start without, as test/unit/weight.test.js counts the first page.
function modules(file, all = new Set()) { if (!all.has(file)) { all.add(file); for (const to of needs(file)) modules(to, all); } return all; }
const behind = (name, all = new Set()) => { if (!all.has(name)) { all.add(name); for (const need of LATE[name]) behind(need, all); } return all; };
const renderer = fs.readFileSync('src/render/renderer.js', 'utf8');

// A file asked for while one that it needs is on its way fails with it, and WebKit does not ask for it again (test/browser/late.shared.js): so the table must know all that each needs.
test('what comes late is not in the first page, and the table has for each file those that it cannot start without and that are not there either: all, and no other', () => {
  const first = modules('src/main.js');
  for (const [name, list] of Object.entries(LATE)) {
    const late = needs(fileOf(name)).filter((file) => !first.has(file));
    assert.ok(!first.has(fileOf(name)), `${name}.js is in the first page`);
    assert.deepEqual(late.filter((file) => nameOf(file).startsWith('..')), [], `${name}.js: beside late.js, or under it`);
    assert.deepEqual([...list].sort(), late.map(nameOf).sort(), `${name}.js`);
  }
});

test('the doors of the renderer are lines of the table, and every line is behind one of them, or is a place, which the door of the places asks for; the things of a fight hold a match, its look and the places do not; the places are asked for when a match is made, its look is not', () => {
  const lines = [...renderer.matchAll(/^ {4}'?([\w/]+)'?: \{ holds: (true|false), (early: true, )?open\(file\) /gm)];
  const doors = new Map(lines.map(([, name, holds]) => [name, holds === 'true'])), early = lines.filter(([, , , soon]) => soon).map(([, name]) => name);
  assert.ok(doors.size >= 3); assert.equal(doors.get('fight'), true); assert.equal(doors.get('look'), false); assert.equal(doors.get('arenas/door'), false);
  assert.deepEqual(early, ['arenas/door']); assert.match(renderer, /if \(DOORS\[name\]\.holds \|\| DOORS\[name\]\.early \|\| at\[name\]\) ask\(name, true\);/);
  const homes = [...new Set(Object.values(HOME))].filter((id) => id !== 'stable').map((id) => `arenas/${id}`); assert.equal(homes.length, 4);
  for (const name of doors.keys()) assert.ok(name in LATE, name);
  assert.deepEqual([...new Set([...doors.keys(), ...homes].flatMap((name) => [...behind(name)]))].sort(), Object.keys(LATE).sort());
});

test('a file is asked for when those that it needs are here; one that does not come fails alone, and with those that waited for it is all that is asked for again', async () => {
  const table = { a: [], b: ['a'], c: ['b'], d: [], door: ['c', 'd'] }, asked = [], away = new Set(['b']);
  const late = createLate(async (name) => { asked.push(name); if (away.has(name)) throw new Error('away'); return { name }; }, table);
  await assert.rejects(late.ask('door'), /away/); assert.deepEqual([...asked].sort(), ['a', 'b', 'd'], 'not c, nor the door'); assert.equal(late.part(['door']), 2 / 5);
  away.clear(); asked.length = 0;
  assert.deepEqual(await late.ask('door'), { name: 'door' }); assert.deepEqual(asked, ['b', 'c', 'door']); assert.equal(late.part(['door']), 1);
  asked.length = 0; await late.ask('door'); await late.ask('c'); assert.deepEqual(asked, [], 'what is here is not asked for twice');
});

test('the bytes of a file that waits for others are brought at once, when it is asked for; one that waits for nobody has its import, and what is here is not brought again', async () => {
  const table = { a: [], b: ['a'], c: ['b'], d: [], door: ['c', 'd'] }, brought = [], started = [], away = new Set(['b']);
  const late = createLate(async (name) => { started.push(name); if (away.has(name)) throw new Error('away'); return { name }; }, table, (name) => brought.push(`${name} with ${started.length} started`));
  const first = late.ask('door'); assert.deepEqual(brought, ['door with 0 started', 'c with 0 started', 'b with 0 started'], 'the whole chain, before any of it has come');
  await assert.rejects(first, /away/); assert.deepEqual(started.sort(), ['a', 'b', 'd'], 'and none is started before those it needs');
  away.clear(); brought.length = 0; await late.ask('door'); assert.deepEqual(brought.map((b) => b.split(' ')[0]), ['door', 'c'], 'b waits for nobody now');
  brought.length = 0; await late.ask('door'); await late.ask('c'); assert.deepEqual(brought, []);
});

test('a scene at rest is asked the same things as a fight, and answers as one that has not begun; a fight without its look, the same as one with it', () => {
  const names = (what) => [...renderer.match(new RegExp(`^const ${what} = \\{ (.*) \\};$`, 'm'))[1].matchAll(/(\w+)(?:\(\) \{\}|: \()/g)].map((m) => m[1]).sort();
  const fight = createFight({ calm: () => false, reach: () => undefined }), state = createMatch({ chars: ['babbo', 'gesu'], seed: 1 });
  assert.deepEqual(names('REST'), Object.keys(fight).sort()); assert.equal(names('REST').length, 9);
  assert.equal(fight.placed(state), state.fighters); assert.deepEqual(fight.held(state, state.fighters).map((f, i) => f === state.fighters[i]), [true, true]);
  assert.deepEqual(names('PLAIN'), Object.keys(createLook({ calm: () => false })).sort()); assert.equal(names('PLAIN').length, 9);
});
