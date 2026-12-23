// infight.mjs '<line>' keys=<a>,<b> run=<n> base=<url> mine=<url>: the frames of the first fight of the Scala Santa, over the slow line, while something comes and while nothing does.
// The same fight on each code: the same seed, and nobody touches it. The chip draws no triangle (as in measure.mjs), so the frames are 60 a second and what is seen is the main thread.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, ...codes } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const TICKS = 1500, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function watch() {
  const G = WebGL2RenderingContext.prototype; for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[name] = function nothing() {};
  const frames = window.__frames = [], long = window.__long = [], ask = window.requestAnimationFrame.bind(window); let last = 0, script = 0, before = 0;
  window.requestAnimationFrame = (f) => ask((t) => { const from = performance.now(); f(t); script += performance.now() - from; });
  const look = (t) => { const s = window.__sb?.state; if (window.__sb?.screen === 'fight' && s?.tick > 0) frames.push([s.tick, +(t - last).toFixed(1), +before.toFixed(2), Math.round(t)]); last = t; before = script; script = 0; ask(look); };
  ask(look);
  performance.setResourceTimingBufferSize(5000);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
}
async function fight(code, url) {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), {
    viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, args: ['--enable-unsafe-swiftshader', `--ignore-certificate-errors-spki-list=${keys}`],
  });
  const page = context.pages()[0] ?? await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(watch);
  try {
    await page.goto(`${url}#figures=3d,seed=1`, { waitUntil: 'commit', timeout: 120_000 });
    for (const end = Date.now() + 240_000; Date.now() < end; await sleep(40)) {
      const s = await page.evaluate(() => ({ screen: window.__sb?.screen ?? '', main: !!document.querySelector('#ui [data-main]') }));
      if (s.screen === 'title' && s.main) await page.locator('#ui [data-main]').first().click(); else if (s.screen === 'film') await page.mouse.click(400, 200);
      else if (s.screen === 'select') await page.locator('#ui button:has-text("SCALA SANTA")').first().click(); else if (s.screen === 'rung') await page.locator('#ui > *').first().click();
      else if (s.screen === 'guide' && s.main) await page.locator('#ui [data-main]').first().click(); else if (s.screen === 'fight') break;
    }
    await page.waitForFunction((n) => window.__frames.length && (window.__sb.state.tick >= n || window.__sb.screen !== 'fight'), TICKS, { timeout: 240_000, polling: 1000 });
  } catch (e) { errors.push(String(e).split('\n')[0]); }
  const r = await page.evaluate(() => ({ frames: window.__frames, long: window.__long, files: performance.getEntriesByType('resource').map((e) => [e.name.split('/').at(-1), Math.round(e.startTime), Math.round(e.responseEnd), Math.round(e.transferSize / 1000)]) })).catch(() => ({ frames: [], long: [], files: [] }));
  const from = r.frames[0]?.[3] ?? 0; console.log(`PERF infight | ${line} | run ${run} | ${code} | ${JSON.stringify({ from, frames: r.frames.map(([k, d, ms]) => [k, d, ms]), at: r.frames.map((f) => f[3] - from).filter((_, i) => i % 50 === 0), long: r.long.filter(([t]) => t >= from).map(([t, d]) => [t - from, d]), files: r.files.filter(([, , to]) => to >= from).map(([n, a, b, kB]) => [n, a - from, b - from, kB]), errors })}`);
  await context.close();
}
const order = Object.entries(codes); if (run % 2 === 0) order.reverse();
for (const [code, url] of order) await fight(code, url);
