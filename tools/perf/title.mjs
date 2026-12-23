// first.mjs '<line>' keys=<a>,<b> run=<n> base=<url> mine=<url>: how long who has nothing of the game waits for his first match, over the slow line of tools/perf/line.sh.
// Four persons on each code: `quick` presses as soon as a page is there, `reader` stays READS ms on the page of the commands; each with the saints in 3D and painted.
// Nobody presses the button of the page that waits. ms from the start of the page: the first button, the title whole, the first tick, the first piece of music here.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, ...codes } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const SONG = /\/assets\/music\//, READS = 15_000, MATCHES = 1, MUSIC = 90_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function watch() {
  const seen = [], marks = {}, sheets = []; let last = ''; const mark = (name, is) => { if (is && !(name in marks)) marks[name] = Math.round(performance.now()); };
  const make = document.createElement; document.createElement = function (what, ...rest) { const x = make.call(this, what, ...rest); if (what === 'canvas') sheets.push(x); return x; };
  const copies = () => Math.round(sheets.filter((c) => !c.isConnected && c.width * c.height > 250_000).reduce((n, c) => n + c.width * c.height * 4, 0) / 1e5) / 10; // MB
  window.__marks = marks;
  const look = () => {
    const sb = window.__sb, s = sb?.state, now = [sb?.screen ?? '-', s?.tick > 0 ? 'begun' : 'not begun', (sb?.game?.config?.chars ?? []).join('+'), sb?.solid?.on ? '3D' : 'painted'].join(' ');
    mark('button', document.querySelector('#ui [data-main]')); mark('whole', sb?.artReady); if (s?.tick > 0) { if (!marks.tick) marks.copiesMB = copies(); mark('tick', true); }
    if (now !== last) { last = now; seen.push([Math.round(performance.now()), now]); }
    requestAnimationFrame(look);
  };
  window.__seen = seen; requestAnimationFrame(look);
}
async function person(code, url, who, how) {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), {
    viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, args: ['--enable-unsafe-swiftshader', `--ignore-certificate-errors-spki-list=${keys}`],
  });
  const page = context.pages()[0] ?? await context.newPage(), files = [], errors = [], presses = []; page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(watch);
  const cdp = await context.newCDPSession(page), asked = new Map(); let clock = null, origin = 0; await cdp.send('Network.enable');
  const wall = (s) => (s + clock) * 1000;
  cdp.on('Network.requestWillBeSent', (e) => { clock ??= e.wallTime - e.timestamp; const f = { path: new URL(e.request.url).pathname, name: new URL(e.request.url).pathname.split('/').at(-1), from: wall(e.timestamp), to: null, bytes: 0, how: '', id: e.requestId }; asked.set(e.requestId, f); files.push(f); });
  const wants = new Map(); cdp.on('Network.requestWillBeSentExtraInfo', (e) => { const p = Object.entries(e.headers).find(([k]) => k.toLowerCase() === 'priority')?.[1]; if (p) wants.set(e.requestId, p.replace(', i', '')); });
  cdp.on('Network.responseReceived', (e) => { const f = asked.get(e.requestId); if (f && e.response.fromDiskCache) f.how = 'from the cache'; });
  cdp.on('Network.requestServedFromCache', (e) => { const f = asked.get(e.requestId); if (f) f.how = 'from the cache'; });
  cdp.on('Network.dataReceived', (e) => { const f = asked.get(e.requestId); if (f) f.came = (f.came ?? 0) + e.encodedDataLength; }); // of one that is given up too
  cdp.on('Network.loadingFinished', (e) => { const f = asked.get(e.requestId); if (f) { f.to = wall(e.timestamp); f.bytes = e.encodedDataLength; } });
  cdp.on('Network.loadingFailed', (e) => { const f = asked.get(e.requestId); if (f) { f.to = wall(e.timestamp); f.how = e.canceled ? 'given up' : `lost ${e.errorText}`; f.bytes = f.came ?? 0; } });
  const now = () => page.evaluate(() => Math.round(performance.now())), press = async (what, where) => { presses.push([await now(), what]); await page.locator(where).first().click(); };
  const main = '#ui [data-main]', matches = [];
  try {
    await page.goto(`${url}#${how === '3D' ? 'figures=3d,' : ''}seed=1`, { waitUntil: 'commit', timeout: 120_000 }); origin = await page.evaluate(() => performance.timeOrigin);
    let last = '', since = 0, fought = 0;
    for (const end = Date.now() + 420_000; Date.now() < end && fought < MATCHES; await sleep(40)) {
      const s = await page.evaluate(() => ({ screen: window.__sb?.screen ?? '', tick: window.__sb?.state?.tick ?? 0, main: !!document.querySelector('#ui [data-main]') }));
      if (s.screen !== last) { last = s.screen; since = Date.now(); }
      const stood = Date.now() - since;
      if (s.screen === 'title' && s.main) { if (who !== 'quick') await page.waitForFunction(() => window.__sb.artReady && window.__sb.state); await press('title', main); }
      else if (s.screen === 'film') await page.mouse.click(400, 200);
      else if (s.screen === 'select') await press('the Scala Santa', '#ui button:has-text("SCALA SANTA")');
      else if (s.screen === 'rung' && who !== 'reader') await press('the road', '#ui > *');
      else if (s.screen === 'guide' && s.main && (who !== 'reader' || stood >= READS)) await press('the commands', main);
      else if (s.screen === 'loading' && who === 'hurry' && !presses.some(([, what]) => what === 'painted') && await page.evaluate(() => [...document.querySelectorAll('#ui button')].some((b) => !b.disabled && b.textContent.startsWith('GIOCA SUBITO')))) await press('painted', '#ui button:has-text("GIOCA SUBITO")');
      else if (s.screen === 'fight' && s.tick > 0) {
        fought += 1; await page.waitForFunction(() => window.__marks.tick); for (const by = Date.now() + MUSIC; Date.now() < by && !(files.some((f) => f.name !== 'menu.m4a' && SONG.test(f.path) && f.to) && files.filter((f) => f.name.endsWith('.glb') && f.to && !f.how).length >= 2); await sleep(200)); break;
      }
    }
    if (fought < MATCHES) errors.push(`only ${fought} matches`);
  } catch (e) { errors.push(String(e).split('\n')[0]); }
  const seen = await page.evaluate(() => window.__seen).catch(() => []), at = (t) => (t === null ? null : Math.round(t - origin));
  const marks = await page.evaluate(() => window.__marks).catch(() => ({})), pressed = presses.find(([, what]) => what === 'the commands')?.[0] ?? null, before = files.filter((f) => at(f.from) < (marks.tick ?? 0));
  const kB = (list) => Math.round(list.reduce((n, f) => n + f.bytes, 0) / 1000), saints = /^(babbo|gesu|giuseppe|asinello|bue|madonna)(-alt|-light)?\.webp$/, one = (f) => [f.name, at(f.from), at(f.to), Math.round(f.bytes / 1000), f.how, `[${wants.get(f.id) ?? '-'}]`].join(' ').trim();
  const menu = files.find((f) => f.name === 'menu.m4a' && f.to && !f.how), song = files.find((f) => SONG.test(f.path) && f.name !== 'menu.m4a' && f.to && !f.how);
  const kinds = {}; for (const f of files) { const k = `${f.name.split('.').at(-1)} ${wants.get(f.id) ?? '-'}`; (kinds[k] ??= []).push(f.name); } console.log(`PERF kinds | ${line} | run ${run} | ${code} | ${who} ${JSON.stringify(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, [v.length, ...new Set(v)].slice(0, 12)])))}`);
  console.log(`PERF first | ${line} | run ${run} | ${code} | ${who} ${how} ${JSON.stringify({ ...marks, pressed, wait: marks.tick && pressed ? marks.tick - pressed : null, hurried: presses.find(([, what]) => what === 'painted')?.[0] ?? null, menuMusic: menu ? at(menu.to) : null, fightMusic: song ? at(song.to) : null, drawn: seen.find(([, w]) => w.startsWith('fight begun'))?.[1], kB: kB(before), painted: kB(before.filter((f) => saints.test(f.name))), files: files.filter((f) => f.bytes >= 40_000 || saints.test(f.name) || SONG.test(f.path) || ['fight.js', 'title.webp', 'solid.js', 'scene.js'].includes(f.name)).map(one), voices: kB(before.filter((f) => f.path.includes('/voices/'))), song: kB(before.filter((f) => SONG.test(f.path))), errors })}`);
  await context.close();
}
const order = Object.entries(codes); if (run % 2 === 0) order.reverse();
for (const how of ['3D']) for (const who of ['quick', 'stays', 'hurry']) for (const [code, url] of order) await person(code, url, who, how);
