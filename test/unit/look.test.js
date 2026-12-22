import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createLook } from '../../src/render/look.js';

// A module and all that it cannot start without, as test/unit/weight.test.js counts the first page.
function modules(file, all = new Set()) {
  if (all.has(file)) return all;
  all.add(file); for (const [, to] of fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export)\b[^;'"]*['"](\.[^'"]+)['"]/gm)) modules(path.join(path.dirname(file), to), all);
  return all;
}
const renderer = fs.readFileSync('src/render/renderer.js', 'utf8');

test('the look of a fight is not in the first page, and the renderer asks for all its files at once, the door last', () => {
  const first = modules('src/main.js'), own = [...modules('src/render/look.js')].filter((f) => !first.has(f));
  const asked = renderer.match(/^const LOOK = \[(.*)\];$/m)[1].split(', ').map((name) => name.slice(1, -1));
  assert.ok(own.every((f) => path.dirname(f) === path.join('src', 'render')), `beside renderer.js: ${own}`);
  assert.deepEqual([...asked].sort(), own.map((f) => path.basename(f, '.js')).sort(), 'a file it needs and that is not asked for comes one journey later');
  assert.equal(asked.at(-1), 'look'); assert.ok(asked.includes('impact') && asked.includes('loaves') && asked.includes('supers') && asked.includes('words') && asked.includes('comic'));
});

test('a fight without the look is asked the same things as one with it', () => {
  const plain = renderer.match(/^const PLAIN = \{ (.*) \};$/m)[1], names = [...plain.matchAll(/(\w+)(?:\(\) \{\}|: \()/g)].map((m) => m[1]);
  assert.deepEqual(names.sort(), Object.keys(createLook({ calm: () => false })).sort());
  assert.equal(names.length, 9);
});
