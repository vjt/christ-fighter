import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// The scripts that take the pictures out of the log of a run, with a `gh` that gives a log of ours. What is in a log may come from anybody.
const PNG = '89504e470d0a1a0a00', JPG = 'ffd8ffe000';
for (const [script, mark, ext, hex, dir] of [['ci-shots', 'PNG', 'png', PNG, 'presepe-shots'], ['ci-strips', 'JPG', 'jpg', JPG, 'presepe-strips']]) {
  test(`${script}.sh: a name in a log is the name of a file, never a command nor a way out of the directory`, () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-shots-')), data = Buffer.from(hex, 'hex').toString('base64');
    try {
      const names = ['good-1', 'also.good_2', 'x$(touch${IFS}ran)', 'x`touch${IFS}ran`', 'x";touch${IFS}ran;"', '../../out', 'GESÙ'];
      fs.writeFileSync(path.join(tmp, 'log'), names.flatMap((n) => [`===${mark} ${n} BEGIN===`, data, `===${mark} ${n} END===`, 'something else']).map((l) => `2026-01-01T00:00:00Z ${l}\n`).join(''));
      fs.writeFileSync(path.join(tmp, 'gh'), `#!/bin/sh\n[ "$1" = run ] && echo 1 || cat "${tmp}/log"\n`, { mode: 0o755 });
      const r = spawnSync('bash', [path.resolve(`tools/${script}.sh`), '7'], { cwd: tmp, encoding: 'utf8', env: { ...process.env, PATH: `${tmp}:${process.env.PATH}`, TMPDIR: tmp } });
      assert.equal(r.status, 0, r.stderr); assert.equal(r.stderr.match(/left out/g).length, names.length - 2);
      assert.deepEqual(fs.readdirSync(path.join(tmp, dir, '7')).sort(), [`also.good_2.${ext}`, `good-1.${ext}`]); assert.equal(fs.readFileSync(path.join(tmp, dir, '7', `good-1.${ext}`)).toString('hex'), hex);
      assert.deepEqual(fs.readdirSync(tmp).sort(), ['gh', 'log', dir].sort());
    } finally { fs.rmSync(tmp, { recursive: true }); }
  });
}
