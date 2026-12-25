// The part of tools/perf/line.sh that runs inside the slow line: each page five times on a phone held sideways and five times on one held upright, each time by a
// browser that has nothing of it. Prints `PERF line | ...`: first what the line is, measured (the connection, and one file alone), then for each page the middle of the five.
// With WHOLE=1 in the environment, at the end each page once more until it asks for nothing, as it is and in a fight in 3D: what was asked for, and what did not come.
//   node tools/perf/line.mjs <name of the line> <url>...
import { chromium } from '@playwright/test';

const [line, ...pages] = process.argv.slice(2), TIMES = 5;
const HELD = { sideways: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, upright: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const say = (name, data) => console.log(`PERF line | ${line} | ${name} ${JSON.stringify(data)}`);
const round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n, middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

const browser = await chromium.launch();
const phone = async (held) => { const context = await browser.newContext(HELD[held]); await context.addInitScript(() => localStorage.setItem('sb-notice', 'yes')); return context; }; // the notice before the game was accepted
// What does not come: an answer that is no file, or no answer. What the page itself gives up when it is closed is not one of them.
const short = (url) => { const u = new URL(url); return u.pathname + u.hash; };
function watch(page) {
  const lost = [];
  page.on('response', (r) => { if (r.status() >= 400) lost.push(`${r.status()} ${short(r.url())}`); });
  page.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? ''; if (why !== 'net::ERR_ABORTED') lost.push(`${why} ${short(r.url())}`); });
  return lost;
}
// Sideways the page has nothing to show before its script draws, so its first picture is the game's; upright it has its poster and three lines at once.
async function visit(url, held) {
  const context = await phone(held), page = await context.newPage(), errors = [], lost = watch(page);
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(url, { waitUntil: 'commit', timeout: 120_000 });
    // In the page, by its own clock: when the button of the title was there, when its pictures were (sideways; upright the game waits to be turned), and when each kind of file was all here.
    const seen = await page.evaluate((upright) => new Promise((done) => {
      let button = null;
      const wait = () => {
        const now = performance.now(), sb = window.__sb;
        if (button === null && document.querySelector('#ui [data-main]')) button = now;
        if (!(upright ? sb : sb?.artReady && button !== null)) { requestAnimationFrame(wait); return; }
        const [nav] = performance.getEntriesByType('navigation'), files = performance.getEntriesByType('resource'), paint = (name) => performance.getEntriesByName(name)[0]?.startTime ?? null;
        const last = (test) => { const mine = files.filter((f) => test(new URL(f.name).pathname)); return mine.length ? Math.max(...mine.map((f) => f.responseEnd)) : null; };
        done({
          button, title: upright ? null : now, firstPaint: paint('first-paint'), firstPicture: paint('first-contentful-paint'), protocol: nav.nextHopProtocol,
          style: last((p) => p.endsWith('.css')), letters: last((p) => p.endsWith('.woff2')), poster: last((p) => p.includes('poster')), modules: last((p) => p.endsWith('.js')), files: files.length,
          build: document.querySelector('meta[name="sb-build"]')?.content, named: document.querySelectorAll('link[rel="modulepreload"]').length,
        });
      };
      wait();
    }), held === 'upright');
    return { ...seen, errors, lost };
  } finally { await context.close(); }
}

// What the line is: the connection of the first page, and then its largest file once more, alone on the line: asked when the page has all it wants (its sounds come after its
// pictures, and with them on the line the file had a third of it).
{
  const context = await phone('sideways'), page = await context.newPage();
  await page.goto(pages[0], { waitUntil: 'networkidle', timeout: 300_000 });
  const got = await page.evaluate(async () => {
    const [nav] = performance.getEntriesByType('navigation'), [big] = performance.getEntriesByType('resource').sort((a, b) => b.encodedBodySize - a.encodedBodySize);
    const from = performance.now(), bytes = (await (await fetch(big.name, { cache: 'no-store' })).arrayBuffer()).byteLength, alone = performance.getEntriesByName(big.name).at(-1);
    return { tcp: (nav.secureConnectionStart || nav.connectEnd) - nav.connectStart, tls: nav.secureConnectionStart ? nav.connectEnd - nav.secureConnectionStart : 0, bytes, wait: alone.responseStart - alone.requestStart, ms: alone.responseEnd - alone.responseStart, whole: performance.now() - from };
  });
  say('the line, as the first page saw it', { tcpMs: round(got.tcp, 0), tlsMs: round(got.tls, 0), oneFileAlone: { kB: round(got.bytes / 1000, 0), waitMs: round(got.wait, 0), kbitASecond: round((got.bytes * 8) / got.ms, 0), wholeMs: round(got.whole, 0) } });
  await context.close();
}
const KEYS = ['firstPaint', 'firstPicture', 'button', 'title', 'style', 'letters', 'poster', 'modules'];
for (const url of pages) for (const held of Object.keys(HELD)) {
  const runs = []; for (let i = 0; i < TIMES; i++) runs.push(await visit(url, held));
  const of = (key) => runs.map((r) => r[key]).filter((v) => v !== null), seconds = (list) => list.map((v) => round(v / 1000));
  say(`${new URL(url).pathname.split('/').pop() || '/'} | ${held}`, {
    ...Object.fromEntries(KEYS.filter((k) => of(k).length).map((k) => [k, round(middle(of(k)) / 1000)])),
    all: { firstPicture: seconds(of('firstPicture')), button: seconds(of('button')), title: seconds(of('title')) },
    files: runs[0].files, named: runs[0].named, protocol: [...new Set(of('protocol'))], build: [...new Set(runs.map((r) => r.build))], errors: runs.flatMap((r) => r.errors), lost: [...new Set(runs.flatMap((r) => r.lost))],
  });
}
// Each page to its end: the sounds come after the pictures of the title, the model and the place with the fight.
if (process.env.WHOLE) for (const url of pages) for (const hash of ['', '#figures=3d,p1=babbo,p2=babbo,autostart,seed=1']) {
  const context = await phone('sideways'), page = await context.newPage(), errors = [], lost = watch(page); let asked = 0;
  page.on('pageerror', (e) => errors.push(String(e))); page.on('request', () => { asked += 1; });
  try {
    await page.goto(url + hash, { waitUntil: 'networkidle', timeout: 300_000 });
    const seen = await page.evaluate(() => ({ build: document.querySelector('meta[name="sb-build"]')?.content, phase: window.__sb?.state?.phase ?? null, solid: window.__sb?.solid ?? null }));
    say(`whole | ${short(url + hash)}`, { asked, lost, errors, ...seen });
  } catch (e) { say(`whole | ${short(url + hash)}`, { asked, lost, errors, gaveUp: String(e).split('\n')[0] }); } finally { await context.close(); }
}
await browser.close();
