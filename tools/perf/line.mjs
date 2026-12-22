// The part of tools/perf/line.sh that runs inside the slow line: each page five times, each time by a browser that has nothing of it, on a phone held sideways.
// Prints `PERF line | ...`: first what the line is, measured (a round trip, and the bytes a second of a file of the page), then for each page the middle of the five.
//   node tools/perf/line.mjs <name of the line> <url>...
import { chromium } from '@playwright/test';

const [line, ...pages] = process.argv.slice(2), TIMES = 5;
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const say = (name, data) => console.log(`PERF line | ${line} | ${name} ${JSON.stringify(data)}`);
const round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n, middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

const browser = await chromium.launch();
async function visit(url) {
  const context = await browser.newContext(PHONE), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(url, { waitUntil: 'commit', timeout: 120_000 });
    // In the page, by its own clock: the first picture, the title with its button, and when each kind of file was all here.
    const seen = await page.evaluate(() => new Promise((done) => {
      const wait = () => {
        if (!(window.__sb?.artReady && document.querySelector('#ui [data-main]'))) { requestAnimationFrame(wait); return; }
        const title = performance.now(), [nav] = performance.getEntriesByType('navigation'), files = performance.getEntriesByType('resource');
        const last = (test) => Math.max(0, ...files.filter((f) => test(new URL(f.name).pathname)).map((f) => f.responseEnd));
        done({
          title, firstPicture: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null, page: nav.responseEnd, protocol: nav.nextHopProtocol,
          style: last((p) => p.endsWith('.css')), letters: last((p) => p.endsWith('.woff2')), modules: last((p) => p.endsWith('.js')), files: files.length,
          build: document.querySelector('meta[name="sb-build"]')?.content, named: document.querySelectorAll('link[rel="modulepreload"]').length,
        });
      };
      wait();
    }));
    return { ...seen, errors };
  } finally { await context.close(); }
}

// What the line is: one small file of the first page, and its largest, each by a browser that has neither.
{
  const context = await browser.newContext(PHONE), page = await context.newPage();
  await page.goto(pages[0], { waitUntil: 'load', timeout: 120_000 });
  const got = await page.evaluate(async () => {
    const [nav] = performance.getEntriesByType('navigation'), all = performance.getEntriesByType('resource').filter((f) => f.encodedBodySize > 0 && f.responseEnd > f.responseStart);
    const big = all.sort((a, b) => b.encodedBodySize - a.encodedBodySize)[0];
    return { connect: nav.connectEnd - nav.connectStart, secure: nav.connectEnd - nav.secureConnectionStart, wait: nav.responseStart - nav.requestStart, big: big && { bytes: big.encodedBodySize, ms: big.responseEnd - big.responseStart } };
  });
  say('the line, as the first page saw it', { connectMs: round(got.connect, 0), ofWhichTlsMs: round(got.secure, 0), firstByteMs: round(got.wait, 0), largestFile: got.big && { kB: round(got.big.bytes / 1000, 0), kbitASecond: round((got.big.bytes * 8) / got.big.ms, 0) } });
  await context.close();
}
for (const url of pages) {
  const runs = []; for (let i = 0; i < TIMES; i++) runs.push(await visit(url));
  const of = (key) => runs.map((r) => r[key]).filter((v) => v !== null);
  say(new URL(url).pathname.split('/').pop() || '/', {
    firstPicture: round(middle(of('firstPicture')) / 1000), title: round(middle(of('title')) / 1000), style: round(middle(of('style')) / 1000), letters: round(middle(of('letters')) / 1000), modules: round(middle(of('modules')) / 1000),
    all: { firstPicture: of('firstPicture').map((v) => round(v / 1000)), title: of('title').map((v) => round(v / 1000)) },
    files: runs[0].files, named: runs[0].named, protocol: [...new Set(of('protocol'))], build: runs[0].build, errors: runs.flatMap((r) => r.errors),
  });
}
await browser.close();
