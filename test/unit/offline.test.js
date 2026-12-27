import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createOffline, mb, WORDS } from '../../src/app/offline.js';
import { boot } from '../helpers/dom.js';
import { HOME, server, shelf } from '../helpers/shelf.js';

const NAME = 'christ-fighter /game/', ONE = { 'src/main.js': 'one main', 'src/a.js': 'the same', 'm/11/babbo.glb': 'a model of Babbo', 'm/22/song.m4a': 'a long, long song' };
const TWO = { 'src/main.js': 'two main', 'src/a.js': 'the same', 'm/11/babbo.glb': 'a model of Babbo', 'm/33/song.m4a': 'another song' };
const weighs = (files) => Object.values(files).reduce((n, f) => n + f.length, 0), named = (build, files) => Object.keys(files).map((f) => (f.startsWith('m/') ? f : `b/${build}/${f}`));
const whole = (build, files, more = []) => ['', `b/${build}/files.txt`, ...named(build, files), ...more].map((f) => HOME + f).sort();
// Until `fn` is so, with time for what comes late, by the real clock also where that of the game is moved by hand: the hash of a file is taken by another thread, and no number of turns says when it is done.
const later = setTimeout, comes = async (what, fn, is = () => '') => { for (let i = 0; !fn(); i++) { if (i > 500) throw new Error(`it never came: ${what}${is()}`); await new Promise((r) => { later(r, 2); }); } };
// Somebody with a browser of his own, `has`, before the server `s`. The clock is moved by hand, or the waits for the net would be waited for. When the test is over, well or not, so is what he brings: it would go on for ever,
// by the real clock, and a file of tests that fails would not come to its end.
function visit(t, s, has = shelf(), more = {}) {
  const said = [], game = createOffline({ get: s.get, store: has.caches, workers: has.workers, home: HOME, changed: () => said.push('changed'), ...more });
  const page = () => { const made = []; const s1 = { className: 'panel', append: (...c) => made.push(...c) }; const go = game.page(s1, { open() {} }); return { go, says: (made.find((e) => e.attrs?.role === 'status') ?? {}).textContent, all: made.flatMap((e) => [e, ...(e.all?.() ?? [])]).map((e) => e.textContent).filter(Boolean), press: (name) => made.flatMap((e) => [e, ...(e.all?.() ?? [])]).find((e) => e.tagName === 'BUTTON' && e.textContent.startsWith(name)).click() }; };
  const until = async (what) => { await comes(`«${WORDS[what]}»`, () => page().says === WORDS[what], () => `, it says «${page().says}»`); return page(); }, away = 'BUTTA TUTTO';
  t.after(() => { if (page().all.includes(away)) page().press(away); });
  return { game, has, page, until, said };
}
const turn = async (n = 5) => { for (let i = 0; i < n; i++) await new Promise((r) => { setImmediate(r); }); };
const begin = async (t) => { await boot(); t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }); t.mock.method(globalThis, 'setTimeout'); };
// Until what is brought has gone to rest `n` times: all that was on its way is here or did not come, and it has told the clock when it asks again. It gives those waits.
const rests = async (n) => { const waits = () => globalThis.setTimeout.mock.calls.map((c) => c.arguments[1]).filter((ms) => ms >= 1000); await comes(`rest number ${n}`, () => waits().length >= n); return waits(); };
// Who has version `build` of these files, all of it.
async function owner(t, s, files = ONE, build = 'one', voices = null) { s.out(build, files, voices); const v = visit(t, s); (await v.until('none')).press('SCARICA'); await v.until('ready'); s.asked.length = 0; v.has.caches.log.length = 0; return v; }

test('who only looks is told how much it is, and nothing is kept; who presses has all of it, and the page of the game is put there last', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); const v = visit(t, s); assert.equal(v.page().says, WORDS.counts); const p = await v.until('none');
  assert.ok(p.all.includes(`SCARICA (${mb(weighs(ONE))} MB)`)); assert.deepEqual([v.has.caches.names(), v.has.workers.asked, s.asked], [[], [], ['', 'b/one/files.txt']]);
  p.press('SCARICA'); assert.deepEqual(v.has.workers.asked, [[`${HOME}sw.js`, { scope: HOME, updateViaCache: 'none' }]], 'the browser may not take the next sw.js out of its own cache'); await v.until('ready');
  assert.deepEqual(v.has.caches.in(NAME), whole('one', ONE)); assert.equal(v.has.caches.log.at(-1), HOME); assert.equal(v.has.caches.text(NAME, `${HOME}b/one/src/main.js`), 'one main'); assert.equal(v.has.caches.text(NAME, HOME), s.files.get(''));
  const kept = await v.has.caches.match(`${HOME}b/one/src/main.js`, { cacheName: NAME }); assert.equal(kept.headers.get('content-type'), 'text/javascript'); assert.equal(kept.headers.get('content-length'), '8');
});
test('a line that breaks: it says so, and goes on from where it was, not from the beginning; the page of the game is not there before all the rest is', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); let broken = 0; s.breaks = (path) => (path === 'm/22/song.m4a' && !broken++ ? 6 : 0);
  const v = visit(t, s); (await v.until('none')).press('SCARICA'); await v.until('waits'); assert.ok(!v.has.caches.in(NAME).includes(HOME)); t.mock.timers.tick(1000); await v.until('ready');
  assert.deepEqual(s.asked.filter((a) => a.startsWith('m/22')), ['m/22/song.m4a', 'm/22/song.m4a from 6']); assert.equal(v.has.caches.text(NAME, `${HOME}m/22/song.m4a`), ONE['m/22/song.m4a']);
});
test('a page that was closed in the middle: at the next visit it goes on by itself, and asks for nothing twice', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); s.refuses = (path) => path === 'm/22/song.m4a'; const first = visit(t, s); (await first.until('none')).press('SCARICA'); await rests(1);
  assert.deepEqual(first.has.caches.in(NAME), whole('one', ONE).filter((u) => u !== HOME && !u.includes('m/22'))); s.refuses = () => false; s.asked.length = 0;
  const next = visit(t, s, first.has); next.game.goOn(); await comes('all of it, though nobody has opened the page', () => first.has.caches.in(NAME).includes(HOME)); await next.until('ready'); assert.deepEqual(s.asked, ['', 'm/22/song.m4a']); assert.deepEqual(first.has.caches.in(NAME), whole('one', ONE));
});
test('a server that has too much to do is asked again a little later, and longer each time that nothing comes', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); s.refuses = (path) => path.startsWith('m/'); const v = visit(t, s); (await v.until('none')).press('SCARICA'); const times = () => s.asked.filter((a) => a.startsWith('m/11')).length;
  assert.deepEqual(await rests(1), [1000]); assert.equal(times(), 1); t.mock.timers.tick(999); await turn(60); assert.equal(times(), 1); t.mock.timers.tick(1); assert.deepEqual(await rests(2), [1000, 2000]); assert.equal(times(), 2);
  t.mock.timers.tick(1999); await turn(60); assert.equal(times(), 2); t.mock.timers.tick(1); assert.deepEqual(await rests(3), [1000, 2000, 4000]); assert.equal(times(), 3);
  assert.equal(v.page().says, WORDS.waits); v.page().press('RIPROVA'); assert.equal((await rests(4)).at(-1), 1000); assert.equal(times(), 4, 'at once, for who does not want to wait'); s.refuses = () => false; t.mock.timers.tick(1000); await v.until('ready');
});
test('a new version: only what changed is asked for, the old one stays whole until the new one is, and then what it does not need goes', async (t) => {
  await begin(t); const s = server(), v = await owner(t, s); s.out('two', TWO); s.refuses = (path) => path === 'm/33/song.m4a';
  const next = visit(t, s, v.has); next.game.goOn(); await rests(1); assert.equal(next.page().says, WORDS.newer); for (const f of whole('one', ONE)) assert.ok(v.has.caches.in(NAME).includes(f), f); assert.match(v.has.caches.text(NAME, HOME), /"one"/);
  s.refuses = () => false; t.mock.timers.tick(1000); await next.until('ready'); assert.deepEqual(v.has.caches.in(NAME), whole('two', TWO)); assert.match(v.has.caches.text(NAME, HOME), /"two"/); assert.equal(v.has.caches.text(NAME, `${HOME}b/two/src/a.js`), 'the same');
  assert.deepEqual([...new Set(s.asked)].sort(), ['', 'b/two/files.txt', 'b/two/src/main.js', 'm/33/song.m4a'], 'not what is here by another address'); const at = v.has.caches.log; assert.equal(at.at(-1), HOME);
});
test('out of a release every file has a new address: what is the same is not asked for again', async (t) => {
  await begin(t); const zip = (song) => ({ 'src/main.js': `main of ${song}`, 'assets/babbo.glb': 'a model of Babbo', 'assets/song.m4a': song }), s = server(), v = await owner(t, s, zip('first')); s.out('two', zip('second'));
  const next = visit(t, s, v.has); next.game.goOn(); await next.until('ready'); assert.deepEqual(s.asked.sort(), ['', 'b/two/assets/song.m4a', 'b/two/files.txt', 'b/two/src/main.js']); assert.deepEqual(v.has.caches.in(NAME), whole('two', zip('second')));
});
test('without a network it says that all is here, and changes nothing; a new version that nobody can bring now is not begun', async (t) => {
  await begin(t); const s = server(), v = await owner(t, s); s.net = false; const next = visit(t, s, v.has); next.game.goOn(); const p = await next.until('ready'); assert.ok(p.all.includes('0,0 MB')); assert.deepEqual(v.has.caches.in(NAME), whole('one', ONE)); assert.deepEqual(v.has.caches.log, []);
});
test('the same version is not asked for again: at a visit only its page is', async (t) => { await begin(t); const s = server(), v = await owner(t, s), next = visit(t, s, v.has); next.game.goOn(); await next.until('ready'); assert.deepEqual(s.asked, ['']); });
test('the voices that only the site has come too, and go as soon as the page does not name them, though the build is the same (deploy.sh --made)', async (t) => {
  await begin(t); const voices = { at: 'm/77', files: { 'm/77/voices.json': '{}', 'm/88/germano_ko.m4a': 'his true voice' } }, s = server(), v = await owner(t, s, ONE, 'one', voices);
  assert.deepEqual(v.has.caches.in(NAME), whole('one', ONE, ['m/77/voices.txt', ...Object.keys(voices.files)])); s.files.set('', s.files.get('').replace(/<meta name="sb-voices".*\n/, ''));
  const next = visit(t, s, v.has); next.game.goOn(); await next.until('ready'); assert.deepEqual(v.has.caches.in(NAME), whole('one', ONE)); assert.deepEqual(s.asked, ['']); assert.ok(!v.has.caches.text(NAME, HOME).includes('sb-voices'));
});
test('what is not what it should be is not kept: it is asked for again, and not from what the browser has', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); const right = s.files.get('b/one/src/main.js'); s.files.set('b/one/src/main.js', '<h1>a page of somebody else</h1>'); const v = visit(t, s); (await v.until('none')).press('SCARICA'); await rests(1);
  assert.ok(!v.has.caches.in(NAME).some((u) => u === HOME || u.endsWith('main.js'))); s.files.set('b/one/src/main.js', right); t.mock.timers.tick(1000); await v.until('ready'); assert.equal(s.asked.at(-1), 'b/one/src/main.js reload');
});
test('no room: it says so, and what was there before is still whole; with more room it goes on', async (t) => {
  await begin(t); const s = server(), v = await owner(t, s); v.has.caches.room = 1; s.out('two', TWO); const next = visit(t, s, v.has); next.game.goOn(); await next.until('full'); for (const f of whole('one', ONE)) assert.ok(v.has.caches.in(NAME).includes(f)); assert.match(v.has.caches.text(NAME, HOME), /"one"/);
  v.has.caches.room = Infinity; next.page().press('RIPROVA'); await next.until('ready'); assert.deepEqual(v.has.caches.in(NAME), whole('two', TWO));
});
test('thrown away: the worker and all that it had are gone, also in the middle, and it can be had again; the worker of the site that the game is in is not touched', async (t) => {
  await begin(t); const s = server(), v = await owner(t, s); v.page().press('BUTTA TUTTO'); await v.until('none'); assert.deepEqual([v.has.caches.names(), v.has.workers.registration], [[], null]);
  s.refuses = (path) => path.startsWith('m/'); v.page().press('SCARICA'); await rests(1); v.page().press('BUTTA TUTTO'); await v.until('none'); s.refuses = () => false; const asked = s.asked.length; t.mock.timers.tick(60_000); await turn(60); assert.equal(s.asked.length, asked, 'nothing goes on'); assert.deepEqual(v.has.caches.names(), []);
  v.page().press('SCARICA'); await v.until('ready');
  const site = shelf(), his = { scope: 'https://x.y/', unregister: () => assert.fail('it is not ours') }; site.workers.registration = his; const other = visit(t, s, site); s.asked.length = 0; await other.game.goOn(); await turn(60); assert.deepEqual(s.asked, [], 'nor taken for ours'); await other.until('none'); assert.deepEqual(site.caches.names(), []);
});
test('a browser that takes no worker: it says so, and nothing is brought', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); const has = shelf(); has.workers.refuses = true; const v = visit(t, s, has); (await v.until('none')).press('SCARICA'); await v.until('cannot'); assert.deepEqual([has.caches.names(), s.asked], [[], ['', 'b/one/files.txt']]);
});
test('a private window whose caches may not be looked at: it says so', async (t) => {
  await begin(t); const s = server(), has = shelf(); s.out('one', ONE); has.caches.match = async () => { throw new DOMException('', 'SecurityError'); }; await visit(t, s, has).until('cannot');
});
test('while a match waits for something of its own nothing is brought', async (t) => {
  await begin(t); const s = server(); s.out('one', ONE); let free = false, looks = 0; const v = visit(t, s, shelf(), { free: () => { looks += 1; return free; } }); (await v.until('none')).press('SCARICA'); await comes('all four wait for the line', () => looks === Object.keys(ONE).length); t.mock.timers.tick(5000); await turn(60); assert.ok(!s.asked.some((a) => /src|m\//.test(a))); free = true; t.mock.timers.tick(250); await v.until('ready');
});

// In the game itself.
const asks = (e) => e.buttons().includes('SENZA RETE');
test('the button is there only where a published page says so and the browser can; without it no worker and no cache is ever asked for', async () => {
  const has = shelf(), touched = []; const seen = (o, name) => new Proxy(o, { get(t2, k) { touched.push(`${name}.${String(k)}`); return Reflect.get(t2, k); } });
  assert.ok(!asks(await boot())); assert.ok(!asks(await boot({ offline: true }))); assert.ok(!asks(await boot({ alone: { caches: has.caches, workers: null }, offline: true }))); assert.ok(!asks(await boot({ alone: { caches: undefined, workers: has.workers }, offline: true })));
  const e = await boot({ alone: { caches: seen(has.caches, 'caches'), workers: seen(has.workers, 'workers') }, offline: true }); assert.ok(asks(e)); await e.map(); await e.settle(); assert.deepEqual([...new Set(touched)], ['workers.controller'], 'only whether he has one');
  const off = await boot({ alone: { caches: has.caches, workers: has.workers } }); assert.ok(!asks(off), 'a page that does not say so');
});
test('on a TV with Batocera, which has workers and caches, there is no button: its page has no pointer, and no other has', async () => {
  const has = shelf(); has.workers.controller = {}; const e = await boot({ alone: has, offline: true, pointer: 'none' }); assert.ok(!asks(e)); await e.map(); await e.settle(); assert.deepEqual(has.caches.names(), []);
  assert.match(fs.readFileSync('tools/batocera/kiosk.py', 'utf8'), /UserStyleSheet\('\* \{ cursor: none !important \}'/); const ours = ['css', 'src'].flatMap((d) => fs.readdirSync(d, { recursive: true }).filter((f) => /\.(css|js)$/.test(f) && !f.includes('vendor')).map((f) => `${d}/${f}`));
  assert.deepEqual(ours.filter((f) => /cursor: *['"]?none|\.cursor = /.test(fs.readFileSync(f, 'utf8'))), [], 'nothing of the game hides it');
});
test('the press opens the page over the title, and Esc closes it; who has the worker already goes on by himself', async (t) => {
  const s = server(); s.out('one', ONE); const get = async (url, how) => (url === 'http://x/' || url.startsWith('http://x/b/') || url.startsWith('http://x/m/') ? s.get(url.replace('http://x/', HOME), how) : { ok: true, text: async () => '' }), has = shelf();
  let last = null; t.after(async () => { const has = (...names) => names.some((n) => last.buttons().includes(n)); if (asks(last)) last.button('SENZA RETE').click(); await last.comes('the page', () => has('BUTTA TUTTO', 'SCARICA (0,0 MB)', 'RIPROVA')); if (has('BUTTA TUTTO')) last.button('BUTTA TUTTO').click(); }); // as in visit()
  const e = last = await boot({ alone: has, offline: true, fetch: get }), says = () => e.ui.children[0].all().map((x) => x.textContent); e.button('SENZA RETE').click(); await e.comes('the page', () => says().includes(WORDS.none));
  e.button('SCARICA (0,0 MB)').click(); await e.comes('all of it', () => says().includes(WORDS.ready)); assert.deepEqual(has.caches.in('christ-fighter /').length, 6); e.key('Escape'); assert.ok(e.buttons().includes('TOCCA PER INIZIARE'));
  has.workers.controller = {}; s.out('two', TWO); const again = last = await boot({ alone: has, offline: true, fetch: get }); await again.map(); await again.comes('the new one', () => /"two"/.test(has.caches.text('christ-fighter /', 'http://x/'))); assert.ok(again.buttons().includes('TOCCA PER INIZIARE'), 'nobody is told');
});
test('its name of the cache is that of the worker', () => { const line = '`christ-fighter ${'; for (const f of ['sw.js', 'src/app/offline.js']) assert.ok(fs.readFileSync(f, 'utf8').includes(line), f); });
