import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { expect, test as plain } from '@playwright/test';
import { ENDINGS } from '../../src/data/finals.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { mb, WORDS } from '../../src/app/offline.js';
import { WORLD } from '../../src/app/roads.js';
import { HERE } from '../helpers/here.js';
import { press, sb, shot } from './helpers.js';
import { oneMain } from './menus.shared.js';

// To play without a network, in a real browser: the game as steps 1 and 2 of tools/deploy.sh publish it, on a server that can be cut off, be silent, break in the middle and publish another version.
const ENDS = path.resolve('test/browser/film.mp4'), TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', mp4: 'video/mp4', m4a: 'audio/mp4', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', json: 'application/json', txt: 'text/plain; charset=utf-8', vtt: 'text/vtt; charset=utf-8' };
const temp = (name) => { const at = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`)); process.on('exit', () => fs.rmSync(at, { recursive: true, force: true })); return at; };
function publish(dest, build, cwd, voices = 'none') {
  const text = fs.readFileSync('tools/deploy.sh', 'utf8'), steps = text.slice(text.indexOf('# 1. '), text.indexOf('# 3. ')), ends = temp('ends'); for (const id of ROSTER_ORDER) { if (ENDINGS[id].bytes) { fs.cpSync(ENDS, `${ends}/${id}.mp4`); fs.cpSync('test/browser/film.vtt', `${ends}/${id}.vtt`); } fs.writeFileSync(`${ends}/${id}.txt`, `Ha vinto ${id}.\n`); }
  execFileSync('bash', ['--norc', '-euo', 'pipefail', '-c', `${HERE}\n${steps}`], { cwd, stdio: 'pipe', env: { ...process.env, FILM: ENDS, ENDINGS: ends, DEST: dest, RDEST: dest, BUILD: build, SB_REMOTE: 'remote', SB_PUBLIC_URL: 'https://x.y', TRIAL: '', VOICES: voices } });
}
// Three versions, one folder each, as they are on the site after each of them: the second has other words on the title, another song and a voice that only the site has; the third takes the worker away from everybody.
let made = null;
export function versions() {
  if (made) return made; const at = temp('site'), tree = path.join(at, 'tree'); fs.mkdirSync(tree); for (const f of ['src', 'css', 'assets', 'tools', 'index.html', 'sw.js', 'icon.png', 'share.jpg', 'manifest.webmanifest']) fs.cpSync(f, path.join(tree, f), { recursive: true });
  const put = (f, by) => { const file = path.join(tree, f), was = fs.readFileSync(file, 'utf8'), now = by(was); if (now === was) throw new Error(f); fs.writeFileSync(file, now); }, [one, two, three] = ['one', 'two', 'three'].map((d) => path.join(at, d)); fs.mkdirSync(path.join(at, 'voices/germano'), { recursive: true }); fs.cpSync('assets/voices/babbo/babbo_ko.m4a', path.join(at, 'voices/germano/germano_ko.m4a'));
  publish(one, '111111111111', tree); put('src/data/strings.js', (js) => js.replace("title: '", "title: 'NUOVO ")); fs.cpSync('test/browser/loop.m4a', path.join(tree, 'assets/music/menu.m4a')); fs.cpSync(one, two, { recursive: true }); publish(two, '222222222222', tree, path.join(at, 'voices'));
  put('sw.js', (js) => js.replace('const ON = true;', 'const ON = false;')); fs.cpSync(two, three, { recursive: true }); publish(three, '333333333333', tree); return (made = { one, two, three });
}
// `at`: the folder of the site that the game is in; the page says that this is its own address, so it has the board and the letters too. Nothing may be kept by the browser on its own, or what is not in the list would be there all the same; but sw.js comes as Cloudflare sends it.
export async function serve(root, at = '/') {
  const s = {
    root, asked: [], silent: false, breaks: () => false, url: '', scores: null, // `breaks(path)`: the line is cut after a part of it; `scores(req, res)`: a board that is not empty
    async cut() { await new Promise((r) => { server.close(r); server.closeAllConnections(); }); }, async back() { await new Promise((r) => { server.listen(port, '127.0.0.1', r); }); },
    list() { const html = fs.readFileSync(path.join(s.root, 'index.html'), 'utf8'), files = [`b/${/sb-build" content="(\w+)"/.exec(html)[1]}/files.txt`, ...(/sb-voices" content="(.+)\.json"/.exec(html)?.slice(1).map((f) => `${f}.txt`) ?? [])]; return files.flatMap((f) => fs.readFileSync(path.join(s.root, f), 'utf8').trim().split('\n').map((l) => { const [, bytes, file] = l.split(' '); return { bytes: Number(bytes), file }; })); },
  };
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = name.startsWith(at) ? name.slice(at.length) : name; s.asked.push(f); if (s.silent) return;
    if (name === '/scores' && s.scores) { s.scores(req, res); return; } if (name === '/scores') { res.writeHead(200, { 'Content-Type': TYPES.json }); res.end('{"ladder":{},"duel":{}}'); return; } if (name.startsWith('/conta/')) { res.writeHead(204); res.end(); return; }
    const file = path.join(s.root, f || 'index.html'); if (!name.startsWith(at) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end(); return; }
    const read = fs.readFileSync(file), all = f && f !== 'index.html' ? read : Buffer.from(read.toString().replaceAll('https://x.y/', s.url)), [, from = 0, to = ''] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? [], part = all.subarray(Number(from), to ? Number(to) + 1 : undefined);
    res.writeHead(req.headers.range ? 206 : 200, { 'Content-Type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'Content-Length': part.length, 'Cache-Control': f === 'sw.js' ? 'max-age=14400' : 'no-store', 'Accept-Ranges': 'bytes', ...(req.headers.range && { 'Content-Range': `bytes ${from}-${Number(from) + part.length - 1}/${all.length}` }) });
    if (s.breaks(f)) { res.write(part.subarray(0, part.length >> 1), () => setTimeout(() => res.destroy(), 100)); return; } res.end(part);
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); }); const { port } = server.address(); s.url = `http://127.0.0.1:${port}${at}`; s.end = () => { server.close(); server.closeAllConnections(); }; return s;
}

const button = (page, name) => page.getByRole('button', { name, exact: true }), says = (page, what) => expect(page.locator('.offline [role=status]')).toHaveText(WORDS[what], { timeout: 90_000 });
const has = (page) => page.evaluate(async () => ({ workers: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).length })), keeps = (page) => page.evaluate(async () => { const all = []; for (const name of await caches.keys()) for (const { url } of await (await caches.open(name)).keys()) all.push(new URL(url).pathname); return all; });
const buildOf = (page) => page.evaluate(() => window.__sb.version);
// The game as who comes back to it opens it: a page of its own, after the one before is closed. Its `load` is not waited for: in WebKit that waits for the manifest, which a silent server does not give; the game does not. What went wrong in it is in `errors`; that the server does not count the match, has no board, or does not say how the icon is to be made, is none.
export async function visit(context, s, was = null, flags = 'touch,seed=1') {
  await was?.close(); const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('requestfailed', (r) => { if (!/\/(conta|scores)\b/.test(r.url()) && r.url() !== s.url && !r.url().endsWith('.webmanifest') && !r.failure()?.errorText.includes('ABORTED') && !/cancelled/i.test(r.failure()?.errorText)) errors.push(`${r.url()} ${r.failure()?.errorText}`); });
  await page.addInitScript(() => { localStorage.setItem('sb-notice', 'yes'); localStorage.setItem('sb-film', 'seen'); }); await page.goto(`${s.url}#${flags}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__sb?.artReady, null, { timeout: 60_000 }); return Object.assign(page, { errors });
}
export const open = async (page) => { await button(page, 'SENZA RETE').click(); await expect(page.locator('.offline')).toBeVisible(); };
const whole = (s) => s.list().map(({ file }) => `${new URL(s.url).pathname}${file}`);

// `test`: with a context of its own, for a browser that needs one (disk.shared.js).
export function offlineTests(name, at, test = plain) {
  let s = null; const from = async (which) => { s = await serve(versions()[which], at); return s; }; test.afterEach(() => { s?.end(); s = null; }); test.describe.configure({ timeout: 240_000 });

  test(`who does not ask for it has no worker and nothing is kept; who does has all of it, and plays without a network: ${name}`, async ({ context }) => {
    await from('one'); let page = await visit(context, s); await page.waitForFunction(() => window.__sb.map === 'here'); await page.waitForTimeout(1500); expect(await has(page)).toEqual({ workers: 0, caches: 0 }); expect(s.asked.filter((f) => /^sw\.js|files\.txt$|app\/offline/.test(f))).toEqual([]);
    page = await visit(context, s, page); expect(await has(page)).toEqual({ workers: 0, caches: 0 }); await open(page); await says(page, 'none'); const bytes = s.list().reduce((n, f) => n + f.bytes, 0); expect(bytes).toBeGreaterThan(30e6); await expect(button(page, `${WORDS.take} (${mb(bytes)} MB)`)).toBeVisible(); expect(await has(page)).toEqual({ workers: 0, caches: 0 });
    await button(page, `${WORDS.take} (${mb(bytes)} MB)`).click(); await says(page, 'comes'); await expect(page.locator('.offline .far')).toHaveText(new RegExp(` ${WORDS.of} ${mb(bytes)} MB$`)); await says(page, 'ready'); expect((await keeps(page)).sort()).toEqual([...whole(s), new URL(s.url).pathname, `${new URL(s.url).pathname}b/111111111111/files.txt`].sort()); expect(page.errors).toEqual([]);
    await s.cut(); page = await visit(context, s, page, 'touch,seed=1'); expect(await buildOf(page)).toBe('111111111111');
    // every file, as the game asks for it: what comes late, and what only some matches need
    expect(await page.evaluate(async (files) => { const gone = []; for (const { file, bytes: n } of files) { const r = await fetch(file).catch(() => null); if (!r?.ok || (await r.arrayBuffer()).byteLength !== n) gone.push(file); } return gone; }, s.list())).toEqual([]);
    if (await button(page, 'VIDEO').count()) { await button(page, 'VIDEO').click(); await expect.poll(() => page.evaluate(() => document.querySelector('.film video')?.currentTime ?? 0), { timeout: 20_000 }).toBeGreaterThan(0.3); await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__sb.screen === 'title'); } else console.log('OFFLINE', name, 'this browser plays no film');
    await button(page, 'RADIO').click(); await page.locator('.tune').first().click(); await expect(page.locator('.tune[aria-pressed="true"]')).toHaveCount(1); await button(page, 'INDIETRO').click(); await open(page); await says(page, 'ready'); await button(page, 'INDIETRO').click();
    await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 120_000 }); expect(await sb(page, () => window.__sb.solid?.on), 'in 3D').toBe(true);
    const tick = () => sb(page, () => window.__sb.state.tick), t = await tick(); await expect.poll(tick, { timeout: 30_000 }).toBeGreaterThan(t + 60); await shot(page, `offline-fight-${name}`); expect(page.errors).toEqual([]);
    await s.back(); s.silent = true; const since = Date.now(); page = await visit(context, s, page); expect(await buildOf(page)).toBe('111111111111'); expect(Date.now() - since, 'it waits for a silent server, a little').toBeGreaterThan(4900);
  });

  test(`the map without a network: ${name}`, async ({ context }) => {
    await from('one'); await context.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); let page = await visit(context, s); const listed = s.list().map(({ file }) => file);
    await open(page); await says(page, 'none'); await page.locator('.offline [data-main]').click(); await says(page, 'ready'); await s.cut(); page = await visit(context, s, page); await page.waitForFunction(() => window.__sb.map === 'here'); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA');
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); // it does not go on by itself: the large drawing comes after the models, which a slow machine takes its time to read
    await page.waitForFunction(() => document.querySelector('.next .large')?.width > 500, null, { timeout: 60_000 }); await shot(page, `offline-map-${name}`); expect(page.errors).toEqual([]);
    // the parchment, and two drawings of each place: all in the list, and all there
    const stored = fs.readFileSync(path.join(s.root, 'b/111111111111/src/data/stored.js'), 'utf8'), own = [...stored.matchAll(/'assets\/map\/[^']+': '([^']+)'/g)].map(([, to]) => `m/${to}`); expect(own).toHaveLength(1 + 2 * Object.keys(WORLD.places).length); expect(own.filter((f) => !listed.includes(f))).toEqual([]);
    expect(await page.evaluate(async (files) => (await Promise.all(files.map((f) => fetch(f).then((r) => !r.ok, () => true)))).filter(Boolean).length, own), 'gone').toBe(0);
  });

  test(`the title has all its buttons on the screen, and the page of this one all that it says: ${name}`, async ({ context }) => {
    await from('one'); await context.addInitScript(() => { Element.prototype.requestFullscreen = undefined; Object.defineProperty(navigator, 'standalone', { value: false }); }); const page = await visit(context, s), sizes = [[568, 320], [667, 331], [844, 390], [932, 430]];
    const fits = async (what, main) => { for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.waitForTimeout(250); const said = `${what} at ${width}x${height}`; if (main) await oneMain(page, said);
      const { over, all } = await page.locator('#ui .panel').evaluate((p) => ({ over: p.scrollHeight - p.clientHeight, all: [...p.querySelectorAll('h1, p, button, progress')].map((e) => { const { left, top, right, bottom } = e.getBoundingClientRect(); return { says: e.textContent, left, top, right, bottom, size: parseFloat(getComputedStyle(e).fontSize) }; }).filter((b) => b.bottom > b.top) }));
      expect(over, said).toBe(0); for (const b of all) expect(b.left >= 0 && b.top >= 0 && b.right <= width && b.bottom <= height && b.size >= 16, `${said}: ${JSON.stringify(b)}`).toBe(true); await shot(page, `offline-${what}-${width}-${name}`); } };
    for (const b of ['RADIO', 'CATECHISMO', 'COMANDI', 'TABELLONE', 'RICONOSCIMENTI', 'SENZA RETE', 'FEEDBACK']) await expect(button(page, b)).toBeVisible(); await fits('title', true); await open(page); await says(page, 'none'); await fits('none', true); const main = page.locator('.offline [data-main]');
    let n = 0; s.breaks = (f) => /^[bm]\//.test(f) && ++n > 250; await main.click(); await says(page, 'waits'); await s.cut(); await says(page, 'waits'); await fits('waits', true); s.breaks = () => false; await s.back(); await main.click(); await says(page, 'ready'); await fits('ready', false); expect(page.errors.filter((e) => !e.includes(s.url))).toEqual([]);
  });

  test(`a line that breaks in the middle, a page that is closed: it goes on by itself, and nothing comes twice: ${name}`, async ({ context }) => {
    await from('one'); let page = await visit(context, s); await open(page); await says(page, 'none'); let far = 0; s.breaks = (f) => /^[bm]\//.test(f) && ++far > 200; await page.locator('.offline [data-main]').click(); await says(page, 'waits'); await shot(page, `offline-waits-${name}`); const here = await keeps(page); expect(here.length).toBeGreaterThan(100); expect(here).not.toContain(new URL(s.url).pathname);
    await s.cut(); await page.close(); page = await context.newPage(); await expect(page.goto(s.url), 'half of it is no game').rejects.toThrow(); s.breaks = () => false; s.asked.length = 0; await s.back();
    page = await visit(context, s, page); await page.waitForFunction(() => window.__sb.map === 'here'); await open(page); await says(page, 'ready'); const twice = s.asked.filter((f) => f.startsWith('m/') && here.some((h) => h.endsWith(f))); expect(twice).toEqual([]); expect(whole(s).filter((f) => !here.includes(f)).length).toBeGreaterThan(200); expect(page.errors).toEqual([]);
    await s.cut(); page = await visit(context, s, page); expect(await buildOf(page)).toBe('111111111111');
  });

  test(`a new version is there at once with a network, what changed comes by itself, and until it is whole the old one is what one has without: ${name}`, async ({ context }) => {
    await from('one'); let page = await visit(context, s); await open(page); await says(page, 'none'); await page.locator('.offline [data-main]').click(); await says(page, 'ready'); const old = s.list(), title = () => page.locator('#ui h1').textContent();
    s.root = versions().two; s.asked.length = 0; const changed = s.list().filter(({ file }) => file.startsWith('m/') && !old.some((o) => o.file === file)).map(({ file }) => file).sort(); expect(changed.length).toBe(3); s.breaks = (f) => changed.includes(f);
    page = await visit(context, s, page); expect(await buildOf(page)).toBe('222222222222'); expect(await title()).toMatch(/^NUOVO /); await page.waitForFunction(() => window.__sb.map === 'here'); await expect.poll(async () => (await keeps(page)).some((f) => f.includes('/b/222222222222/src/'))).toBe(true); await open(page); await expect(page.locator('.offline [role=status]')).toHaveText(new RegExp(`${WORDS.newer.slice(0, 20)}|${WORDS.waits.slice(0, 20)}`)); await shot(page, `offline-newer-${name}`);
    await s.cut(); page = await visit(context, s, page); expect(await buildOf(page)).toBe('111111111111'); expect(await title()).not.toMatch(/^NUOVO /); await press(page, 'TOCCA PER INIZIARE'); await page.waitForFunction(() => window.__sb.screen === 'select'); expect(page.errors).toEqual([]);
    s.breaks = () => false; s.asked.length = 0; await s.back(); page = await visit(context, s, page); expect(await buildOf(page)).toBe('222222222222'); await page.waitForFunction(() => window.__sb.map === 'here'); await open(page); await says(page, 'ready'); expect([...new Set(s.asked.filter((f) => f.startsWith('m/')))].filter((f) => !changed.includes(f) && old.some((o) => o.file === f)), 'what is the same is not asked for').toEqual([]);
    expect((await keeps(page)).filter((f) => f.includes('111111111111'))).toEqual([]); await s.cut(); page = await visit(context, s, page); expect(await buildOf(page)).toBe('222222222222'); expect(await title()).toMatch(/^NUOVO /); expect(page.errors).toEqual([]);
  });

  test(`it can be thrown away; and one release takes it away from everybody, who plays on: ${name}`, async ({ context }) => {
    await from('one'); let page = await visit(context, s); const take = async () => { await open(page); await says(page, 'none'); await page.locator('.offline [data-main]').click(); await says(page, 'ready'); }, one = { workers: 1, caches: 1 }, none = { workers: 0, caches: 0 };
    await take(); page = await visit(context, s, page); expect(await has(page)).toEqual(one); await open(page); await says(page, 'ready');
    // thrown away on a later page, taken again on the next, and thrown away on that same page
    for (const again of [true, false]) { await button(page, WORDS.away).click(); await says(page, 'none'); s.asked.length = 0; page = await visit(context, s, page); expect(await has(page)).toEqual(none); expect(s.asked).toContain('b/111111111111/src/main.js'); if (again) await take(); }
    await take(); page = await visit(context, s, page); expect(await has(page)).toEqual(one); s.root = versions().three; page = await visit(context, s, page); expect(await buildOf(page)).toBe('333333333333'); await expect(button(page, 'SENZA RETE')).toHaveCount(0); await expect.poll(() => has(page), { timeout: 20_000 }).toEqual(none);
    s.asked.length = 0; page = await visit(context, s, page); expect(s.asked).toContain('b/333333333333/src/main.js'); expect(s.asked).not.toContain('sw.js'); await press(page, 'TOCCA PER INIZIARE'); await page.waitForFunction(() => window.__sb.screen === 'select'); expect(page.errors).toEqual([]);
  });
}
