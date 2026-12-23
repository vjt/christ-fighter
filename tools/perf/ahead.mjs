// ahead.mjs '<line>' keys=<a>,<b> run=<n> <code>=<url> ...: what the models that come while he is in the menus are worth, and what they cost. Persons with nothing of the game:
//   once    presses as soon as a page is there, on the Scala Santa, two matches          menus   4 s on the title once it is whole, 6 s where the saint is chosen, then at once; two matches
//   reads   at once, but 15 s on the commands, two matches                                hurry   at once, and GIOCA SUBITO as soon as it is there
//   just    his saint is not the first; he presses at once 0.3 s after the film and the music of the title are here, when a model that comes ahead has just begun
//   begun   the same, 0.3 s after the film alone
//   picks   as people do: 3 s where the saint is chosen, takes one who is not lit, and 5 s where the opponent is
//   other   as menus, but then takes two that nobody expected
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, pages, ...codes } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const READS = 15_000, FIGHTS = 20_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function watch() {
  const seen = []; let last = '';
  const look = () => {
    const sb = window.__sb, s = sb?.state, now = [sb?.screen ?? '-', s?.tick > 0 ? 'begun' : 'not begun', (sb?.game?.config?.chars ?? []).join('+'), sb?.solid?.on ? '3D' : 'painted'].join(' ');
    if (now !== last) { last = now; seen.push([Math.round(performance.now()), now]); }
    requestAnimationFrame(look);
  };
  window.__seen = seen; requestAnimationFrame(look);
}
const WHO = { once: {}, picks: { select: 3000, opponent: 5000, matches: 1 }, menus: { title: 4000, select: 6000 }, reads: { guide: 15_000 }, hurry: { matches: 1 }, just: { matches: 1, hash: 'p1=madonna,' }, begun: { matches: 1, hash: 'p1=madonna,' }, other: { title: 4000, select: 6000, matches: 1 } };
async function person(code, url, who) {
  const { matches: MATCHES = 2, hash = '', ...waits } = WHO[who];
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), {
    viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, args: ['--enable-unsafe-swiftshader', `--ignore-certificate-errors-spki-list=${keys}`],
  });
  const page = context.pages()[0] ?? await context.newPage(), files = [], errors = [], presses = []; page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(watch);
  const cdp = await context.newCDPSession(page), asked = new Map(); let clock = null, origin = 0; await cdp.send('Network.enable');
  const wall = (s) => (s + clock) * 1000;
  cdp.on('Network.requestWillBeSent', (e) => { clock ??= e.wallTime - e.timestamp; const f = { name: new URL(e.request.url).pathname.split('/').at(-1), from: wall(e.timestamp), to: null, bytes: 0, how: '' }; asked.set(e.requestId, f); files.push(f); });
  cdp.on('Network.responseReceived', (e) => { const f = asked.get(e.requestId); if (f && e.response.fromDiskCache) f.how = 'from the cache'; });
  cdp.on('Network.requestServedFromCache', (e) => { const f = asked.get(e.requestId); if (f) f.how = 'from the cache'; });
  cdp.on('Network.dataReceived', (e) => { const f = asked.get(e.requestId); if (f) f.came = (f.came ?? 0) + e.encodedDataLength; });
  cdp.on('Network.loadingFinished', (e) => { const f = asked.get(e.requestId); if (f) { f.to = wall(e.timestamp); f.bytes = e.encodedDataLength; } });
  cdp.on('Network.loadingFailed', (e) => { const f = asked.get(e.requestId); if (f) { f.to = wall(e.timestamp); f.how = e.canceled ? 'given up' : `lost ${e.errorText}`; f.bytes = f.came ?? 0; } });
  const now = () => page.evaluate(() => Math.round(performance.now())), press = async (what, where) => { presses.push([await now(), what]); await page.locator(where).first().click(); };
  const main = '#ui [data-main]', matches = [], ends = [], here = (name) => files.find((f) => f.name === name && f.to && !f.how); let whole = null, quiet = 0;
  try {
    await page.goto(`${url}#figures=3d,${hash}seed=1`, { waitUntil: 'commit', timeout: 120_000 }); origin = await page.evaluate(() => performance.timeOrigin);
    let last = '', since = 0, fought = 0;
    for (const end = Date.now() + 420_000; Date.now() < end && fought < MATCHES; await sleep(40)) {
      const s = await page.evaluate(() => ({ screen: window.__sb?.screen ?? '', tick: window.__sb?.state?.tick ?? 0, main: !!document.querySelector('#ui [data-main]') }));
      if (s.screen !== last) { last = s.screen; since = Date.now(); }
      const stood = Date.now() - since;
      if (s.screen === 'title' && s.main) {
        if (waits.title || who === 'just' || who === 'begun') { await page.waitForFunction(() => window.__sb.artReady && window.__sb.state); whole ??= Date.now(); }
        if (who === 'just' || who === 'begun') { if (!here('intro.mp4') || (who === 'just' && !here('menu.m4a'))) continue; quiet ||= Date.now(); if (Date.now() - quiet < 300) continue; } else if (whole && Date.now() - whole < waits.title) continue;
        await press('title', main);
      } else if (s.screen === 'film') await page.mouse.click(400, 200);
      else if (s.screen === 'select' && stood >= (waits.select ?? 0)) {
        if (who === 'other' || who === 'picks') { await page.getByRole('button', { name: 'IL BUE', exact: true }).click(); await press('the duel', '#ui button:has-text("SFIDA")'); } else await press('the Scala Santa', '#ui button:has-text("SCALA SANTA")');
      } else if (s.screen === 'opponent' && stood >= (waits.opponent ?? 0)) { await page.getByRole('button', { name: 'LA MADONNA SERPENTE', exact: true }).click(); await press('the opponent', main); }
      else if (s.screen === 'rung') await press('the road', '#ui > *');
      else if (s.screen === 'guide' && s.main && stood >= (waits.guide ?? 0)) await press('the commands', main);
      else if (s.screen === 'loading' && who === 'hurry' && await page.evaluate(() => [...document.querySelectorAll('#ui button')].some((b) => !b.disabled && b.textContent.startsWith('GIOCA SUBITO')))) await press('painted', '#ui button:has-text("GIOCA SUBITO")');
      else if (s.screen === 'fight' && s.tick > 0) {
        fought += 1; await sleep(FIGHTS); ends.push(await now()); if (fought === MATCHES) break;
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
  const one = (name) => { const f = here(name); return f ? at(f.to) : null; }, song = files.find((f) => /^(stalla|officina|grotta|polo|golgota)/.test(f.name) && f.to && !f.how) ?? files.find((f) => f.name.endsWith('.m4a') && f.bytes > 600_000 && f.name !== 'menu.m4a' && f.to && !f.how);
  const kB = (until) => Math.round(files.filter((f) => f.to && at(f.to) <= until).reduce((n, f) => n + f.bytes, 0) / 1000), whole3d = await page.evaluate(() => window.__sb?.solid ?? null).catch(() => null);
  console.log(`PERF ahead | ${line} | run ${run} | ${code} | ${who} ${JSON.stringify({ matches, ends, hurried: presses.find(([, what]) => what === 'painted')?.[0] ?? null, title: one('title.webp'), film: one('intro.mp4'), menuMusic: one('menu.m4a'), map: one('map.webp'), song: song ? [song.name, at(song.to)] : null, presses, solid: whole3d, models: files.filter((f) => f.name.endsWith('.glb')).map((f) => [f.name.replace('.glb', ''), at(f.from), at(f.to), Math.round(f.bytes / 1000), f.how]), kB: [...matches.map((m) => kB(m.tick)), kB(Infinity)], errors })}`);
  await context.close();
}
if (pages) pages.trim().split(/\s+/).forEach((url, i) => { codes[['live', 'was'][i]] = url; }); // published builds: this one, and the one before
const order = Object.entries(codes); if (run % 2 === 0) order.reverse();
for (const who of pages ? ['menus'] : ['picks', 'just', 'begun', 'menus', 'once', 'hurry', 'other', 'reads']) for (const [code, url] of order) await person(code, url, who);
