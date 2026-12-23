// next.mjs '<line>' keys=<a>,<b> run=<n> base=<url> mine=<url>: how long a player waits for each opponent of the Scala Santa, over the slow line of tools/perf/line.sh, by a browser
// that has nothing of the game. Two persons on each code: `quick` presses as soon as a page is there, `reader` stays READS ms on each page of the commands and lets the
// road go on by itself. Both win each match after FIGHTS ms of it. Nobody presses the button of the page that waits: what is measured is the wait.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, ...codes } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const READS = 15_000, FIGHTS = 20_000, MATCHES = 3, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function watch() {
  const seen = []; let last = '';
  const look = () => {
    const sb = window.__sb, s = sb?.state, now = [sb?.screen ?? '-', s?.tick > 0 ? 'begun' : 'not begun', (sb?.game?.config?.chars ?? []).join('+'), sb?.solid?.on ? '3D' : 'painted'].join(' ');
    if (now !== last) { last = now; seen.push([Math.round(performance.now()), now]); }
    requestAnimationFrame(look);
  };
  window.__seen = seen; requestAnimationFrame(look);
}
async function person(code, url, who) {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), {
    viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, args: ['--enable-unsafe-swiftshader', `--ignore-certificate-errors-spki-list=${keys}`],
  });
  const page = context.pages()[0] ?? await context.newPage(), files = [], errors = [], presses = []; page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(watch);
  const cdp = await context.newCDPSession(page), asked = new Map(); let clock = null, origin = 0; await cdp.send('Network.enable');
  const wall = (s) => (s + clock) * 1000;
  cdp.on('Network.requestWillBeSent', (e) => { clock ??= e.wallTime - e.timestamp; const f = { name: new URL(e.request.url).pathname.split('/').at(-1), from: wall(e.timestamp), to: null, bytes: 0, how: '' }; asked.set(e.requestId, f); files.push(f); });
  cdp.on('Network.responseReceived', (e) => { const f = asked.get(e.requestId); if (f && e.response.fromDiskCache) f.how = 'from the cache'; });
  cdp.on('Network.requestServedFromCache', (e) => { const f = asked.get(e.requestId); if (f) f.how = 'from the cache'; });
  cdp.on('Network.loadingFinished', (e) => { const f = asked.get(e.requestId); if (f) { f.to = wall(e.timestamp); f.bytes = e.encodedDataLength; } });
  cdp.on('Network.loadingFailed', (e) => { const f = asked.get(e.requestId); if (f) { f.to = wall(e.timestamp); f.how = e.canceled ? 'given up' : `lost ${e.errorText}`; } });
  const now = () => page.evaluate(() => Math.round(performance.now())), press = async (what, where) => { presses.push([await now(), what]); await page.locator(where).first().click(); };
  const main = '#ui [data-main]', matches = [];
  try {
    await page.goto(`${url}#figures=3d,seed=1`, { waitUntil: 'commit', timeout: 120_000 }); origin = await page.evaluate(() => performance.timeOrigin);
    let last = '', since = 0, fought = 0;
    for (const end = Date.now() + 420_000; Date.now() < end && fought < MATCHES; await sleep(40)) {
      const s = await page.evaluate(() => ({ screen: window.__sb?.screen ?? '', tick: window.__sb?.state?.tick ?? 0, main: !!document.querySelector('#ui [data-main]') }));
      if (s.screen !== last) { last = s.screen; since = Date.now(); }
      const stood = Date.now() - since;
      if (s.screen === 'title' && s.main) await press('title', main);
      else if (s.screen === 'film') await page.mouse.click(400, 200);
      else if (s.screen === 'select') await press('the Scala Santa', '#ui button:has-text("SCALA SANTA")');
      else if (s.screen === 'rung' && who === 'quick') await press('the road', '#ui > *');
      else if (s.screen === 'guide' && s.main && (who === 'quick' || stood >= READS)) await press('the commands', main);
      else if (s.screen === 'fight' && s.tick > 0) {
        fought += 1; await sleep(FIGHTS); if (fought === MATCHES) break;
        await page.evaluate(() => { const s = window.__sb.state; s.phase = 'matchEnd'; s.phaseTicks = 119; s.result = { winner: 0, fatality: null, forgiven: false }; });
        await page.waitForFunction(() => window.__sb.screen !== 'fight', null, { timeout: 60_000 }); last = '';
      }
    }
    if (fought < MATCHES) errors.push(`only ${fought} matches`);
  } catch (e) { errors.push(String(e).split('\n')[0]); }
  const seen = await page.evaluate(() => window.__seen).catch(() => []), at = (t) => (t === null ? null : Math.round(t - origin));
  // Each match: from his press on the commands to its first tick, and when each model of it was asked for and here, from that press on.
  const guide = presses.filter(([, what]) => what === 'the commands');
  for (const [pressed] of guide) {
    const first = seen.find(([t, what]) => t > pressed && what.startsWith('fight begun')), page0 = seen.filter(([t, what]) => t <= pressed && what.startsWith('guide')).at(-1);
    if (!first || matches.some((m) => m.tick === first[0])) continue; const names = first[1].split(' ')[2].split('+');
    matches.push({ n: matches.length + 1, tick: first[0], who: names.join('+'), drawn: first[1].split(' ')[3], commandsFor: page0 ? pressed - page0[0] : null, wait: first[0] - pressed });
  }
  console.log(`PERF next | ${line} | run ${run} | ${code} | ${who} ${JSON.stringify({ matches, presses, seen, models: files.filter((f) => f.name.endsWith('.glb')).map((f) => [f.name, at(f.from), at(f.to), Math.round(f.bytes / 1000), f.how].join(' ')), kB: Math.round(files.reduce((n, f) => n + f.bytes, 0) / 1000), errors })}`);
  await context.close();
}
const order = Object.entries(codes); if (run % 2 === 0) order.reverse();
for (const who of ['quick', 'reader']) for (const [code, url] of order) await person(code, url, who);
