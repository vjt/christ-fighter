import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../../server/scores.mjs';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { lineOf } from '../../tools/files.mjs';
import { modulesOf } from '../../tools/modules.mjs';
import { first, fought } from '../helpers/climb.js';
import { HERE } from '../helpers/here.js';
import { ENDINGS } from '../../src/data/finals.js';

// Steps 1 and 4 of the real script, cut out of the file, on a folder of this machine: nothing is remote.
const part = (from, to) => { const t = fs.readFileSync('tools/deploy.sh', 'utf8'), i = t.indexOf(from); return t.slice(i, t.indexOf(to, i)); };
const STEPS = `${part('leave() {', '# The way back')}\n${part('# 1. ', '# 2. ')}\n${part('OLD=\n', 'echo "DEPLOYED')}`;

// The films of the end, which are not in the repository: the stand-in, once for each who has one; and what is said of everybody.
const FILMS = ROSTER_ORDER.filter((id) => ENDINGS[id].bytes);
const ENDS = fs.mkdtempSync(path.join(os.tmpdir(), 'ends-')); for (const id of FILMS) for (const ext of ['mp4', 'vtt']) fs.cpSync(`test/browser/film.${ext}`, path.join(ENDS, `${id}.${ext}`)); for (const id of ROSTER_ORDER) fs.writeFileSync(path.join(ENDS, `${id}.txt`), `L'ha detto ${id}: «$1».\n`); test.after(() => fs.rmSync(ENDS, { recursive: true }));
const run = (dest, build, trial, cwd = '.', ends = ENDS, more = {}) => { if (cwd !== '.') for (const f of ['tools/film.mjs', 'tools/files.mjs', 'src/app/lines.js', 'src/data/finals.js']) fs.cpSync(f, path.join(cwd, f)); execFileSync('bash', ['-euo', 'pipefail', '-c', `wait_for() { :; }\n${STEPS}`], { cwd, stdio: 'pipe', env: { ...process.env, FILM: path.resolve('test/browser/film.mp4'), ENDINGS: ends, DEST: dest, RDEST: dest, BUILD: build, SB_REMOTE: 'true', TRIAL: trial, VOICES: 'none', ...more } }); };

test('an old build published again is a new one: it is not removed as old', async () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')), left = () => fs.readdirSync(path.join(dest, 'b')).sort();
  const publish = (build) => run(dest, build, '');
  const age = (build, days) => { const t = Date.now() / 1000 - days * 86400; fs.utimesSync(path.join(dest, 'b', build), t, t); };
  try {
    publish('one'); age('one', 3);
    publish('two'); age('two', 2);
    publish('one'); // the way back
    assert.deepEqual(left(), ['one', 'two']);
    assert.equal(typeof (await import(path.join(dest, 'b/one/src/sim/judge.js'))).judge, 'function', 'the server of the board plays by it');
    assert.ok(fs.existsSync(path.join(dest, 'b/one/src/main.js'))); assert.match(fs.readFileSync(path.join(dest, 'b/one/src/data/film.js'), 'utf8'), /^export const FILM = \{ bytes: 94514, seconds: 9\.417 \};$/m); assert.ok(!fs.existsSync(path.join(dest, 'b/one/trial')));
    const [, film] = fs.readFileSync(path.join(dest, 'b/one/src/data/stored.js'), 'utf8').match(/^  'assets\/intro\.mp4': '([0-9a-f]{16}\/film\.mp4)',$/m);
    assert.deepEqual(fs.readFileSync(path.join(dest, 'm', film)), fs.readFileSync('test/browser/film.mp4')); assert.ok(!fs.existsSync(path.join(dest, 'b/one/assets')), 'all of assets/ is beside the builds, the film too');
    age('one', 1.5); publish('three');
    assert.deepEqual(left().filter((build) => fs.existsSync(path.join(dest, 'b', build, 'src/main.js'))), ['one', 'three']); // two was replaced more than a day ago
  } finally { fs.rmSync(dest, { recursive: true }); }
});

test('of a build that goes the rules stay, and nothing else: the board still takes what was played on it; what has only those is no build to the clean-ups after, and is one again when it is published again', async (t) => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-')), at = (...f) => path.join(dest, 'b', ...f), files = (build) => fs.readdirSync(at(build), { recursive: true }).filter((f) => !fs.statSync(at(build, f)).isDirectory()).sort();
  const age = (build, days) => { const when = Date.now() / 1000 - days * 86400; fs.utimesSync(at(build), when, when); }, publish = (build) => run(dest, build, ''), RULES = [...modulesOf('.', 'src/sim/judge.js'), 'src/package.json'].sort();
  t.after(() => fs.rmSync(dest, { recursive: true }));
  publish('one'); const whole = files('one'); assert.ok(whole.length > 2 * RULES.length && whole.includes('files.txt')); age('one', 3); publish('two'); age('two', 2); publish('three');
  assert.deepEqual(files('one'), RULES); for (const f of RULES.filter((f) => f !== 'src/package.json')) assert.deepEqual(fs.readFileSync(at('one', f)), fs.readFileSync(f), f); assert.deepEqual(files('two'), whole, 'it was replaced now'); assert.ok(fs.readdirSync(at('one'), { recursive: true }).every((f) => !fs.statSync(at('one', f)).isDirectory() || fs.readdirSync(at('one', f)).length), 'no folder is empty');
  assert.ok(Math.abs(Date.now() - 3 * 864e5 - fs.statSync(at('one')).mtimeMs) < 6e5, 'its date is that of the build: an older deploy.sh, on the way back, goes by it');
  // a day and a half later. If the date of what is left of `one` were that of the last clean-up, a moment after `three`, nothing would change
  age('three', 1.5); age('one', 1.4); age('two', 3.5); publish('four');
  assert.deepEqual(files('three'), whole, 'replaced now, whatever the date of the rules'); assert.deepEqual([files('two'), files('one')], [RULES, RULES]);
  const s = createServer({ file: path.join(dest, 'scores.json'), builds: at() }); s.listen(0, '127.0.0.1'); await once(s, 'listening'); t.after(() => { s.closeAllConnections(); s.close(); });
  const url = `http://127.0.0.1:${s.address().port}/scores`, { duel, worth } = first((seed) => fought({ saint: 'bue', rival: 'asinello', seed }), ({ state }) => state.result.winner === 0), send = (build) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ build, name: 'Gino', ...duel }) });
  const old = '0123456789ab'; fs.renameSync(at('one'), at(old)); assert.equal((await fetch(`${url}/${old}`)).status, 204); const r = await send(old); assert.equal(r.status, 200); assert.equal((await r.json()).points, worth); assert.equal((await send('ba9876543210')).status, 410);
  // the way back to it; and one whose rules are not all there: nothing of it is touched
  publish('two'); assert.deepEqual(files('two'), whole); age('two', 1.2); age('four', 1.3); age('three', 3); fs.rmSync(at('three', 'src/sim/rng.js')); assert.throws(() => publish('five'), /rng\.js/); assert.deepEqual(files('three'), whole.filter((f) => f !== 'src/sim/rng.js'));
});

test('the page of the two Babbos goes out only when asked for, and never with the mannequin or a draft', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'trial-')), dest = path.join(at, 'out'), put = (f, text) => { fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), text); };
  try {
    for (const f of ['src/main.js', 'src/data/stored.js', 'css/a.css', 'assets/a.webp', 'src/render/figures/solid/scene.js', 'assets/models/babbo.glb', 'trial/index.html', 'trial/babbo-draft.glb', 'trial/mannequin.glb']) put(f, 'x');
    for (const file of ['mannequin.glb', 'babbo-draft.glb']) {
      put('trial/main.js', `const file = '${file}';`);
      assert.throws(() => run(dest, 'one', '1', at), /not the real one/); assert.ok(!fs.existsSync(dest), 'nothing is out');
    }
    put('trial/main.js', 'x'); put('src/render/figures/solid/models/babbo.js', "file: 'babbo-draft.glb'");
    for (const trial of ['1', '']) { assert.throws(() => run(dest, 'one', trial, at), /not the real one/); assert.ok(!fs.existsSync(dest), 'nor by the game'); }
    put('src/render/figures/solid/models/babbo.js', "file: 'babbo.glb'");
    put('trial/main.js', "const file = 'babbo.glb';"); run(dest, 'one', '1', at);
    assert.deepEqual(fs.readdirSync(path.join(dest, 'b/one/trial')).sort(), ['index.html', 'main.js']); assert.ok(!fs.existsSync(path.join(dest, 'b/one/assets/models/babbo.glb')), 'it is beside the builds');
    run(dest, 'two', '', at); assert.ok(!fs.existsSync(path.join(dest, 'b/two/trial')));
  } finally { fs.rmSync(at, { recursive: true }); }
});

test('a model is kept beside the builds, by what is in it: a new build finds the old one, and it goes when no build names it', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'models-')), dest = path.join(at, 'out'), put = (f, text) => { fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), text); };
  const stored = async (build) => (await import(path.join(dest, 'b', build, 'src/data/stored.js'))).STORED, age = (build, days) => { const t = Date.now() / 1000 - days * 86400; fs.utimesSync(path.join(dest, 'b', build), t, t); };
  try {
    for (const f of ['src/main.js', 'css/a.css', 'assets/a.webp', 'src/render/figures/solid/scene.js', 'src/data/stored.js']) put(f, 'x');
    put('assets/models/babbo.glb', 'first'); run(dest, 'one', '', at); run(dest, 'two', '', at); const [one, two] = [await stored('one'), await stored('two')];
    assert.deepEqual(one, two); assert.equal(one.babbo.bytes, 5); assert.match(one.babbo.at, /^[0-9a-f]{16}\/babbo\.glb$/); assert.equal(fs.readFileSync(path.join(dest, 'm', one.babbo.at), 'utf8'), 'first');
    put('assets/models/babbo.glb', 'second'); age('one', 3); age('two', 2); run(dest, 'three', '', at); const three = await stored('three'); assert.notEqual(three.babbo.at, one.babbo.at);
    const models = () => fs.readdirSync(path.join(dest, 'm')).filter((d) => fs.existsSync(path.join(dest, 'm', d, 'babbo.glb')));
    assert.deepEqual(models().length, 2, 'two is still served'); age('two', 3); age('three', 2); run(dest, 'four', '', at);
    assert.deepEqual(models(), [three.babbo.at.split('/')[0]]);
  } finally { fs.rmSync(at, { recursive: true }); }
});

test('every other file of assets/ is kept the same way: a build that changes none asks for none again, and the style is told where they are', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-')), dest = path.join(at, 'out'), put = (f, text) => { fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), text); };
  const kept = async (build) => (await import(path.join(dest, 'b', build, 'src/data/stored.js'))).KEPT, age = (build, days) => { const t = Date.now() / 1000 - days * 86400; fs.utimesSync(path.join(dest, 'b', build), t, t); };
  const style = (build) => fs.readFileSync(path.join(dest, 'b', build, 'css/a.css'), 'utf8'), there = (f) => fs.existsSync(path.join(dest, 'm', f));
  try {
    for (const f of ['src/main.js', 'src/render/figures/solid/scene.js', 'src/data/stored.js', 'assets/models/babbo.glb']) put(f, 'x');
    put('assets/a.webp', 'first'); put('assets/sfx/b.m4a', 'sound'); put('assets/fonts/c.woff2', 'letters'); put('css/a.css', 'a { background: url("../assets/a.webp"); src: url(../assets/fonts/c.woff2) }');
    run(dest, 'one', '', at); run(dest, 'two', '', at); const [one, two] = [await kept('one'), await kept('two')];
    assert.deepEqual(one, two); assert.deepEqual(Object.keys(one), ['assets/a.webp', 'assets/fonts/c.woff2', 'assets/sfx/b.m4a', 'assets/intro.mp4', ...['mp4', 'vtt'].flatMap((ext) => [...FILMS].sort().map((id) => `assets/endings/${id}.${ext}`))], 'the models have their own list; the films are not in the repository, and come last');
    const { 'assets/intro.mp4': film, ...rest } = Object.fromEntries(Object.entries(one).filter(([f]) => !f.startsWith('assets/endings/'))); assert.deepEqual(fs.readFileSync(path.join(dest, 'm', one['assets/endings/bue.mp4'])), fs.readFileSync('test/browser/film.mp4')); assert.match(film, /^[0-9a-f]{16}\/film\.mp4$/); assert.deepEqual(fs.readFileSync(path.join(dest, 'm', film)), fs.readFileSync('test/browser/film.mp4'));
    for (const [file, where] of Object.entries(rest)) { assert.match(where, new RegExp(`^[0-9a-f]{16}/${path.basename(file).replace('.', '\\.')}$`)); assert.deepEqual(fs.readFileSync(path.join(dest, 'm', where)), fs.readFileSync(path.join(at, file))); }
    assert.ok(!fs.existsSync(path.join(dest, 'b/one/assets')));
    assert.equal(style('one'), `a { background: url("../../../m/${one['assets/a.webp']}"); src: url(../../../m/${one['assets/fonts/c.woff2']}) }`);
    put('assets/a.webp', 'second'); age('one', 3); age('two', 2); run(dest, 'three', '', at); const three = await kept('three');
    assert.notEqual(three['assets/a.webp'], one['assets/a.webp']); assert.equal(three['assets/sfx/b.m4a'], one['assets/sfx/b.m4a']); assert.equal(three['assets/intro.mp4'], film); assert.ok(there(one['assets/a.webp']), 'two is still served');
    age('two', 3); age('three', 2); run(dest, 'four', '', at); assert.ok(!there(one['assets/a.webp'])); assert.ok(there(three['assets/a.webp']));
    put('css/a.css', 'a { background: url(../assets/gone.webp) }'); assert.throws(() => run(dest, 'five', '', at), /not there/);
  } finally { fs.rmSync(at, { recursive: true }); }
});

// { width, height } of a picture, from its own bytes: PNG, or JPEG (the first frame header).
function sizeOf(b) {
  if (b.readUInt32BE(0) === 0x89504e47) return { type: 'image/png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  assert.equal(b.readUInt16BE(0), 0xffd8, 'neither PNG nor JPEG');
  let i = 2; while (![0xc0, 0xc1, 0xc2].includes(b[i + 1])) i += 2 + b.readUInt16BE(i + 2);
  return { type: 'image/jpeg', width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
}

test('a link to the game shows its picture: whole addresses, the public one, and what the tags say of the picture is true', () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'page-'));
  try {
    execFileSync('bash', ['-euo', 'pipefail', '-c', `${HERE}\n${part('# 1. ', '# 2. ')}\n${part('# 2. ', '# 3. ')}`], { stdio: 'pipe', env: { ...process.env, FILM: path.resolve('test/browser/film.mp4'), ENDINGS: ENDS, DEST: dest, RDEST: dest, BUILD: '0123456789ab', SB_REMOTE: 'remote', SB_PUBLIC_URL: 'https://x.y', TRIAL: '', VOICES: 'none' } });
    const html = fs.readFileSync(path.join(dest, 'index.html'), 'utf8'), tag = (name) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)">`))?.[1];
    const asked = [...html.matchAll(/<link rel="preload" as="(?:image|font)"[^>]* href="([^"]+)"/g)].map((m) => m[1]), style = fs.readFileSync(path.join(dest, 'b/0123456789ab/css/style.css'), 'utf8');
    assert.equal(asked.length, 3); for (const href of asked) { assert.match(href, /^m\/[0-9a-f]{16}\/[\w.-]+$/); assert.ok(fs.existsSync(path.join(dest, href)), href); assert.ok(style.includes(`url(../../../${href})`) || style.includes(`url("../../../${href}")`), `the style asks for the same ${href}`); }
    assert.match(html, /<link rel="canonical" href="https:\/\/x\.y\/">/); assert.equal(tag('og:url'), 'https://x.y/'); assert.equal(tag('og:image'), 'https://x.y/share.jpg');
    const bytes = fs.readFileSync(path.join(dest, 'share.jpg')); assert.ok(bytes.length < 300_000, `share.jpg: ${bytes.length}`);
    assert.deepEqual(sizeOf(bytes), { type: tag('og:image:type'), width: +tag('og:image:width'), height: +tag('og:image:height') }); assert.deepEqual([tag('og:image:width'), tag('og:image:height')], ['1200', '630']);
    assert.deepEqual(sizeOf(fs.readFileSync(path.join(dest, 'icon.png'))), { type: 'image/png', width: 180, height: 180 }); assert.match(html, /<link rel="apple-touch-icon" href="icon\.png">/);
    assert.equal(tag('robots'), undefined, 'search engines may show it'); assert.match(fs.readFileSync('trial/index.html', 'utf8'), /<meta name="robots" content="noindex, nofollow">/);
    for (const name of ['description', 'og:title', 'og:description', 'og:type', 'og:image:alt', 'twitter:card', 'theme-color']) assert.ok(tag(name), name);
    assert.equal(tag('description'), tag('og:description')); assert.ok(tag('description').length <= 160);
  } finally { fs.rmSync(dest, { recursive: true }); }
});

test('the page names every module it will ask for, after what the first picture needs; with --trial the game is there twice more, served alike: without the names, and as the page is', () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'named-')), read = (f) => fs.readFileSync(path.join(dest, f), 'utf8');
  try {
    execFileSync('bash', ['-euo', 'pipefail', '-c', `${HERE}\n${part('# 1. ', '# 2. ')}\n${part('# 2. ', '# 3. ')}`], { stdio: 'pipe', env: { ...process.env, FILM: path.resolve('test/browser/film.mp4'), ENDINGS: ENDS, DEST: dest, RDEST: dest, BUILD: '0123456789ab', SB_REMOTE: 'remote', SB_PUBLIC_URL: 'https://x.y', TRIAL: '1', VOICES: 'none' } });
    const page = read('index.html'), [plain, named] = ['plain', 'named'].map((f) => read(`b/0123456789ab/trial/${f}.html`)), names = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);
    assert.ok(names.length > 40); assert.equal(new Set(names).size, names.length);
    assert.deepEqual(names.map((n) => n.replace('b/0123456789ab/', '')), modulesOf('.', 'src/main.js')); for (const n of names) assert.ok(fs.existsSync(path.join(dest, n)), n);
    assert.ok(page.indexOf('rel="modulepreload"') > Math.max(page.lastIndexOf('rel="preload"'), page.indexOf('rel="stylesheet"')), 'the style, the letters and the poster are asked for first');
    assert.equal(named.replace('<base href="../../../">\n<meta name="robots" content="noindex, nofollow">\n', ''), page); assert.notEqual(named, page);
    assert.equal(named.replace(/(?:<link rel="modulepreload" href="[^"]+">)+\n/, ''), plain); assert.notEqual(named, plain); assert.ok(!plain.includes('modulepreload'));
  } finally { fs.rmSync(dest, { recursive: true }); }
});

test('the public address must give the build that went out, in a page that browsers ask for again; the old one, whose page only sends there, is neither looked at nor told', () => {
  const text = fs.readFileSync('tools/deploy.sh', 'utf8'), step = `${part('# 3. ', '# 4. ')}\n${text.slice(text.indexOf('echo "DEPLOYED'))}`;
  const moved = 'HTTP/2 301 \r\ncontent-type: text/html\r\nlocation: https://x/\r\n\r\n<h1>301 Moved Permanently</h1>', files = { PICTURE: 'content-type: image/jpeg', SCRIPT: 'content-type: application/javascript' };
  const check = (page, { answers = true, trial = '', ...other } = {}) => execFileSync('bash', ['-euo', 'pipefail', '-c', `curl() { ${answers ? 'case "$*" in *//old/*) printf %s "$MOVED";; *share.jpg) printf %s "$PICTURE";; */b/new/src/main.js) printf %s "$SCRIPT";; *) printf %s "$ANSWER";; esac' : 'return 22'}; }\n${step}`], { stdio: 'pipe', encoding: 'utf8', env: { ...process.env, REAL: '', BUILD: 'new', URL: 'https://old/slug', SB_PUBLIC_URL: 'https://x', SB_PURGE: 'true', TRIAL: trial, MOVED: moved, ANSWER: page, ...files, ...other } });
  const page = (build, cache) => `HTTP/2 200 \r\ncontent-type: text/html\r\n${cache}\r\n\r\n<meta name="sb-build" content="${build}">`, good = page('new', 'cache-control: no-cache');
  assert.equal(check(good), 'DEPLOYED new https://x/\n'); assert.equal(check(page('new', 'Cache-Control: private, no-store')), 'DEPLOYED new https://x/\n');
  assert.equal(check(good, { trial: '1' }), 'DEPLOYED new https://x/\nTRIAL https://x/b/new/trial/ and there plain.html, named.html\n');
  assert.throws(() => check(page('old', 'cache-control: no-cache')), /does not serve build new/);
  assert.throws(() => check(page('new', 'cache-control: max-age=600')), /may be kept/); assert.throws(() => check(page('new', 'x: y')), /may be kept/);
  assert.throws(() => check('', { answers: false }), /does not answer/); assert.throws(() => check(good, { PICTURE: 'content-type: text/html' }), /picture of the previews/);
  assert.throws(() => check(good, { SCRIPT: 'content-type: text/plain' }), /main\.js is not served as JavaScript/);
});

test('without .deploy.env nothing is done, and it says where to take it', () => {
  const at = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'env-'))); fs.mkdirSync(path.join(at, 'tools')); fs.cpSync('tools/deploy.sh', path.join(at, 'tools/deploy.sh')); execFileSync('git', ['init', '-q', at]);
  try { const was = fs.readdirSync(at); assert.throws(() => execFileSync('bash', [path.join(at, 'tools/deploy.sh')], { stdio: 'pipe' }), (e) => e.status === 2 && String(e.stderr) === `no .deploy.env in ${at}, nothing was done. A worktree needs a link to it: ln -s ${at}/.deploy.env ${at}/\n`); assert.deepEqual(fs.readdirSync(at), was); } finally { fs.rmSync(at, { recursive: true }); }
});

test('without all the films of the end nothing goes out; with them the build knows of each how long it is, and where', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'finals-')), dest = path.join(at, 'out'), ends = path.join(at, 'ends'), one = fs.readFileSync('test/browser/film.mp4'); fs.mkdirSync(ends);
  try {
    for (const id of ROSTER_ORDER) if (!FILMS.includes(id)) fs.cpSync(path.join(ENDS, `${id}.txt`), path.join(ends, `${id}.txt`));
    for (const id of FILMS) { assert.throws(() => run(dest, 'one', '', '.', ends), new RegExp(`${id}\\.mp4 is missing`)); assert.ok(!fs.existsSync(dest), 'nothing is out'); fs.writeFileSync(path.join(ends, `${id}.mp4`), one); fs.cpSync('test/browser/film.vtt', path.join(ends, `${id}.vtt`)); if (id === FILMS.at(-1)) { assert.throws(() => run(dest, 'one', '', '.', ends), new RegExp(`${id}\\.txt is missing`)); assert.ok(!fs.existsSync(dest)); } fs.cpSync(path.join(ENDS, `${id}.txt`), path.join(ends, `${id}.txt`)); }
    run(dest, 'one', '', '.', ends); const { ENDINGS: out } = await import(path.join(dest, 'b/one/src/data/finals.js')), { KEPT } = await import(path.join(dest, 'b/one/src/data/stored.js'));
    assert.deepEqual(Object.keys(out), ROSTER_ORDER); for (const id of ROSTER_ORDER) { const says = `L'ha detto ${id}: «$1».`; if (!FILMS.includes(id)) { assert.deepEqual(out[id], { says }); continue; } assert.deepEqual(out[id], { bytes: 94514, seconds: 9.417, says }); assert.equal(KEPT[`assets/endings/${id}.txt`], undefined); assert.match(KEPT[`assets/endings/${id}.mp4`], new RegExp(`^[0-9a-f]{16}/${id}\\.mp4$`)); assert.ok(fs.existsSync(path.join(dest, 'm', KEPT[`assets/endings/${id}.mp4`]))); }
  } finally { fs.rmSync(at, { recursive: true }); }
});

// What a build says that it may ask for, and what is there: the same files.
test('all that a build may ask for is in its list, with what is in it and how much, and nothing else is; the page has the button for it, unless the worker only takes itself away', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'files-')), publish = (dest, cwd = '.', more = {}) => execFileSync('bash', ['-euo', 'pipefail', '-c', `${HERE}\n${part('# 1. ', '# 2. ')}\n${part('# 2. ', '# 3. ')}`], { cwd, stdio: 'pipe', env: { ...process.env, FILM: path.resolve('test/browser/film.mp4'), ENDINGS: ENDS, DEST: dest, RDEST: dest, BUILD: '0123456789ab', SB_REMOTE: 'remote', SB_PUBLIC_URL: 'https://x.y', TRIAL: '', VOICES: some(at), ...more } });
  try {
    const dest = path.join(at, 'out'); publish(dest, '.', { TRIAL: '1' }); const read = (f) => fs.readFileSync(path.join(dest, f)), lines = read('b/0123456789ab/files.txt').toString().trim().split('\n'), voices = listOf(dest, '0123456789ab'), list = read(`m/${voices.at(-1)}`).toString().trim().split('\n');
    for (const line of [...lines, ...list]) { const f = line.split(' ')[2]; assert.equal(line, lineOf(f, read(f))); }
    const all = fs.readdirSync(dest, { recursive: true }).filter((f) => fs.statSync(path.join(dest, f)).isFile()), left = all.filter((f) => ![...lines, ...list].some((line) => line.endsWith(` ${f}`))); assert.equal(new Set(lines).size, lines.length);
    assert.ok(!lines.some((line) => line.includes('/trial/')));
    assert.deepEqual(left.filter((f) => !f.includes('/trial/')).sort(), ['icon.png', 'index.html', 'manifest.webmanifest', 'share.jpg', 'sw.js', ...['files.txt', 'voices', 'src/package.json'].map((f) => `b/0123456789ab/${f}`), `m/${voices.at(-1)}`].sort(), 'what the game does not ask for by such an address');
    assert.deepEqual(read('sw.js'), fs.readFileSync('sw.js')); assert.match(read('index.html').toString(), /^<meta name="sb-offline" content="yes">$/m);
    const off = path.join(at, 'off.js'); fs.writeFileSync(off, fs.readFileSync('sw.js', 'utf8').replace('const ON = true;', 'const ON = false;')); const says = (f) => execFileSync('node', ['tools/files.mjs', '--alone', f], { encoding: 'utf8' }); assert.equal(says(off), ''); assert.match(says('sw.js'), /sb-offline/);
  } finally { fs.rmSync(at, { recursive: true }); }
});

test('if the board has not got the rules of the build, the page does not go out; if it does not answer, it does', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'board-')), text = fs.readFileSync('tools/deploy.sh', 'utf8'), step = text.slice(text.indexOf('KNOWN=$('), text.indexOf('cp manifest.webmanifest'));
  // --norc: without SHLVL, and with a socket to read from as Node gives it, bash takes itself for a remote shell and reads its bashrc, which may have something to say
  const ask = (code) => { fs.writeFileSync(path.join(at, 'index.html.tmp'), 'new'); fs.writeFileSync(path.join(at, 'index.html'), 'old'); const { status, stderr } = spawnSync('bash', ['--norc', '-euo', 'pipefail', '-c', `curl() { [ "\${*: -1}" = https://x/scores/new ] && printf %s ${code}; [ ${code} != 000 ]; }\n${step}`], { encoding: 'utf8', env: { ...process.env, DEST: at, BUILD: 'new', SB_PUBLIC_URL: 'https://x' } }); return [status, stderr, fs.readFileSync(path.join(at, 'index.html'), 'utf8')]; };
  try {
    assert.deepEqual(ask('204'), [0, '', 'new']); assert.deepEqual(ask('410'), [1, 'the board has not got build new: the page is not out\n', 'old']); for (const no of ['404', '502', '000']) assert.deepEqual(ask(no), [0, `WARNING: the board does not answer (${no})\n`, 'new']);
  } finally { fs.rmSync(at, { recursive: true }); }
});

test('the worker of who plays without a network is looked at where it is served before the page goes out, after what somebody on the way has kept is thrown away; if it is not that of this build, the page does not go out', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'worker-')), step = part('cp share.jpg', 'cp manifest.webmanifest'), last = 'the one of the last build', gone = path.join(at, 'gone');
  // what the public address gives for it: `kept`, or that there is nothing, until that address is purged; then `now`, as `type`
  const address = `curl() { local is=$KEPT; [ ! -e "$DEST/gone" ] || is=$NOW; case "$*" in */scores/new) printf 204; return;; esac; [ -n "$is" ] || return 22; case "$*" in *I*/sw.js) echo "content-type: $TYPE";; */sw.js) printf %s "$is";; esac; }\npurge() { [ "$*" = https://x/sw.js ] && touch "$DEST/gone"; }\nSB_PURGE=purge`;
  const go = ({ kept = '', now = fs.readFileSync('sw.js', 'utf8'), type = 'text/javascript' } = {}) => {
    fs.rmSync(gone, { force: true }); fs.writeFileSync(path.join(at, 'index.html.tmp'), 'new'); fs.writeFileSync(path.join(at, 'index.html'), 'old');
    const { status, stderr } = spawnSync('bash', ['--norc', '-euo', 'pipefail', '-c', `${HERE}\n${address}\n${step}`], { encoding: 'utf8', env: { ...process.env, DEST: at, RDEST: at, BUILD: 'new', SB_REMOTE: 'remote', SB_PUBLIC_URL: 'https://x', KEPT: kept, NOW: now, TYPE: type } });
    return [status, stderr, fs.readFileSync(path.join(at, 'index.html'), 'utf8')];
  };
  try {
    assert.deepEqual(go(), [0, '', 'new'], 'the first time: what was kept is that there was nothing'); assert.deepEqual(go({ kept: last }), [0, '', 'new']);
    assert.deepEqual(go({ now: last }), [1, 'the public address does not serve the sw.js of this build: the page is not out\n', 'old']);
    for (const no of [{ now: '' }, { type: 'text/plain' }]) assert.deepEqual(go(no), [1, 'sw.js is not served as JavaScript: the page is not out\n', 'old']);
  } finally { fs.rmSync(at, { recursive: true }); }
});

// The voices that only the site has: two of them, files of the repository by another name.
const some = (at, names = ['ko', 'win']) => { const dir = path.join(at, 'voices-real'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(path.join(dir, 'germano'), { recursive: true }); for (const n of names) fs.cpSync(`assets/voices/babbo/babbo_${n}.m4a`, path.join(dir, `germano/germano_${n}.m4a`)); return dir; };
const purge = (at) => { const f = path.join(at, 'purge'); fs.writeFileSync(f, `#!/bin/sh\nprintf '%s\\n' "$@" >> '${at}/purged'\n`, { mode: 0o755 }); return { SB_PURGE: f, purged: () => (fs.existsSync(path.join(at, 'purged')) ? fs.readFileSync(path.join(at, 'purged'), 'utf8').trim().split('\n').sort() : []) }; };
const listOf = (dest, build) => { const f = path.join(dest, 'b', build, 'voices'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n') : null; };

test('the voices that only the site has go out beside the builds, and the page names their table; without their folder nothing is any different', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'real-')), [bare, full] = ['bare', 'full'].map((d) => path.join(at, d)), BUILD = '0123456789ab';
  const go = (dest, VOICES) => execFileSync('bash', ['-euo', 'pipefail', '-c', `${HERE}\n${part('# 1. ', '# 2. ')}\n${part('# 2. ', '# 3. ')}`], { stdio: 'pipe', env: { ...process.env, FILM: path.resolve('test/browser/film.mp4'), ENDINGS: ENDS, DEST: dest, RDEST: dest, BUILD, SB_REMOTE: 'remote', SB_PUBLIC_URL: 'https://x.y', TRIAL: '', VOICES } });
  const all = (dest) => Object.fromEntries(fs.readdirSync(dest, { recursive: true }).filter((f) => fs.statSync(path.join(dest, f)).isFile()).map((f) => [f, fs.readFileSync(path.join(dest, f)).toString('base64')]));
  try {
    go(bare, path.join(at, 'none')); go(full, some(at)); const [one, two] = [all(bare), all(full)], list = listOf(full, BUILD), text = (f) => Buffer.from(f, 'base64').toString();
    assert.equal(listOf(bare, BUILD), null); assert.equal(list.length, 4); assert.match(list[0], /^[0-9a-f]{16}\/voices\.json$/);
    assert.ok(!text(one['index.html']).includes('sb-voices')); assert.equal(text(two['index.html']).replace(`<meta name="sb-voices" content="m/${list[0]}">\n`, ''), text(one['index.html'])); assert.notEqual(two['index.html'], one['index.html']);
    const { 'index.html': a, ...rest } = one, { 'index.html': b, [`b/${BUILD}/voices`]: c, ...more } = two; for (const f of list) { assert.ok(more[`m/${f}`], f); delete more[`m/${f}`]; } assert.deepEqual(Object.keys(more).sort(), Object.keys(rest).sort()); for (const f of Object.keys(rest)) assert.equal(more[f], rest[f], f);
    go(full, path.join(at, 'none')); assert.equal(listOf(full, BUILD), null, 'the same build, without them'); assert.equal(text(all(full)['index.html']), text(one['index.html']));
    fs.writeFileSync(path.join(some(at), 'germano/germano_ko.m4a'), 'x'); assert.throws(() => go(path.join(at, 'wrong'), path.join(at, 'voices-real')), /germano_ko: no mdhd/); assert.ok(!fs.existsSync(path.join(at, 'wrong')), 'nothing is out');
  } finally { fs.rmSync(at, { recursive: true }); }
});

test('a voice that was thrown away stays as long as a build that has it, and then leaves the cache too, by both names of the site', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'thrown-')), dest = path.join(at, 'out'), { SB_PURGE, purged } = purge(at), there = (f) => fs.existsSync(path.join(dest, 'm', f)), age = (build, days) => { const t = Date.now() / 1000 - days * 86400; fs.utimesSync(path.join(dest, 'b', build), t, t); };
  const go = (build, names) => run(dest, build, '', '.', ENDS, { VOICES: some(at, names), SB_PURGE, URL: 'https://old/slug', SB_PUBLIC_URL: 'https://x' });
  try {
    go('one', ['ko', 'win']); const first = listOf(dest, 'one'); age('one', 3); go('two', ['ko']); const second = listOf(dest, 'two'); assert.deepEqual([first.length, second.length], [4, 3]); assert.ok(first.every(there) && second.every(there)); assert.deepEqual(purged(), []);
    age('two', 2); go('three', ['ko']); const gone = first.filter((f) => !second.includes(f)); assert.equal(gone.length, 3, 'the table, its list, and what was thrown away'); assert.ok(!gone.some(there)); assert.ok(second.every(there));
    assert.deepEqual(purged(), gone.flatMap((f) => [`https://old/slug/m/${f}`, `https://x/m/${f}`]).sort());
  } finally { fs.rmSync(at, { recursive: true }); }
});

test('--made: the voices that only the site has leave the page, the server and the cache, and their folder is put aside; the build stays, and what it has of its own', () => {
  const at = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'made-'))), slug = 'a'.repeat(32), dest = path.join(at, 'site', slug), { SB_PURGE, purged } = purge(at), put = (f, text) => { fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), text); };
  const has = (f) => fs.existsSync(path.join(dest, f)), page = (more) => `<meta name="sb-build" content="new">\n${more}<title>x</title>\n`, table = `${'1'.repeat(16)}/voices.json`, ko = `${'2'.repeat(16)}/germano_ko.m4a`, both = `${'3'.repeat(16)}/germano_win.m4a`, older = `${'4'.repeat(16)}/voices.json`;
  // what the public address gives: what is in the folder, or `kept`, a copy that somebody on the way holds
  put('bin/curl', `#!/bin/bash\nf=\${*: -1}; f=\${f#https://x.y/}; cat '${dest}'/"\${f:-index.html}" 2>/dev/null || { [ -n "\${KEPT:-}" ] && [[ $f == *"$KEPT"* ]]; } || exit 22\n`); fs.chmodSync(path.join(at, 'bin/curl'), 0o755);
  const go = (more = {}) => spawnSync('bash', ['--norc', path.join(at, 'tools/deploy.sh'), '--made'], { encoding: 'utf8', env: { ...process.env, PATH: `${at}/bin:${process.env.PATH}`, ...more } });
  try {
    put('tools/deploy.sh', fs.readFileSync('tools/deploy.sh')); execFileSync('git', ['init', '-q', at]); put('.deploy.env', `SB_SLUG=${slug}\nSB_LOCAL_ROOT='${at}/site'\nSB_URL_ROOT=https://old\nSB_REMOTE='bash -c'\nSB_REMOTE_ROOT='${at}/site'\nSB_PURGE='${SB_PURGE}'\nSB_PUBLIC_URL=https://x.y\n`);
    put('assets/voices-real/germano/germano_ko.m4a', 'x'); for (const f of [table, ko, both, older]) put(`site/${slug}/m/${f}`, 'x'); put(`site/${slug}/index.html`, page(`<meta name="sb-voices" content="m/${table}">\n`));
    put(`site/${slug}/b/new/src/data/stored.js`, `'assets/voices/germano/germano_win.m4a': '${both}'`); put(`site/${slug}/b/new/voices`, `${table}\n${ko}\n${both}\n`); put(`site/${slug}/b/old/voices`, `${older}\n${ko}\n`);
    const held = go({ KEPT: 'germano_ko' }); assert.equal(held.status, 1); assert.match(held.stderr, /still served: m\/2+\/germano_ko\.m4a/); assert.ok(has('b/new/voices'), 'so that it can be done again');
    const { status, stdout, stderr } = go(); assert.equal(status, 0, stderr); assert.match(stdout, /THE MADE VOICES ARE HEARD/); assert.ok(!stdout.includes('http'));
    assert.equal(fs.readFileSync(path.join(dest, 'index.html'), 'utf8'), page('')); assert.deepEqual([table, ko, older, both].map((f) => has(`m/${f}`)), [false, false, false, true], 'one that the build has among the made ones stays'); assert.ok(has('b/new/src/data/stored.js') && !has('b/new/voices') && !has('b/old/voices'));
    assert.deepEqual([...new Set(purged())], ['https://old/' + slug + '/', 'https://old/' + slug + '/index.html', ...[table, ko, older].flatMap((f) => [`https://old/${slug}/m/${f}`, `https://x.y/m/${f}`])].sort());
    const [aside, ...others] = fs.readdirSync(path.join(at, 'assets')); assert.match(aside, /^voices-real\.off-/); assert.deepEqual(others, []); assert.ok(fs.existsSync(path.join(at, 'assets', aside, 'germano/germano_ko.m4a')));
    const again = go(); assert.equal(again.status, 0, again.stderr); assert.match(again.stdout, /: 0 files/);
  } finally { fs.rmSync(at, { recursive: true }); }
});
