import { test, expect } from '@playwright/test';
import { boot, mapHere, sb, shot, touchDriver } from './helpers.js';
import { where } from './places.shared.js';
import { swipeMark } from '../../src/render/swipe.js';

const HASH = 'autostart,cpu=off,seed=1,touch';
const layout = (page) => sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
const f0 = (page, key) => sb(page, (k) => window.__sb.state.fighters[0][k], key);
const seen = (page) => page.evaluate(() => {
  if (!window.__moves) {
    window.__moves = new Set();
    const watch = () => {
      const m = window.__sb.state.fighters[0].moveId;
      if (m) window.__moves.add(m);
      requestAnimationFrame(watch);
    };
    watch();
  }
});
const moves = (page) => page.evaluate(() => [...window.__moves]);

test('swipe up gives camino, forward gives slitta, down gives regalo', async ({ page }) => {
  await boot(page, HASH);
  await seen(page);
  const L = await layout(page);
  const td = touchDriver(page);
  const ex = L.swipeZone.x + 60, ey = L.swipeZone.y + 100;
  console.log(`SWIPE of 90 ms, seen by the page in ${await td.swipe(ex, ey + 40, ex, ey - 40, 90)} ms`);
  await page.waitForFunction(() => window.__moves.has('camino'));
  await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'idle');
  await td.swipe(ex - 40, ey, ex + 40, ey, 90);
  await page.waitForFunction(() => window.__moves.has('slitta'));
  await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'idle');
  // the sleigh ended next to the opponent: from there the parcel hits him within a few ticks, sooner than a slow page
  // draws its next frame. Apart, it flies for a second and more
  await sb(page, () => { const [a, b] = window.__sb.state.fighters; a.x = 150; b.x = 850; });
  await td.swipe(ex, ey - 40, ex, ey + 40, 90);
  await page.waitForFunction(() => window.__moves.has('regalo'));
  await page.waitForFunction(() => window.__sb.state.projectiles.length > 0);
  await page.waitForTimeout(150); // let the gift fly a little
  await shot(page, 'special');
  expect((await moves(page)).sort()).toEqual(['camino', 'regalo', 'slitta']);
});

test('COLPO then a swipe toward the opponent is a cancel into slitta (combo 2)', async ({ page }) => {
  await boot(page, 'autostart,cpu=off,seed=1,touch');
  await page.evaluate(() => { const [a, b] = window.__sb.state.fighters; a.x = 400; b.x = 480; });
  const L = await layout(page);
  const td = touchDriver(page);
  const id = 77, t0 = Date.now();
  await td.down(id, L.buttons.light.cx, L.buttons.light.cy, t0);
  await page.waitForTimeout(40);
  await td.move(id, L.buttons.light.cx + 45, L.buttons.light.cy, t0 + 40);
  await td.up(id);
  await page.waitForFunction(() => window.__sb.log.some((h) => h.type === 'hit' && h.move === 'slitta'), null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__sb.log.find((h) => h.type === 'hit' && h.move === 'slitta').combo)).toBe(2);
});

// Through the pages, as who plays gets there: each fights at the home of the other. The stable, and the Pole, whose sky is the brightest of all.
for (const [width, height] of [[568, 320], [844, 390]]) for (const [p2, place] of [['asinello', 'stable'], ['babbo', 'pole']]) test(`the first fight on ${width}x${height} shows where to swipe, until a special has been done there: ${place}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await boot(page, `touch,cpu=off,seed=1,p1=gesu,p2=${p2}`); await mapHere(page); await page.waitForFunction(() => window.__sb.artReady);
  const tap = (name) => page.getByRole('button', { name }).tap(); for (const name of ['TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!']) await tap(name);
  await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => where(page)).toBe(place); await tap('BOTTE!'); // no match waits for its place: one that begins before it is here is fought in the stable
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight'); expect(await where(page)).toBe(place);
  const kept = () => page.evaluate(() => localStorage.getItem('sb-swiped')), { cx, cy, arm } = swipeMark(await layout(page)); await page.waitForTimeout(500); await shot(page, `hint-${width}-${place}`); expect(await kept()).toBe(null);
  await touchDriver(page).swipe(cx, cy, cx + arm, cy, 90); await expect.poll(kept).toBe('yes'); await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'idle'); await shot(page, `hint-${width}-${place}-after`);
});
