// giveup.mjs '<line>' keys=<a> base=<url> ... pages="<origin> <large file> <small file> <file,file,...>": what a file costs that is given up on its way. On each server, over the slow line:
// how long the small file takes alone, after the large one was asked for and given up, and beside the large one; and the same with many files in place of the large one.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [line, ...given] = process.argv.slice(2), { keys, run, pages, ...codes } = Object.fromEntries(given.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const [live, liveBig, liveSmall, liveMany] = pages.trim().split(/\s+/);
const voices = ['babbo', 'asinello'].flatMap((id) => fs.readdirSync(`assets/voices/${id}`).map((f) => `assets/voices/${id}/${f}`)), small = 'assets/babbo.webp';
const servers = [['node', codes.base, 'blank', 'assets/intro.mp4', small, [...voices, 'assets/music/menu.m4a']], ['live', live, 'icon.png', liveBig, liveSmall, liveMany.split(',')]];
const WAYS = { alone: [0, 0], 'given up after 0.3 s': [300, 1], 'given up after 1.5 s': [1500, 1], beside: [300, 0], 'beside, and it is of low priority': [300, 0, 'low'] };
for (const [server, origin, blank, big, one, many] of servers) for (const [what, list] of [['one large', [big]], ['many', many]]) for (const [way, [ms, stops, priority = 'auto']] of Object.entries(WAYS)) {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), { args: [`--ignore-certificate-errors-spki-list=${keys}`] });
  try {
    const page = context.pages()[0] ?? await context.newPage(); await page.goto(new URL(blank, origin).href, { timeout: 120_000 });
    const r = await page.evaluate(async ({ origin, list, one, ms, stops, priority }) => {
      const at = (f) => new URL(f, origin).href, stop = new AbortController(); let came = 0;
      const get = async (f, signal) => { const a = await fetch(at(f), { signal, cache: 'no-store', priority: signal ? priority : 'auto' }); if (!a.ok) throw new Error(`${a.status} ${f}`); let n = 0; for (const from = a.body.getReader(); ;) { const { done, value } = await from.read(); if (done) return n; n += value.length; if (signal) came += value.length; } };
      const lost = []; if (ms) { for (const f of list) get(f, stop.signal).catch((e) => { if (e.name !== 'AbortError') lost.push(String(e)); }); await new Promise((r) => setTimeout(r, ms)); if (stops) stop.abort(); }
      const before = came, t = performance.now(), size = await get(one); return { ms: Math.round(performance.now() - t), size, came: before, lost, by: performance.getEntriesByType('resource').at(-1)?.nextHopProtocol };
    }, { origin, list, one, ms, stops, priority });
    console.log(`PERF giveup | ${line} | run ${run} | ${server} | ${what} | ${way} | ${JSON.stringify(r)}`);
  } catch (e) { console.log(`PERF giveup | ${line} | run ${run} | ${server} | ${what} | ${way} | ${String(e).split('\n')[0]}`); }
  await context.close();
}
