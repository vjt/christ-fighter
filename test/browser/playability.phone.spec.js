import { test, expect } from '@playwright/test';
import { boot, climb, endMatch, mapHere, press, sb, shot, toTop, touchDriver } from './helpers.js';
import { ENDINGS } from '../../src/data/finals.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { VIEWPORTS } from '../../src/input/touch-layout.js';

const touchHash = 'autostart,cpu=off,seed=1,touch';
const layout = (page) => sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
const frames = (page, n) => page.evaluate((n) => new Promise((res) => {
  let i = 0;
  const f = () => (++i >= n ? res() : requestAnimationFrame(f));
  requestAnimationFrame(f);
}), n);

test('P8 input latency: no press lost, median <= 17 ms, max <= 50 ms (fight reached through the menus)', async ({ page }) => {
  await boot(page, 'touch,cpu=off,seed=1');
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight');
  const td = touchDriver(page);
  const { buttons: b } = await layout(page);
  for (let i = 1; i <= 20; i++) {
    await td.tap(b.light.cx, b.light.cy);
    await page.waitForFunction((n) => window.__sb.stats.inputMs.count === n, i);
  }
  const m = await sb(page, () => window.__sb.stats.inputMs);
  console.log('P8', JSON.stringify(m));
  expect(m.count).toBe(20);
  expect(m.median).toBeLessThanOrEqual(17);
  expect(m.max).toBeLessThanOrEqual(50);
});

// It prints and asserts nothing: the same commit goes from 5 to 11 ms on the machines of GitHub, and a multiple of the
// fixed drawing is no steadier. What stops a drawing that grows is the count of its calls, in app.test.js.
// The first two, and the heaviest pair: Il Bue against La Madonna with his two clouds always in the air. On the
// same machine, so the second can be read against the first.
for (const pair of ['babbo,gesu', 'bue,madonna']) test(`P9 ${pair}: frame times at 4x CPU throttle (painted fighters, light, shadows, HUD, projectiles, 900 ticks)`, async ({ page }) => {
  const [p1, p2] = pair.split(',');
  await boot(page, `autostart,cpu=parroco,cpu1=parroco,seed=3,p1=${p1},p2=${p2}`);
  if (p1 === 'bue') await page.evaluate(() => setInterval(() => {
    const s = window.__sb.state, side = s.fighters[1].x > 480 ? -1 : 1; // where she is not, or they would hit her and go
    s.hazards = [270, 400].map((far) => ({ owner: 0, move: 'fiato', x: s.fighters[1].x + side * far, y: 50, w: 130, h: 130, life: 100 }));
  }, 50));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.waitForTimeout(15_000); // 900 ticks; on a machine that cannot, fewer, and the line below says so
  const s = await sb(page, () => window.__sb.stats);
  console.log('P9', pair, JSON.stringify(s));
  const ms = await sb(page, () => window.__sb.frameTimes), part = Math.ceil(ms.length / 8);
  console.log('P9', pair, 'by eighths', Array.from({ length: 8 }, (_, i) => ms.slice(i * part, (i + 1) * part)).map((a) => `${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)}/${Math.max(...a).toFixed(1)}`).join(' '));
});

test('P10 simulation speed is true: 300 ticks take 5 s +- 5%', async ({ page }) => {
  await boot(page);
  const ms = await page.evaluate(() => new Promise((res) => {
    let n0 = null, t0 = 0;
    const f = () => {
      const t = window.__sb.stats.ticks;
      if (n0 === null) { n0 = t; t0 = performance.now(); }
      else if (t >= n0 + 300) return res(performance.now() - t0);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }));
  console.log('P10', ms);
  expect(ms).toBeGreaterThanOrEqual(4750);
  expect(ms).toBeLessThanOrEqual(5250);
});

test('P11 readable on a small phone', async ({ page }) => {
  await boot(page, touchHash);
  await page.setViewportSize({ width: 568, height: 320 });
  await frames(page, 3);
  const m = await sb(page, () => window.__sb.hudMetrics);
  console.log('P11', JSON.stringify(m));
  expect(m.nameFontPx).toBeGreaterThanOrEqual(12);
  expect(m.barHeightPx).toBeGreaterThanOrEqual(12);
});

for (const v of VIEWPORTS) {
  test(`P12 ${v.w}x${v.h}: every control is inside the screen`, async ({ page }) => {
    await boot(page, touchHash);
    await page.setViewportSize({ width: v.w, height: v.h });
    await frames(page, 2);
    const L = await layout(page);
    const inside = (x, y, w, h) => x >= 0 && y >= 0 && x + w <= v.w && y + h <= v.h;
    for (const d of [L.buttons.light, L.buttons.heavy, L.buttons.lowLight, L.buttons.lowHeavy]) {
      expect(inside(d.cx - d.r, d.cy - d.r, 2 * d.r, 2 * d.r)).toBe(true);
    }
    const p = L.buttons.super;
    expect(inside(p.x, p.y, p.w, p.h)).toBe(true);
    expect(inside(L.pause.x, L.pause.y, L.pause.w, L.pause.h)).toBe(true);
    const z = L.stick.zone, s = L.swipeZone;
    expect(inside(z.x, z.y, z.w, z.h)).toBe(true);
    expect(inside(s.x, s.y, s.w, s.h)).toBe(true);
    await shot(page, `matrix-${v.w}x${v.h}`);
  });
}

// Every button and every text of a menu: in the screen, large enough, nothing to scroll and nothing cut off.
async function menuFits(page, v) {
  const seen = await page.evaluate(() => [...document.querySelectorAll('#ui *:not(style)')].map((e) => {
    const r = e.getBoundingClientRect(), text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').trim();
    return { t: e.getAttribute('aria-label') || text || (e.className.baseVal ?? e.className), text, button: e.tagName === 'BUTTON', main: !!e.dataset.main, x: r.x, y: r.y, w: r.width, h: r.height,
      font: parseFloat(getComputedStyle(e).fontSize), over: Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight) };
  }));
  for (const b of seen) {
    expect(b.x, b.t).toBeGreaterThanOrEqual(0); expect(b.y, b.t).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, b.t).toBeLessThanOrEqual(v.w); expect(b.y + b.h, b.t).toBeLessThanOrEqual(v.h);
    if (b.button) { expect(b.w, b.t).toBeGreaterThanOrEqual(56); expect(b.h, b.t).toBeGreaterThanOrEqual(b.main ? 56 : 44); }
    if (b.text) expect(b.font, b.t).toBeGreaterThanOrEqual(18);
    if (b.t === 'panel' || b.t === 'strip') expect(b.over, `${b.t} overflows`).toBeLessThanOrEqual(1); // both sizes are rounded
  }
  return seen.filter((b) => b.button).length;
}

for (const v of VIEWPORTS) {
  test(`P12 ${v.w}x${v.h}: the menus fit`, async ({ page }) => {
    await boot(page, 'touch,seed=1');
    await page.setViewportSize({ width: v.w, height: v.h });
    await page.waitForFunction(() => window.__sb.artReady);
    await menuFits(page, v);
    await page.getByRole('button', { name: 'RICONOSCIMENTI' }).click();
    await menuFits(page, v);
    await page.getByRole('button', { name: 'INDIETRO' }).click();
    await page.getByRole('button', { name: 'COMANDI' }).click();
    await menuFits(page, v);
    await page.getByRole('button', { name: 'INDIETRO' }).click();
    await mapHere(page); await page.waitForFunction(() => window.__sb.clothes); await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click();
    for (const [screen, buttons] of [['select', 8], ['opponent', 5]]) {
      await page.waitForFunction((s) => window.__sb.screen === s, screen);
      for (const saint of await page.locator('.tile').all()) { // the longest line has to fit too
        await saint.click();
        expect(await menuFits(page, v)).toBe(await page.locator('.tile').count() + buttons);
      }
      await shot(page, `${screen}-${v.w}x${v.h}`);
      if (screen === 'select') await page.getByRole('button', { name: 'SFIDA' }).click();
    }
    await page.getByRole('button', { name: 'INDIETRO' }).click();
    await climb(page);
    for (;;) { // every rung, then the top
      await page.waitForFunction(() => window.__sb.screen === 'fight');
      await endMatch(page, 0);
      await page.waitForFunction(() => window.__sb.screen !== 'fight'); if (await sb(page, () => window.__sb.screen !== 'rung')) await toTop(page);
      const screen = await sb(page, () => window.__sb.screen);
      expect(await menuFits(page, v)).toBe(screen === 'summit' && ENDINGS[ROSTER_ORDER.at(-1)]?.bytes ? 2 : 1); // there with the film of the end, if the one who was pressed last has one
      await shot(page, `${screen}-${v.w}x${v.h}`);
      if (screen === 'summit') break;
      await press(page, 'AVANTI', 'BOTTE!');
    }
  });
}
