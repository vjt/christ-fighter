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

// A file asked for while one that it needs is on its way fails with it, and WebKit does not ask for it again (test/browser/look.shared.js): so not before. And not after, or it is a journey more.
test('the look of a fight is not in the first page, and the renderer asks for each of its files in the journey after the last that it needs, the door last', () => {
  const first = modules('src/main.js'), late = (file) => [...modules(file)].filter((f) => !first.has(f) && f !== file), own = late('src/render/look.js').concat('src/render/look.js');
  const journeys = JSON.parse(renderer.match(/^const LOOK = (\[\[.*\]\]);$/m)[1].replaceAll("'", '"')), at = new Map(journeys.flatMap((names, i) => names.map((name) => [path.join('src', 'render', `${name}.js`), i])));
  assert.ok(own.every((f) => path.dirname(f) === path.join('src', 'render')), `beside renderer.js: ${own}`);
  assert.deepEqual([...at.keys()].sort(), own.sort(), 'all its files, and no other');
  for (const [file, i] of at) assert.equal(i, Math.max(-1, ...late(file).map((f) => at.get(f))) + 1, file);
  assert.deepEqual(journeys.at(-1), ['look']); assert.equal(journeys.length, 3);
});

test('a fight without the look is asked the same things as one with it', () => {
  const plain = renderer.match(/^const PLAIN = \{ (.*) \};$/m)[1], names = [...plain.matchAll(/(\w+)(?:\(\) \{\}|: \()/g)].map((m) => m[1]);
  assert.deepEqual(names.sort(), Object.keys(createLook({ calm: () => false })).sort());
  assert.equal(names.length, 9);
});
