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

for (const f of [...files('src'), ...files('trial').filter((p) => !p.includes('vendor'))]) {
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
