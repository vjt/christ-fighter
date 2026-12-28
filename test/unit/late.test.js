import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMatch } from '../../src/sim/match.js';
import { createFight } from '../../src/render/fight.js';
import { createLate, LATE, PICTURES } from '../../src/render/late.js';
import { createLook } from '../../src/render/look.js';
import { computeView } from '../../src/render/view.js';
import { recorder } from '../helpers/dom.js';

const fileOf = (name) => path.join('src', 'render', `${name}.js`), nameOf = (file) => path.relative(path.join('src', 'render'), file).replace(/\.js$/, ''); // from late.js, which asks for it by that
const needs = (file) => [...fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export)\b[^;'"]*['"](\.[^'"]+)['"]/gm)].map(([, to]) => path.join(path.dirname(file), to));
// A module and all that it cannot start without, as test/unit/weight.test.js counts the first page.
function modules(file, all = new Set()) { if (!all.has(file)) { all.add(file); for (const to of needs(file)) modules(to, all); } return all; }
const behind = (name, all = new Set()) => { if (!all.has(name)) { all.add(name); for (const need of LATE[name]) behind(need, all); } return all; };
const renderer = fs.readFileSync('src/render/renderer.js', 'utf8'), main = fs.readFileSync('src/main.js', 'utf8');

// A file asked for while one that it needs is on its way fails with it, and WebKit does not ask for it again (test/browser/late.shared.js): so the table must know all that each needs.
test('what comes late is not in the first page, and the table has for each file those that it cannot start without and that are not there either: all, and no other', () => {
  const first = modules('src/main.js');
  for (const [name, list] of Object.entries(LATE)) {
    const late = needs(fileOf(name)).filter((file) => !first.has(file));
    assert.ok(!first.has(fileOf(name)), `${name}.js is in the first page`);
    assert.deepEqual([...list].sort(), late.map(nameOf).sort(), `${name}.js`);
  }
});

// Asked for with one import(), a file of it that fails takes with it all those that need it, and WebKit does not ask for them again in that visit: no 3D, and no match for a file that both have.
test('the code of the 3D is asked for by the table, file by file', () => {
  assert.match(renderer, /late\.ask\('figures\/solid'\)/); assert.ok(!/import\('[^']*(solid|vendor)/.test(renderer)); assert.ok(behind('figures/solid').size > 15);
});

test('the doors of the renderer, its own and those of main.js, are lines of the table, and every line is behind one of them, or is a place, which the door of the places asks for, or of the 3D, or is asked for by the page or the player, or is the clothes, which who wears them asks for; the things of a fight, what moves it and who plays it hold a match, its look and the places do not; the places are asked for when a match is made, its look is not', () => {
  const lines = [renderer, main].flatMap((s) => [...s.matchAll(/^ +'?([\w./]+)'?: \{ holds: (true|false), (early: true, )?open\(file\) /gm)]);
  const doors = new Map(lines.map(([, name, holds]) => [name, holds === 'true'])), early = lines.filter(([, , , soon]) => soon).map(([, name]) => name);
  assert.ok(doors.size >= 5); for (const name of ['fight', '../sim/step', '../ai/cpu', '../app/tape']) assert.equal(doors.get(name), true, name); assert.equal(doors.get('look'), false); assert.equal(doors.get('arenas/door'), false);
  assert.deepEqual(early, ['arenas/door']); assert.match(renderer, /if \(DOORS\[name\]\.holds \|\| DOORS\[name\]\.early \|\| at\[name\]\) ask\(name, true\);/);
  const places = Object.keys(PICTURES).map((id) => `arenas/${id}`);
  for (const name of doors.keys()) assert.ok(name in LATE, name);
  // main.js asks for its own pages by their name in `pages`; nobody but the table asks for a file with an import() of his own, but for the poses, which a flag asks for
  const said = [main, fs.readFileSync('src/audio/player.js', 'utf8')].flatMap((s) => [...s.matchAll(/\bask\('([^']+)'\)/g)].map(([, name]) => name)), made = [...main.match(/MAKES = \{\n([\s\S]*?)\n\};/)[1].matchAll(/^ {2}(\w+): /gm)].map(([, name]) => `../app/${name}`);
  assert.deepEqual(said.sort(), ['../app/ending', '../app/map', '../app/wardrobe', '../audio/speech']); assert.deepEqual(made, ['../app/feedback', '../app/lessons', '../app/radio', '../app/offline', '../app/board']);
  assert.deepEqual([...new Set([...doors.keys(), ...places, 'figures/solid', 'dyed', ...said, ...made].flatMap((name) => [...behind(name)]))].sort(), Object.keys(LATE).sort());
});

test('a file is asked for when those that it needs are here; one that does not come fails alone, and with those that waited for it is all that is asked for again', async () => {
  const table = { a: [], b: ['a'], c: ['b'], d: [], door: ['c', 'd'] }, asked = [], away = new Set(['b']);
  const late = createLate(async (name) => { asked.push(name); if (away.has(name)) throw new Error('away'); return { name }; }, table);
  await assert.rejects(late.ask('door'), /away/); assert.deepEqual([...asked].sort(), ['a', 'b', 'd'], 'not c, nor the door'); assert.equal(late.part(['door']), 2 / 5);
  away.clear(); asked.length = 0;
  assert.deepEqual(await late.ask('door'), { name: 'door' }); assert.deepEqual(asked, ['b', 'c', 'door']); assert.equal(late.part(['door']), 1);
  asked.length = 0; await late.ask('door'); await late.ask('c'); assert.deepEqual(asked, [], 'what is here is not asked for twice');
});

test('a file and all that it needs are on their way at once, and each is run when those that it needs have been', async () => {
  const table = { a: [], b: ['a'], door: ['b'] }, asked = [], ran = [], lines = {}, turn = () => new Promise((go) => { setImmediate(go); });
  const late = createLate(async (name) => { ran.push(name); return { name }; }, table, (name) => { asked.push(name); return new Promise((done, lost) => { lines[name] = { done, lost }; }); });
  const door = late.ask('door'); assert.deepEqual([...asked].sort(), ['a', 'b', 'door']);
  lines.door.done(); lines.b.done(); await turn(); assert.deepEqual(ran, []);
  lines.a.lost(new Error('away')); await assert.rejects(door, /away/); assert.deepEqual(ran, []); assert.equal(late.part(['door']), 0);
  asked.length = 0; const again = late.ask('door'); assert.deepEqual([...asked].sort(), ['a', 'b', 'door']); for (const { done } of Object.values(lines)) done(); assert.deepEqual(await again, { name: 'door' }); assert.deepEqual(ran, ['a', 'b', 'door']);
});

test('a scene at rest is asked the same things as a fight, and answers as one that has not begun; a fight without its look, the same as one with it', () => {
  const names = (what) => [...renderer.match(new RegExp(`^const ${what} = \\{ (.*) \\};$`, 'm'))[1].matchAll(/(\w+)(?:\(\) \{\}|: \()/g)].map((m) => m[1]).sort();
  const fight = createFight({ calm: () => false, reach: () => undefined }), state = createMatch({ chars: ['babbo', 'bue'], seed: 1 });
  assert.deepEqual(names('REST'), Object.keys(fight).sort()); assert.equal(names('REST').length, 12);
  assert.equal(fight.placed(state), state.fighters); assert.deepEqual(fight.held(state, state.fighters).map((f, i) => f === state.fighters[i]), [true, true]);
  const look = createLook({ calm: () => false }); assert.deepEqual(names('PLAIN'), Object.keys(look).sort()); assert.equal(names('PLAIN').length, 11);
  // the look may be here before the bodies are: then it is asked to draw a scene with nobody in it
  const drawn = [], ctx = recorder(null, drawn), view = computeView(844, 390); look.behind(ctx, view, state); look.over(ctx, view, state, [], view); look.front(ctx, view, state); assert.deepEqual(drawn.filter(([what]) => /^(fill|stroke|draw)/.test(what)), []);
});
