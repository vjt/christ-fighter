// map.mjs '<line>' keys=<a>,<b> run=<n> <code>=<url> ...: the picture of the road and the bodies want the line at the same moment: which comes first, and what does the other lose?
// Each person stays STAYS[n] ms on the title after it is whole, then presses on, at once or after PACE ms on each page; `hurry` takes GIOCA SUBITO when it is there. `bare`: ms for which he saw the road without its picture.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, ...codes } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const SONG = /\/assets\/music\//, READS = 15_000, MATCHES = 1, STAYS = [0, 1000, 2000, 3000, 4000, 6000, 8000, 12_000], PACE = 700, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
async function person(code, url, who, stays, pace) {
  const how = '3D';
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
      const stood = Date.now() - since; if (['select', 'rung', 'guide'].includes(s.screen) && stood < pace) continue;
      if (s.screen === 'title' && s.main) { await page.waitForFunction(() => window.__sb.artReady && window.__sb.state); await sleep(stays); await press('title', main); }
      else if (s.screen === 'film') await page.mouse.click(400, 200);
      else if (s.screen === 'select') await press('the Scala Santa', '#ui button:has-text("SCALA SANTA")');
      else if (s.screen === 'rung') await press('the road', '#ui > *');
      else if (s.screen === 'guide' && s.main) await press('the commands', main);
      else if (s.screen === 'loading' && who === 'hurry' && !presses.some(([, what]) => what === 'painted') && await page.evaluate(() => [...document.querySelectorAll('#ui button')].some((b) => !b.disabled && b.textContent.startsWith('GIOCA SUBITO')))) await press('painted', '#ui button:has-text("GIOCA SUBITO")');
      else if (s.screen === 'fight' && s.tick > 0) {
        fought += 1; await page.waitForFunction(() => window.__marks.tick); for (const by = Date.now() + 60_000; Date.now() < by && !files.some((f) => f.name === 'map.webp' && f.to); await sleep(200)); break;
      }
    }
    if (fought < MATCHES) errors.push(`only ${fought} matches`);
  } catch (e) { errors.push(String(e).split('\n')[0]); }
  const seen = await page.evaluate(() => window.__seen).catch(() => []), at = (t) => (t === null ? null : Math.round(t - origin));
  const marks = await page.evaluate(() => window.__marks).catch(() => ({})), pressed = presses.find(([, what]) => what === 'the commands')?.[0] ?? null, before = files.filter((f) => at(f.from) < (marks.tick ?? 0));
  const kB = (list) => Math.round(list.reduce((n, f) => n + f.bytes, 0) / 1000), saints = /^(babbo|gesu|giuseppe|asinello|bue|madonna)(-alt|-light)?\.webp$/, one = (f) => [f.name, at(f.from), at(f.to), Math.round(f.bytes / 1000), f.how, `[${wants.get(f.id) ?? '-'}]`].join(' ').trim();
  const menu = files.find((f) => f.name === 'menu.m4a' && f.to && !f.how), song = files.find((f) => SONG.test(f.path) && f.name !== 'menu.m4a' && f.to && !f.how);
  const map = files.find((f) => f.name === 'map.webp'), road = seen.find(([, w]) => w.startsWith('rung '))?.[0] ?? null, last = (part) => Math.max(...files.filter((f) => part.test(f.name) && f.to && !f.how).map((f) => at(f.to)), 0) || null;
  console.log(`PERF map | ${line} | run ${run} | ${code} | ${who} stays ${stays} pace ${pace} ${JSON.stringify({ whole: marks.whole, road, mapAsked: map ? at(map.from) : null, mapHere: map ? at(map.to) : null, bare: map?.to && road !== null ? Math.max(0, at(map.to) - road) : null, want: map ? wants.get(map.id) : null, asked: Math.min(...files.filter((f) => /\.glb$/.test(f.name)).map((f) => at(f.from))), models: last(/\.glb$/), painted: last(saints), pressed, tick: marks.tick ?? null, wait: marks.tick && pressed ? marks.tick - pressed : null, hurried: presses.find(([, what]) => what === 'painted')?.[0] ?? null, drawn: seen.find(([, w]) => w.startsWith('fight begun'))?.[1], errors })}`);
  await context.close();
}
const order = Object.entries(codes); if (run % 2 === 0) order.reverse();
for (const pace of [0, PACE]) for (const stays of STAYS) for (const who of ['stays', 'hurry']) for (const [code, url] of order) await person(code, url, who, stays, pace);
