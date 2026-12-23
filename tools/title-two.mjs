// When the title is there, in two trees of the game, on one machine, one after the other, round after round: so that the machine is the same for both.
//   node title-two.mjs <before root> <after root> [rounds]
// A new browser profile every time (nothing kept), the film seen. `TITLE <tree> | <case> | round <n> <json>` for each visit, then `TITLE-MIDDLE` with the median of each mark.
// The marks, in ms from the start of the navigation: `script` (the game runs), `page` (a page of the game is in the document), `title` (the title stands, its button
// is there), `pictures` (the art of the title is all here: what perf's `title()` waits for), and the browser's own first paints.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const [before, after, rounds = '5'] = process.argv.slice(2);
const { serve } = await import(pathToFileURL(path.resolve(after, 'tools/perf/serve.mjs')).href);
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, FILM = 1410460;
// [name, Mbit/s down (0: no limit), ms each request waits, times slower the processor]
const CASES = [['no limit', 0, 0, 1], ['no limit, 4x slower processor', 0, 0, 4], ['4 Mbit', 4, 100, 1], ['1.6 Mbit', 1.6, 150, 1], ['1.6 Mbit, 4x slower processor', 1.6, 150, 4]];

function marks() {
  const M = {}; window.__marks = M;
  const mark = (k) => { if (!(k in M)) M[k] = Math.round(performance.now()); };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) M[e.name] ??= Math.round(e.startTime); }).observe({ type: 'paint', buffered: true }); } catch { /* not in this browser */ }
  const look = () => {
    const sb = window.__sb;
    if (document.querySelector('#ui section')) mark('page');
    if (sb) { mark('script'); if (sb.screen === 'title' && document.querySelector('#ui [data-main]')) mark('title'); if (sb.artReady) mark('pictures'); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-certificate-errors'] });
const trees = { before: await serve(before, { film: FILM }), after: await serve(after, { film: FILM }) }, all = {};
for (let round = 1; round <= Number(rounds); round++) for (const [what, mbit, latency, cpu] of CASES) for (const tree of round % 2 ? ['before', 'after'] : ['after', 'before']) {
  const context = await browser.newContext({ ...PHONE, ignoreHTTPSErrors: true }); context.setDefaultTimeout(180_000);
  await context.addInitScript(() => localStorage.setItem('sb-film', 'seen')); await context.addInitScript(marks);
  const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  let bytes = 0, requests = 0; await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; requests += 1; });
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.goto(`${trees[tree].url}blank`); // the same process as the game will have
  if (mbit) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 750e3 / 8 });
  await page.goto(`${trees[tree].url}#seed=3`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__sb?.artReady && document.querySelector('#ui [data-main]'));
  const m = await page.evaluate(() => window.__marks), atTitle = { requests, kB: Math.round(bytes / 100) / 10 };
  console.log(`TITLE ${tree} | ${what} | round ${round} ${JSON.stringify({ ...m, ...atTitle, errors })}`);
  ((all[what] ??= {})[tree] ??= []).push({ ...m, ...atTitle });
  await context.close();
}
const middle = (list) => { const s = list.filter((v) => v !== undefined).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
for (const [what, by] of Object.entries(all)) for (const tree of ['before', 'after']) {
  const keys = [...new Set(by[tree].flatMap((m) => Object.keys(m)))];
  console.log(`TITLE-MIDDLE ${tree} | ${what} ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, middle(by[tree].map((m) => m[k]))])))} all pictures: ${JSON.stringify(by[tree].map((m) => m.pictures))} all title: ${JSON.stringify(by[tree].map((m) => m.title))}`);
}
await browser.close(); for (const s of Object.values(trees)) await s.close();
