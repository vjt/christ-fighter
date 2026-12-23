import { test, expect } from '@playwright/test';
import { boot, press, sb } from './helpers.js';

// Not to land. What a frame of a fight in the workshop costs, the two lanterns on the screen: at rest, and in the 150 ticks after a strong blow. On a tree that knows the
// lights of the places and on one that does not: the same keys, the same fight. `LIGHTS <json>` in the log.
//   counts: every call and setting on a 2D canvas, in a frame
//   times: milliseconds of a frame in the page (step and draw), and the same when each canvas must show a pixel after it, so that what was asked is painted
test.skip(!process.env.TEST && !process.env.ONLY, 'only by name');
const SIZE = { width: 844, height: 390 }, AT = [720, 810], REST = 120, AFTER = 150, TIMES = 5;

function install(counted) {
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7;
  let next = null, now = 0, manual = false, calls = 0;
  window.requestAnimationFrame = (f) => { if (manual) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  if (counted) {
    const P = CanvasRenderingContext2D.prototype;
    for (const k of Object.getOwnPropertyNames(P)) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      if (typeof d.value === 'function') { const f = d.value; P[k] = function (...a) { calls += 1; return f.apply(this, a); }; }
      else if (d.set) Object.defineProperty(P, k, { ...d, set(v) { calls += 1; d.set.call(this, v); } });
    }
  }
  const sheets = () => [...document.querySelectorAll('body > canvas')].filter((c) => !c.hidden);
  window.__m = {
    hold: () => new Promise((done) => { manual = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }),
    // `n` ticks, a frame at a time: of each frame, what was asked of the canvases and how long it took; `shown`: with a pixel read from each canvas after it
    run(n, shown = false) {
      const s = window.__sb.state, to = s.tick + n, out = [];
      while (s.tick < to) {
        const f = next; next = null; now += TICK;
        const c0 = calls, t0 = performance.now();
        f(now); if (shown) for (const c of sheets()) c.getContext('2d')?.getImageData(0, 0, 1, 1);
        out.push([calls - c0, performance.now() - t0]);
      }
      return out;
    },
  };
}
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const round = (x) => Math.round(x * 1000) / 1000;

for (const [what, counted] of [['counts', true], ['times', false]]) test(`lights measure: ${what}`, async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize(SIZE); await page.addInitScript(install, counted);
  const { errors } = await boot(page, 'p1=babbo,p2=giuseppe,cpu=off,seed=1,touch'); await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  await expect.poll(() => sb(page, () => document.documentElement.dataset.place ?? 'stable'), { timeout: 30_000 }).toBe('workshop');
  await press(page, 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  await sb(page, () => window.__m.hold());
  await sb(page, ([x0, x1]) => { const [a, b] = window.__sb.state.fighters; a.x = x0; b.x = x1; b.carisma.used = true; window.__hp = b.hp; }, AT);
  for (let i = 0; i < 10; i++) await sb(page, () => window.__m.run(12));
  const rest = [], after = [], restShown = [], afterShown = [];
  for (let i = 0; i < TIMES; i++) for (const shown of counted ? [false] : [false, true]) {
    await sb(page, ([x0, x1]) => { const [a, b] = window.__sb.state.fighters; a.x = x0; b.x = x1; b.hp = window.__hp; }, AT);
    await sb(page, () => window.__m.run(60));
    (shown ? restShown : rest).push(...await sb(page, ([n, shown]) => window.__m.run(n, shown), [REST, shown]));
    await page.keyboard.down('KeyK'); await page.keyboard.up('KeyK');
    (shown ? afterShown : after).push(...await sb(page, ([n, shown]) => window.__m.run(n, shown), [AFTER, shown]));
  }
  const of = (frames, i) => frames.map((f) => f[i]);
  const said = counted
    ? { what, frames: [rest.length, after.length], callsAtRest: { median: median(of(rest, 0)), most: Math.max(...of(rest, 0)) }, callsAfterABlow: { median: median(of(after, 0)), most: Math.max(...of(after, 0)) } }
    : { what, frames: [rest.length, after.length], msAtRest: round(median(of(rest, 1))), msAfterABlow: round(median(of(after, 1))), msAtRestShown: round(median(of(restShown, 1))), msAfterABlowShown: round(median(of(afterShown, 1))) };
  console.log(`LIGHTS ${JSON.stringify({ ...said, tick: await sb(page, () => window.__sb.state.tick), place: await sb(page, () => document.documentElement.dataset.place), errors })}`);
  expect(errors).toEqual([]);
});
