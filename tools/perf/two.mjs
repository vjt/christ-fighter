// two.mjs '<line>' keys=<a> run=<n> base=<url> pages="<build>": two models of the game, the first asked for ahead (`low`), the second a moment later because a match waits for it: does the first let it go
// before? On our server and on the published one, there once. ms from the moment the second is asked for.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, pages = '', base } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
for (const [server, build] of [['node', base], ...(run === '1' && pages.trim() ? [['live', pages.trim()]] : [])]) {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), { args: [`--ignore-certificate-errors-spki-list=${keys}`] }), page = context.pages()[0] ?? await context.newPage();
  try {
    await page.goto(new URL('trial/bench.html', build).href, { timeout: 120_000 });
    const all = await page.evaluate(async (build) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = [], { urlOf } = await import(new URL('src/render/figures/solid/models/index.js', build).href), by = (id) => performance.getEntriesByName(urlOf(id)).at(-1)?.nextHopProtocol;
      const get = (id, how = {}) => { const stop = new AbortController(), one = { id, stop, n: 0, t: performance.now(), first: null, last: null }; one.done = (async () => { try { const a = await fetch(urlOf(id), { cache: 'no-store', signal: stop.signal, ...how }); one.said = [a.status, a.headers.get('content-encoding'), a.headers.get('cf-cache-status')].join(' '); for (const from = a.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; one.first ??= performance.now(); one.n += value.length; } one.last = performance.now(); } catch { /* given up */ } })(); return one; };
      for (let i = 0; i < 3; i++) { await fetch(new URL('trial/bench.css', build), { cache: 'no-store' }).then((r) => r.text()); await wait(1000); }
      for (const [what, how] of [['alone', null], ['beside one that was asked for low', { priority: 'low' }], ['beside one that was asked for as itself', {}]]) {
        const a = how && get('bue', how); if (a) { while (!a.first) await wait(20); await wait(500); } const had = a?.n, b = get('gesu'); await b.done; const more = a ? a.n - had : 0; a?.stop.abort();
        out.push(`${what} | gesu first ${Math.round(b.first - b.t)}, last ${Math.round(b.last - b.t)}, ${by('gesu')}, ${b.said} | meanwhile ${Math.round(more / 1000)} kB of the other`); await wait(1500);
      }
      return out;
    }, build);
    for (const one of all) console.log(`PERF two | ${line} | run ${run} | ${server} | ${one}`);
  } catch (e) { console.log(`PERF two | ${line} | run ${run} | ${server} | ${String(e).split('\n')[0]}`); }
  await context.close();
}
