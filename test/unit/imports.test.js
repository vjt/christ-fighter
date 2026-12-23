import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { modulesOf } from '../../tools/modules.mjs';

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
  });
}

for (const f of [...files('src').filter((p) => !p.includes('vendor')), ...files('trial')]) {
  test(`imports resolve: ${f}`, () => {
    const src = fs.readFileSync(f, 'utf8');
    const re = /(?:from\s+|import\s*\(\s*)'([^']+)'/g;
    for (const m of src.matchAll(re)) {
      const p = m[1];
      assert.ok(p.startsWith('./') || p.startsWith('../'), `${p} not relative`);
      assert.ok(p.endsWith('.js'), `${p} lacks .js`);
      assert.ok(fs.existsSync(path.resolve(path.dirname(f), p)), `${p} does not exist`);
    }
  });
}

// What a page asks for before it runs, from its first module on (`seen`), and what it may ask for afterwards (`later`).
function graph(entry) {
  const seen = new Set(), later = [], walk = (f) => {
    if (seen.has(f)) return; seen.add(f); const src = fs.readFileSync(f, 'utf8');
    for (const [, p] of src.matchAll(/^(?:import|export)[^'"]*?from\s+'([^']+)'/gm)) walk(path.join(path.dirname(f), p));
    for (const [, p] of src.matchAll(/import\('([^']+)'\)/g)) later.push(path.join(path.dirname(f), p));
  };
  walk(entry); return { seen, later };
}

test('no file of the 3D comes with the page: it is asked for beside it, and only if it is wanted', () => {
  const { seen, later } = graph('src/main.js'); assert.ok(seen.size > 40); assert.deepEqual([...seen].filter((f) => /solid|vendor/.test(f)), []); assert.deepEqual(later.sort(), ['src/app/ending.js', 'src/app/feedback.js', 'src/app/map.js', 'src/app/radio.js', 'src/audio/herald.js', 'src/audio/radio.js', 'src/audio/shouts.js', 'src/audio/speech.js', 'src/data/radio.js', 'src/data/voices.js', 'src/render/figures/solid.js', 'src/render/pose-sheet.js'], 'the poses by a flag, the voices by who is about to fight, the film of the end by the ladder');
  for (const f of ['src/audio/speech.js', 'src/app/radio.js']) assert.deepEqual([...graph(f).seen].filter((g) => !seen.has(g) && !later.includes(g)), [], `what ${f} needs is on the page, or is asked for before it`);
});

test('the tool that names the modules of the page for the deploy names those, all and no other', () => {
  assert.deepEqual(modulesOf('.', 'src/main.js').sort(), [...graph('src/main.js').seen].sort());
});

test('the address of a file of assets/ is made in one place: data/url.js; the models have theirs still', () => {
  const makes = files('src').filter((f) => !f.includes('vendor') && fs.readFileSync(f, 'utf8').includes('import.meta.url'));
  assert.deepEqual(makes.sort(), ['src/data/url.js', 'src/render/figures/solid/models/index.js']);
});
