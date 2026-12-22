import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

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

test('who plays without the flag asks for nothing of the 3D: no file of it comes with the page', () => {
  const seen = new Set(), later = [], walk = (f) => {
    if (seen.has(f)) return; seen.add(f); const src = fs.readFileSync(f, 'utf8');
    for (const [, p] of src.matchAll(/^(?:import|export)[^'"]*?from\s+'([^']+)'/gm)) walk(path.join(path.dirname(f), p));
    for (const [, p] of src.matchAll(/import\('([^']+)'\)/g)) later.push(path.join(path.dirname(f), p));
  };
  walk('src/main.js'); assert.ok(seen.size > 40); assert.deepEqual([...seen].filter((f) => /solid|vendor|stored/.test(f)), []); assert.deepEqual(later.sort(), ['src/audio/speech.js', 'src/render/figures/solid.js'], 'this one by the flag, that one by who is about to fight');
});
