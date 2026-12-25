// Measures the game in a real browser, with the browser's own tracing and profiler, and prints one line of JSON for each measure: `PERF <name> <json>`.
// It runs where the browser tests run (.github/workflows/perf.yml), never on a machine that is shared.
//   node tools/perf/measure.mjs <part> [root]      part: net | start | frame2d | frame3d | still | published;  root: the game to measure, this checkout if not given
// What a machine without a graphics chip cannot say is not here: see the notes at the end of each part.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import { allocatedByPart, byPart, callsByPart, counters, profilesOf, traceSummary } from './lib.mjs';
import { serve } from './serve.mjs';

const [part = 'net', root = '.'] = process.argv.slice(2);
const FILM = 1410460; // bytes of the film where the game is published: it is not in the repository
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const UPRIGHT = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const TV = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 };
const at = (screen, dpr) => ({ ...screen, deviceScaleFactor: dpr });
const LINES = { '1.6 Mbit': [1.6, 150], '4 Mbit': [4, 100], '10 Mbit': [10, 60] }; // Mbit/s down, and ms that every request waits for its answer
const TRACE = ['-*', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'v8', 'v8.execute', 'disabled-by-default-v8.compile', 'blink.user_timing', 'loading'];
const CPU = 'disabled-by-default-v8.cpu_profiler';
const COMPUTERS = 'seed=3,cpu=parroco,cpu1=parroco'; // the fight of P9: two computers, always the same

const results = [];
function say(name, data) { results.push({ name, ...data }); console.log(`PERF ${name} ${JSON.stringify(data)}`); }
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;

async function open(browser, server, screen, { seen = true, counted = false, marked = false, blind = false, cpu = 1 } = {}) {
  const context = await browser.newContext({ ...screen, ignoreHTTPSErrors: true });
  context.setDefaultTimeout(180_000);
  await context.addInitScript(() => localStorage.setItem('sb-notice', 'yes')); // the notice before the game was accepted
  if (seen) await context.addInitScript(() => localStorage.setItem('sb-film', 'seen'));
  if (counted) await context.addInitScript(counters);
  // The chip is asked for everything and draws no triangle: without one, drawing them takes the machine and the frames are few; so the script of a 3D frame is timed at 60 frames a second.
  if (blind) await context.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[name] = function nothing() {}; });
  if (marked) await context.addInitScript(marks);
  const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const touch = !!screen.hasTouch;
  return {
    context, page, cdp, errors, touch,
    go: (hash = '') => page.goto(`${server.url}#${hash.includes('figures=') ? hash : `${hash},figures=painted`}`, { waitUntil: 'commit' }), // painted, if it is not said otherwise
    title: () => page.waitForFunction(() => window.__sb?.artReady && document.querySelector('#ui [data-main]')),
    // By the button that is the way on, page after page, as fast as a finger can; the film is skipped, and the models are waited for.
    async through(until = 'fight') {
      const end = Date.now() + 170_000;
      while (Date.now() < end) {
        const now = await page.evaluate(() => window.__sb?.screen);
        if (now === until) return;
        if (!now || now === 'loading') { await sleep(50); continue; }
        const target = page.locator(now === 'film' ? 'section.film' : '#ui [data-main]');
        try { if (touch) await target.tap({ timeout: 1500 }); else await target.click({ timeout: 1500 }); } catch { /* the page changed under the finger */ }
        await page.waitForFunction((was) => window.__sb.screen !== was, now, { timeout: 1500 }).catch(() => {});
      }
      throw new Error(`never got to ${until}`);
    },
    async fighting(solid = false) {
      await this.through('fight');
      await page.waitForFunction((s) => window.__sb.state.phase === 'fight' && (!s || window.__sb.solid?.on), solid);
    },
    close: () => context.close(),
  };
}

// In the page: when each thing was there, in ms from the start of the navigation.
function marks() {
  const M = {}; window.__marks = M;
  const mark = (k) => { if (!(k in M)) M[k] = Math.round(performance.now()); };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) M[e.name] ??= Math.round(e.startTime); }).observe({ type: 'paint', buffered: true }); } catch { /* not in this browser */ }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) M.largest = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch { /* not in this browser */ }
  let n = 0;
  const look = () => {
    const sb = window.__sb;
    if (document.querySelector('#ui section')) mark('page');
    if (sb) {
      mark('script'); mark(`screen ${sb.screen}`);
      if (sb.artReady) mark('pictures');
      if (sb.screen === 'fight' && sb.state.tick > 0) mark('first tick');
      if (sb.solid?.on) mark('3D on');
      if (sb.filmReady) mark('film');
      if ((n += 1) % 10 === 0) { const heard = sb.sound; if (heard.ready.length) mark('first effect'); if (heard.music) mark(`music ${heard.music.piece}`); }
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

// --- what is downloaded, and when ---------------------------------------------------------------------------------------------------------------
async function watchNetwork(cdp) {
  const all = new Map(); let t0 = null;
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', (e) => { t0 ??= e.timestamp; all.set(e.requestId, { url: e.request.url, start: e.timestamp - t0, by: e.initiator?.type }); });
  cdp.on('Network.responseReceived', (e) => { const r = all.get(e.requestId); if (r) Object.assign(r, { status: e.response.status, protocol: e.response.protocol, cached: !!e.response.fromDiskCache }); });
  cdp.on('Network.loadingFinished', (e) => { const r = all.get(e.requestId); if (r) Object.assign(r, { end: e.timestamp - t0, bytes: e.encodedDataLength }); });
  cdp.on('Network.loadingFailed', (e) => { const r = all.get(e.requestId); if (r) Object.assign(r, { end: e.timestamp - t0, failed: e.errorText }); });
  return {
    list: () => [...all.values()].filter((r) => !r.url.startsWith('data:') && !r.url.startsWith('blob:')),
    async quiet(ms = 2500, most = 150_000) { // nothing on its way, and nothing new for `ms`
      const end = Date.now() + most; let last = -1, since = Date.now();
      while (Date.now() < end) {
        const open = [...all.values()].filter((r) => r.end === undefined).length;
        if (open || all.size !== last) { last = all.size; since = Date.now(); } else if (Date.now() - since >= ms) return true;
        await sleep(100);
      }
      return false;
    },
  };
}
const kind = (url) => { const p = new URL(url).pathname; return p.endsWith('/') ? 'page' : /three\.js$/.test(p) ? 'three.js' : /\.js$/.test(p) ? 'modules' : /\.css$/.test(p) ? 'style' : /-face\.webp$/.test(p) ? 'faces' : /poster\.webp$/.test(p) ? 'poster' : /\.webp$/.test(p) ? 'painted sheets' : /\/sfx\//.test(p) ? 'effects' : /\/music\//.test(p) ? 'music' : /\.mp4$/.test(p) ? 'film' : /\.glb$/.test(p) ? 'models' : 'other'; };

async function net(browser, server) {
  // the last one is a trial: the same page, but it names its modules, so that they are asked for at once and not one level of imports after the other
  const cases = [['2D, phone', PHONE, COMPUTERS, false], ['3D, phone', PHONE, `${COMPUTERS},p1=babbo,p2=babbo,figures=3d`, true], ['phone held upright', UPRIGHT, '', null], ['2D, phone, the page names its modules', PHONE, COMPUTERS, false, true]];
  for (const [what, screen, hash, solid, named = false] of cases) {
    server.name(named);
    for (const [line, [mbit, latency]] of [['no limit', [0, 0]], ...Object.entries(LINES)]) {
      const o = await open(browser, server, screen, { seen: false, marked: true }), watch = await watchNetwork(o.cdp);
      if (mbit) await o.cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 750e3 / 8 });
      await o.go(hash);
      if (solid !== null) { await o.fighting(solid); }
      const settled = await watch.quiet();
      const m = await o.page.evaluate(() => window.__marks), list = watch.list().sort((a, b) => a.start - b.start);
      const upTo = (ms) => { const done = list.filter((r) => r.end !== undefined && r.end * 1000 <= ms); return { requests: done.length, kB: round(done.reduce((s, r) => s + (r.bytes || 0), 0) / 1000), asked: list.filter((r) => r.start * 1000 <= ms).length }; };
      const kinds = {};
      for (const r of list) { const k = kind(r.url); kinds[k] ??= { requests: 0, kB: 0, from: Infinity, to: 0 }; kinds[k].requests += 1; kinds[k].kB = round(kinds[k].kB + (r.bytes || 0) / 1000); kinds[k].from = Math.min(kinds[k].from, round(r.start, 2)); kinds[k].to = Math.max(kinds[k].to, round(r.end ?? 0, 2)); }
      say(`net | ${what} | ${line}`, {
        protocol: server.protocol, latency, marks: m, at: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, upTo(v)])),
        all: { requests: list.length, kB: round(list.reduce((s, r) => s + (r.bytes || 0), 0) / 1000), seconds: round(Math.max(...list.map((r) => r.end ?? 0)), 2), settled, failed: list.filter((r) => r.failed || r.status >= 400).map((r) => r.url.split('/').at(-1)) },
        kinds, errors: o.errors,
      });
      if (!mbit || mbit === 1.6) say(`net | ${what} | ${line} | every request`, { rows: list.map((r) => [round(r.start, 2), round(r.end ?? -1, 2), r.bytes ?? 0, new URL(r.url).pathname.replace(/^\/(src\/)?/, ''), r.protocol, r.cached ? 'kept' : '']) });
      await o.close();
    }
  }
  server.name(false);
  // the second visit: what the browser asks for again
  const o = await open(browser, server, PHONE, { seen: false, marked: true }), watch = await watchNetwork(o.cdp);
  await o.go(COMPUTERS); await o.fighting(); await watch.quiet();
  const first = watch.list().length; await o.page.reload({ waitUntil: 'commit' }); await o.title(); await watch.quiet();
  const again = watch.list().slice(first);
  say('net | second visit, same build', { requests: again.length, fromTheLine: again.filter((r) => !r.cached && r.bytes > 0).length, kB: round(again.reduce((s, r) => s + (r.cached ? 0 : r.bytes || 0), 0) / 1000), marks: await o.page.evaluate(() => window.__marks), note: 'a test certificate: the browser may keep less than it does for a real one' });
  await o.close();
}

// --- the main thread, from the address to the title and from the title into a fight ------------------------------------------------------------
async function traced(browser, page, what) {
  await browser.startTracing(page, { categories: [...TRACE, CPU] });
  const info = await what();
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString());
  const trace = traceSummary(traceEvents), profile = profilesOf(traceEvents, trace.pid)[0];
  return { ...info, trace, cpu: profile ? byPart(profile, { top: 16 }) : null };
}
async function start(browser, server) {
  const cases = [
    ['2D, phone', PHONE, COMPUTERS, 1, false], ['2D, phone, 4x slower processor', PHONE, COMPUTERS, 4, false], ['2D, 1920x1080', TV, COMPUTERS, 1, false],
    ['3D, phone at one pixel a point', at(PHONE, 1), `${COMPUTERS},p1=babbo,p2=babbo,figures=3d`, 1, true], ['3D, phone at one pixel a point, 4x slower processor', at(PHONE, 1), `${COMPUTERS},p1=babbo,p2=babbo,figures=3d`, 4, true],
  ];
  for (const [what, screen, hash, cpu, solid] of cases) {
    const o = await open(browser, server, screen, { cpu, marked: true });
    await o.page.goto(`${server.url}blank`); // the same process as the game will have
    say(`start | ${what} | to the title`, await traced(browser, o.page, async () => { await o.go(hash); await o.title(); await sleep(1000); return { marks: await o.page.evaluate(() => window.__marks) }; }));
    say(`start | ${what} | from the title into the fight`, await traced(browser, o.page, async () => {
      const t = Date.now(); await o.fighting(solid); const fight = Date.now() - t; await o.page.waitForFunction(() => window.__sb.state.tick > 200);
      return { msToTheFight: fight, marks: await o.page.evaluate(() => window.__marks), stats: await o.page.evaluate(() => window.__sb.stats), worstFrames: await o.page.evaluate(() => window.__sb.frameTimes.map((v) => Math.round(v)).sort((a, b) => b - a).slice(0, 8)) };
    }));
    say(`start | ${what} | errors`, { errors: o.errors });
    await o.close();
  }
}

// --- a frame of a fight ----------------------------------------------------------------------------------------------------------------------
const perFrame = (parts, frames) => Object.fromEntries(Object.entries(parts).filter(([k]) => k !== 'idle').map(([k, v]) => [k, round(v / frames, 3)]));
async function frame(browser, server, solid) {
  const fights = solid ? [['babbo-babbo in 3D', `${COMPUTERS},p1=babbo,p2=babbo,figures=3d`, true], ['babbo-babbo in 3D, no triangle drawn', `${COMPUTERS},p1=babbo,p2=babbo,figures=3d`, true, { blind: true }], ['babbo-babbo painted, the same fight', `${COMPUTERS},p1=babbo,p2=babbo`, false]]
    : [['babbo-gesu', `${COMPUTERS},p1=babbo,p2=gesu`, false], ['bue-madonna', `${COMPUTERS},p1=bue,p2=madonna`, false]];
  const phone = solid ? at(PHONE, 1) : PHONE, SECONDS = 12;
  for (const [name, hash, three, how = {}] of fights) {
    // the times, and who takes them: the profiler of the browser, 5000 samples a second
    for (const [where, screen, cpu] of [['phone', phone, 1], ['phone, 4x slower processor', phone, 4], ['1920x1080', TV, 1]]) {
      const o = await open(browser, server, screen, { cpu, ...how });
      await o.go(hash); await o.fighting(three);
      const before = await o.page.evaluate(() => window.__sb.stats);
      await o.cdp.send('Profiler.enable'); await o.cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await o.cdp.send('Profiler.start');
      await sleep(SECONDS * 1000);
      const { profile } = await o.cdp.send('Profiler.stop'), after = await o.page.evaluate(() => ({ stats: window.__sb.stats, screen: window.__sb.screen, tick: window.__sb.state.tick, round: window.__sb.state.round, solid: window.__sb.solid }));
      const frames = after.stats.frames - before.frames, ticks = after.stats.ticks - before.ticks, cpuBy = byPart(profile, { top: 20 });
      say(`frame | ${name} | ${where} | times`, {
        screen: screen.viewport, dpr: screen.deviceScaleFactor, cpu, frames, ticks, seconds: SECONDS, still: after.screen, solid: after.solid,
        ours: { step: after.stats.stepMs, draw: after.stats.renderMs, frame: after.stats.frameMs }, // what the game measures of itself, the last 600 frames
        msAFrame: perFrame(cpuBy.parts, frames), busyMsAFrame: round(cpuBy.busy / frames, 3), top: cpuBy.top.map(([k, v]) => [k, round(v / frames, 3)]), errors: o.errors,
      });
      await o.close();
    }
    // what a frame leaves behind: every allocation sampled, the collected ones too, and the collections seen by the trace
    {
      const o = await open(browser, server, phone, how);
      await o.go(hash); await o.fighting(three);
      await o.cdp.send('HeapProfiler.enable'); await o.cdp.send('HeapProfiler.collectGarbage');
      const before = await o.page.evaluate(() => window.__sb.stats), heap0 = await o.cdp.send('Runtime.getHeapUsage');
      await browser.startTracing(o.page, { categories: ['-*', 'devtools.timeline', 'v8'] });
      await o.cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
      await sleep(SECONDS * 1000);
      const { profile } = await o.cdp.send('HeapProfiler.stopSampling'), { traceEvents } = JSON.parse((await browser.stopTracing()).toString());
      const after = await o.page.evaluate(() => window.__sb.stats), frames = after.frames - before.frames, by = allocatedByPart(profile, { top: 20 }), { gc } = traceSummary(traceEvents);
      await o.cdp.send('HeapProfiler.collectGarbage'); const heap1 = await o.cdp.send('Runtime.getHeapUsage');
      say(`frame | ${name} | phone | garbage`, {
        frames, seconds: SECONDS, bytesAFrame: Math.round(by.bytes / frames), kBASecond: round(by.bytes / SECONDS / 1000),
        byPart: Object.fromEntries(Object.entries(by.parts).map(([k, v]) => [k, Math.round(v / frames)])), top: by.top.map(([k, v]) => [k, Math.round(v / frames)]),
        collections: gc, heapMB: { before: round(heap0.usedSize / 2 ** 20, 2), after: round(heap1.usedSize / 2 ** 20, 2) }, errors: o.errors,
      });
      await o.close();
    }
    // what is asked of the canvases and of the chip, at each size of the screen
    // (in 3D without a chip, only the sizes that the machine can hold: the others follow from these, the game never has more than two pixels a point)
    if (how.blind) continue; // the counts are those of the fight that is drawn
    for (const [where, screen] of [['phone, 1 pixel a point', at(PHONE, 1)], ['phone, 2', at(PHONE, 2)], ['1920x1080, 1', TV], ...(three ? [] : [['phone, 3', at(PHONE, 3)], ['1920x1080, 2', at(TV, 2)]])]) {
      const o = await open(browser, server, screen, { counted: true });
      await o.go(hash); await o.fighting(three);
      await o.page.evaluate(() => window.__count.reset());
      const before = await o.page.evaluate(() => window.__sb.stats);
      await sleep(8000);
      const after = await o.page.evaluate(() => window.__sb.stats), counted = await o.page.evaluate(() => window.__count.report());
      await o.cdp.send('HeapProfiler.enable'); await o.cdp.send('HeapProfiler.collectGarbage'); const heap = await o.cdp.send('Runtime.getHeapUsage');
      const { from, ...canvas } = counted.canvas, MB = (list) => round(list.reduce((sum, c) => sum + c.w * c.h * 4, 0) / 2 ** 20, 1);
      say(`frame | ${name} | ${where} | counts`, {
        frames: after.frames - before.frames, ticks: after.ticks - before.ticks, ...counted, canvas, byPart: callsByPart(from, counted.drawn || 1),
        memoryMB: { canvasesOnThePage: MB(counted.canvases.filter((c) => c.id !== 'off-screen')), canvasesKept: MB(counted.canvases.filter((c) => c.id === 'off-screen')), soundDecoded: round(counted.audio.reduce((sum, a) => sum + a[3], 0) / 2 ** 20, 1), heap: round(heap.usedSize / 2 ** 20, 2) },
        solid: await o.page.evaluate(() => window.__sb.solid), errors: o.errors,
      });
      await o.close();
    }
  }
}

// --- when nothing moves ------------------------------------------------------------------------------------------------------------------------
async function still(browser, server) {
  const SECONDS = 5;
  async function watch(o, name) {
    await sleep(2000);
    await o.cdp.send('Performance.enable');
    const read = async () => Object.fromEntries((await o.cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    await o.page.evaluate(() => window.__count.reset());
    await browser.startTracing(o.page, { categories: ['-*', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame'] });
    const a = await read(); await sleep(SECONDS * 1000); const b = await read();
    const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()), t = traceSummary(traceEvents);
    const c = await o.page.evaluate(() => { const r = window.__count, s = window.__sb; return { raf: r.raf, timers: r.timers, drawn: r.frames.length, calls: r.calls, gl: r.gl.draws, animations: document.getAnimations().length, screen: s.screen, page: s.game.page, sound: { state: s.sound.state, music: s.sound.music?.piece ?? null }, visible: document.visibilityState }; });
    const per = (k) => round((1000 * (b[k] - a[k])) / SECONDS, 2);
    say(`still | ${name}`, {
      ...c, aSecond: { frameCallbacks: round(c.raf / SECONDS), timers: round(c.timers / SECONDS), picturesDrawn: round(c.drawn / SECONDS), mainThreadMs: per('TaskDuration'), scriptMs: per('ScriptDuration'), layoutMs: per('LayoutDuration'), styleMs: per('RecalcStyleDuration'),
        framesShown: round((t.frames?.DrawFrame || 0) / SECONDS), mainFrames: round((t.frames?.BeginMainThreadFrame || 0) / SECONDS) },
      trace: { mainBusyMs: t.mainBusyMs, self: t.self, frames: t.frames }, heapMB: round(b.JSHeapUsedSize / 2 ** 20, 2), nodes: b.Nodes, listeners: b.JSEventListeners, errors: o.errors,
    });
  }
  const pause = async (o) => { const q = await o.page.evaluate(() => window.__sb.layout.pause); await o.page.touchscreen.tap(q.x + q.w / 2, q.y + q.h / 2); await o.page.waitForFunction(() => window.__sb.game.page === 'pause'); };
  let o = await open(browser, server, PHONE, { counted: true });
  await o.go(COMPUTERS); await o.title(); await watch(o, 'title, before any touch');
  await o.through('select'); await watch(o, 'choice of the fighter (music on)');
  await o.fighting(); await watch(o, 'a fight, to compare'); await pause(o); await watch(o, 'pause');
  await o.close();
  o = await open(browser, server, PHONE, { counted: true });
  await o.go(COMPUTERS); await o.fighting();
  await o.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await watch(o, 'page told that it is hidden (the browser still calls it for every frame here: a real one stops)');
  await o.close();
  o = await open(browser, server, at(PHONE, 1), { counted: true });
  await o.go(`${COMPUTERS},p1=babbo,p2=babbo,figures=3d`); await o.title(); await watch(o, '3D asked for: title');
  await o.fighting(true); await pause(o); await watch(o, '3D: pause');
  await o.close();
  o = await open(browser, server, TV, { counted: true });
  await o.go(COMPUTERS); await o.title(); await watch(o, 'title, 1920x1080, no touch');
  await o.close();
}

// --- the game as it is published --------------------------------------------------------------------------------------------------------------
// Steps 1 and 2 of the real tools/deploy.sh, on a folder of this machine: nothing is remote.
function publish(dest, build) {
  const text = fs.readFileSync('tools/deploy.sh', 'utf8'), cut = (from, to) => { const i = text.indexOf(from); return text.slice(i, text.indexOf(to, i)); };
  execFileSync('bash', ['-euo', 'pipefail', '-c', `wait_for() { :; }\n${cut('# 1. ', '# 2. ')}\n${cut('# 2. ', '# 3. ')}`],
    { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, FILM: path.resolve('test/browser/film.mp4'), DEST: dest, RDEST: dest, BUILD: build, SB_REMOTE: 'true', SB_PUBLIC_URL: 'https://example.invalid', TRIAL: '' } });
}
// Every address the published game asks for must answer; and who comes back after a new build, in which nothing but its name has changed, asks the line only for what is in the build.
async function published(browser) {
  const folder = (url) => { const p = new URL(url).pathname.split('/'); return p.length > 2 ? `${p[1]}/` : 'the page and beside it'; };
  const sum = (list) => { const by = {}; for (const r of list) { const k = folder(r.url); by[k] ??= { requests: 0, kB: 0 }; by[k].requests += 1; by[k].kB = round(by[k].kB + (r.bytes || 0) / 1000); } return by; };
  const bad = (list) => list.filter((r) => (r.failed && r.failed !== 'net::ERR_ABORTED') || r.status >= 400 || r.end === undefined) // given up by the page (the film that is skipped) is not an address that fails
   .map((r) => `${r.status ?? r.failed ?? 'no answer'} ${new URL(r.url).pathname}`);
  for (const [what, hash, solid] of [['2D', COMPUTERS, false], ['3D', `${COMPUTERS},p1=babbo,p2=babbo,figures=3d`, true]]) {
    const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'published-'));
    publish(dest, 'aaaaaaaaaaaa');
    const there = await serve(dest, { secure: false }), o = await open(browser, there, PHONE, { seen: false }), watch = await watchNetwork(o.cdp);
    await o.go(hash); await o.fighting(solid); const settled = await watch.quiet();
    const first = watch.list();
    say(`published | ${what} | first visit`, { protocol: there.protocol, requests: first.length, kB: round(first.reduce((n, r) => n + (r.bytes || 0), 0) / 1000), by: sum(first), unanswered: bad(first), settled, errors: [...o.errors] });
    publish(dest, 'bbbbbbbbbbbb');
    await o.page.reload({ waitUntil: 'commit' }); await o.fighting(solid); await watch.quiet();
    const again = watch.list().slice(first.length), line = again.filter((r) => !r.cached && r.bytes > 0);
    say(`published | ${what} | back after a new build`, { asked: again.length, fromTheLine: line.length, kB: round(line.reduce((n, r) => n + r.bytes, 0) / 1000), by: sum(line), unanswered: bad(again), build: await o.page.evaluate(() => document.querySelector('meta[name="sb-build"]').content), errors: [...o.errors] });
    await o.close(); await there.close(); fs.rmSync(dest, { recursive: true });
  }
}

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-certificate-errors'] });
const server = await serve(root, { film: FILM });
say(`about | ${part}`, { browser: browser.version(), protocol: server.protocol, processors: os.cpus().length, model: os.cpus()[0]?.model });
try {
  await ({ net, start, frame2d: (b, s) => frame(b, s, false), frame3d: (b, s) => frame(b, s, true), still, published })[part](browser, server);
} catch (e) { say(`failed | ${part}`, { error: String(e.stack || e) }); process.exitCode = 1; }
fs.mkdirSync('test-results/perf', { recursive: true });
fs.writeFileSync(path.join('test-results/perf', `${part}.json`), JSON.stringify(results, null, 1));
await browser.close(); await server.close();
