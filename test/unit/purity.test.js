import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
  });
}
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

for (const dir of ['src/sim', 'src/ai', 'src/data']) {
  for (const f of files(dir)) {
    test(`pure: ${f}`, () => {
      const src = strip(fs.readFileSync(f, 'utf8'));
      assert.doesNotMatch(src, /\b(window|document|navigator|performance|Date|setTimeout|setInterval|requestAnimationFrame)\b/);
      assert.doesNotMatch(src, /Math\.(?!floor\b|min\b|max\b|abs\b|imul\b|sign\b)\w+/);
      for (const m of src.matchAll(/from\s+'([^']+)'/g)) {
        assert.doesNotMatch(m[1], /\/(input|render|app)\//);
      }
    });
  }
}
