// share.mjs '<line>' keys=<a> run=<n> base=<url> pages="<origin> <blank> <large> <a> <b> <small>": how a server shares the line between the files of one browser, once the browser has settled on a
// protocol: two files alike asked for together, a small one after a large one, with what priority, and given up. ms from the moment the last one is asked for. A few files, once each.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, pages, base } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const live = pages.trim().split(/\s+/), servers = [['node', base, 'blank', 'assets/intro.mp4', 'assets/arenas/grotto/wall.webp', 'assets/madonna.webp', 'assets/babbo.webp'], ...(run === '1' ? [['live', ...live]] : [])];
for (const [server, origin, blank, L, A, B, S] of servers) {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), { args: [`--ignore-certificate-errors-spki-list=${keys}`] });
  const page = context.pages()[0] ?? await context.newPage(), cdp = await context.newCDPSession(page), asks = new Set(); await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSentExtraInfo', (e) => { const h = Object.fromEntries(Object.entries(e.headers).map(([k, v]) => [k.toLowerCase(), v])); if (h.priority) asks.add(`${h[':path']?.split('/').at(-1)}: ${h.priority}`); });
  try {
    await page.goto(new URL(blank, origin).href, { timeout: 120_000 });
    const all = await page.evaluate(async ({ origin, L, A, B, S }) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), at = (f) => new URL(f, origin).href, by = (f) => performance.getEntriesByName(at(f)).at(-1)?.nextHopProtocol, out = [];
      const get = (f, how = {}) => { const stop = new AbortController(), one = { f, n: 0, stop, t: performance.now(), first: null, last: null }; one.done = (async () => { try { const a = await fetch(at(f), { cache: 'no-store', signal: stop.signal, ...how }); for (const from = a.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; one.first ??= performance.now(); one.n += value.length; } one.last = performance.now(); } catch { one.gone = true; } })(); return one; };
      const say = (what, ones) => { const from = Math.max(...ones.map((o) => o.t)); out.push([what, ...ones.map((o) => `${o.f.split('/').at(-1)} ${Math.round(o.n / 1000)} kB, first ${o.first && Math.round(o.first - from)}, last ${o.last && Math.round(o.last - from)}${o.gone ? ', given up' : ''}, ${by(o.f)}`)]); };
      for (let i = 0; i < 4; i++) { await get(S).done; await wait(1200); } // the browser goes over to HTTP/3 meanwhile, if there is one
      let s = get(S); await s.done; say('small alone', [s]); await wait(800);
      let a = get(A), b = get(B); await Promise.all([a.done, b.done]); say('two alike, asked for together', [a, b]); await wait(800);
      a = get(A, { priority: 'low' }); b = get(B); await Promise.all([a.done, b.done]); say('two alike, the first of low priority', [a, b]); await wait(800);
      for (const [what, how, ms, stops] of [['beside a large one', {}, 500, false], ['beside a large one of low priority', { priority: 'low' }, 500, false], ['after a large one given up at 0.5 s', {}, 500, true], ['after a large one of low priority given up at 0.5 s', { priority: 'low' }, 500, true]]) {
        const l = get(L, how); await wait(ms); if (stops) l.stop.abort(); s = get(S); await s.done; const seen = { ...l }; l.stop.abort(); await l.done; say(what, [seen, s]); await wait(1500);
      }
      const l = get(L); await wait(500); const t = performance.now(), im = new Image(); im.src = `${at(S)}?${Math.random()}`; await new Promise((r) => { im.onload = im.onerror = r; }); out.push(['an <img> beside a large one', `${Math.round(performance.now() - t)}`]); l.stop.abort(); await l.done;
      return out;
    }, { origin, L, A, B, S });
    for (const [what, ...ones] of all) console.log(`PERF share | ${line} | run ${run} | ${server} | ${what} | ${ones.join(' | ')}`);
    console.log(`PERF share | ${line} | run ${run} | ${server} | priorities | ${[...asks].join(' | ')}`);
  } catch (e) { console.log(`PERF share | ${line} | run ${run} | ${server} | ${String(e).split('\n')[0]}`); }
  await context.close();
}
