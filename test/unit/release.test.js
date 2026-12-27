import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createFilm } from '../../src/app/film.js';
import { boot } from '../helpers/dom.js';

// What a release gives to who wants the game on a server of his own. test/release/ plays with it, in real browsers.
const git = (...what) => execFileSync('git', what, { encoding: 'utf8' }).trim(), pack = (...what) => spawnSync('tools/release/pack.sh', what, { encoding: 'utf8' });

test('the game for a server of one\'s own: all that is committed of it, no film, nothing of the site', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'release-')), all = path.join(at, 'christ-fighter'), build = git('rev-parse', '--short=12', 'HEAD'), its = path.join(all, 'web/b', build);
  try {
    const { status, stderr } = pack(at, 'v2026.12.25-1'); assert.equal(status, 0, stderr);
    assert.deepEqual(fs.readdirSync(all).sort(), ['INSTALL.md', 'LICENSE', 'server', 'web']); assert.deepEqual(fs.readdirSync(path.join(all, 'server')), ['scores.mjs']);
    assert.deepEqual(fs.readdirSync(path.join(all, 'web')).sort(), ['b', 'icon.png', 'index.html', 'manifest.webmanifest', 'share.jpg', 'sw.js']); assert.deepEqual(fs.readdirSync(its).sort(), ['assets', 'css', 'files.txt', 'src']);
    const files = fs.readdirSync(its, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(its, path.join(f.parentPath, f.name))).sort();
    assert.deepEqual(files, [...git('ls-tree', '-r', '-z', '--name-only', 'HEAD', 'src', 'css', 'assets').split('\0').filter(Boolean), 'files.txt', 'src/package.json'].sort()); assert.ok(!files.some((f) => f.endsWith('.mp4')));
    const data = (name) => import(path.join(its, `src/data/${name}.js`)); assert.equal((await data('film')).FILM, null); assert.deepEqual((await data('finals')).ENDINGS, {});
    assert.equal(typeof (await import(path.join(its, 'src/sim/judge.js'))).judge, 'function', 'the board plays by it');
    const page = fs.readFileSync(path.join(all, 'web/index.html'), 'utf8'); assert.ok(page.includes(`<meta name="sb-build" content="${build}">`)); assert.ok(page.includes('<meta name="sb-release" content="v2026.12.25-1">')); assert.ok(page.includes('rel="canonical" href="./"'));
    const [, site] = /\*\*Play it: \[([^\]]+)\]/.exec(fs.readFileSync('README.md', 'utf8')); for (const f of [...files.map((f) => path.join(its, f)), path.join(all, 'web/index.html'), path.join(all, 'INSTALL.md')]) assert.ok(!fs.readFileSync(f).includes(site), f);
    assert.notEqual(pack(at, 'v1').status, 0, 'nothing is written over what is there'); for (const bad of [[], [path.join(at, 'x')], [path.join(at, 'x'), 'a"b']]) assert.notEqual(pack(...bad).status, 0); assert.ok(!fs.existsSync(path.join(at, 'x')));
  } finally { fs.rmSync(at, { recursive: true }); }
});
test('a game that has no film does not ask for it, and nothing of it is shown, to who spares his bytes too', async () => {
  await boot({ film: 'plays' });
  for (const spare of [false, true]) {
    const asked = [], film = createFilm({ file: 'intro.mp4', is: null, spare, rate: () => 1e9, bring: (url) => { asked.push(url); return { file: Promise.resolve(null), stop() {} }; } });
    film.wanted(); film.load(); film.touched(); assert.deepEqual([film.can, film.weight, film.due, film.busy, film.rolls(), asked], [false, null, false, false, false, []]); film.leave();
  }
});
