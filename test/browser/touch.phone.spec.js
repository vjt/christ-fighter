import { test, expect } from '@playwright/test';
import { boot, endMatch, press, sb, shot, synthPointer, touchDriver } from './helpers.js';
import { theBars } from './touch.shared.js';

const HASH = 'autostart,cpu=off,seed=1,touch';
const RIGHT = 2;
const f0 = (page, key) => sb(page, (k) => window.__sb.state.fighters[0][k], key);
const layout = (page) => sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
const frames = (page, n) => page.evaluate((n) => new Promise((res) => {
  let i = 0;
  const f = () => (++i >= n ? res() : requestAnimationFrame(f));
  requestAnimationFrame(f);
}), n);
const ticks = (page) => sb(page, () => window.__sb.stats.ticks);
async function waitTicks(page, n) {
  const t0 = await ticks(page);
  await page.waitForFunction((t) => window.__sb.stats.ticks >= t, t0 + n);
}

test('drag walks, release stops', async ({ page }) => {
  const { errors } = await boot(page, HASH);
  const td = touchDriver(page);
  const x0 = await f0(page, 'x');
  const { stick: { center: c, radius: R } } = await layout(page);
  await td.down(1, c.cx, c.cy);
  await td.move(1, c.cx + 0.6 * R, c.cy);
  await page.waitForFunction((x) => window.__sb.state.fighters[0].x > x + 10, x0);
  expect(await sb(page, () => window.__sb.held)).toBe(RIGHT);
  await td.up(1);
  await page.waitForFunction(() => window.__sb.held === 0);
  await waitTicks(page, 3);
  const x1 = await f0(page, 'x');
  await waitTicks(page, 20);
  expect(await f0(page, 'x')).toBe(x1);
  expect(errors).toEqual([]);
});

test('the bars of the browser come and go under a thumb, and he walks on', async ({ page }) => { await theBars(page, touchDriver(page)); });

test('a thumb left on the stick through the result screen still walks in the rematch', async ({ page }) => {
  await boot(page, HASH);
  const td = touchDriver(page), { stick: { center: c, radius: R } } = await layout(page);
  await td.down(1, c.cx + 0.6 * R, c.cy);
  await page.waitForFunction((r) => window.__sb.held === r, RIGHT);
  await endMatch(page, 0);
  await page.waitForFunction(() => window.__sb.screen === 'result');
  await press(page, 'RIVINCITA', 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight');
  expect(await sb(page, () => window.__sb.held)).toBe(RIGHT);
  const x0 = await f0(page, 'x');
  await page.waitForFunction((x) => window.__sb.state.fighters[0].x > x + 10, x0);
  await td.up(1);
});

test('a tap on COLPO attacks', async ({ page }) => {
  await boot(page, HASH);
  const td = touchDriver(page);
  const { buttons: b } = await layout(page);
  await td.tap(b.light.cx, b.light.cy);
  await page.waitForFunction(() => window.__sb.state.fighters[0].moveId === 'L1');
});

test('P3 the stick stays held while COLPO is tapped three times', async ({ page }) => {
  await boot(page, HASH);
  await sb(page, () => {
    window.__atk = 0;
    let was = false;
    const watch = () => {
      const a = window.__sb.state.fighters[0].action === 'attack';
      if (a && !was) window.__atk += 1;
      was = a;
      requestAnimationFrame(watch);
    };
    watch();
  });
  const td = touchDriver(page);
  const { buttons: b, stick: { center: c, radius: R } } = await layout(page);
  await td.down(1, c.cx, c.cy);
  await td.move(1, c.cx + 0.6 * R, c.cy);
  for (let i = 1; i <= 3; i++) {
    await td.tap(b.light.cx, b.light.cy);
    await page.waitForFunction((n) => window.__atk === n, i);
    await page.waitForFunction(() => window.__sb.state.fighters[0].action !== 'attack');
  }
  expect(await sb(page, () => window.__atk)).toBe(3);
  expect(await sb(page, () => window.__sb.held)).toBe(RIGHT);
});

// Chromium's Input.dispatchTouchEvent cannot lift a single finger of several (a touchMove with
// the remaining points leaves the other one down), so the second finger is a synthetic
// pointer; the stick finger is a real touch.
test('lifting the second finger leaves the stick held', async ({ page }) => {
  await boot(page, HASH);
  const td = touchDriver(page);
  const { buttons: b, stick: { center: c, radius: R } } = await layout(page);
  await td.down(1, c.cx, c.cy);
  await td.move(1, c.cx + 0.6 * R, c.cy);
  await page.waitForFunction(() => window.__sb.held === 2); // held is the last sampled tick
  await synthPointer(page, 'pointerdown', 777, b.heavy.cx, b.heavy.cy);
  expect(await sb(page, () => window.__sb.touch.pressed.heavy)).toBe(true);
  await synthPointer(page, 'pointerup', 777, b.heavy.cx, b.heavy.cy);
  expect(await sb(page, () => window.__sb.touch.pressed.heavy)).toBe(false);
  expect(await sb(page, () => window.__sb.touch.stick !== null)).toBe(true);
  await frames(page, 3);
  expect(await sb(page, () => window.__sb.held)).toBe(RIGHT);
  await shot(page, 'touch');
});

test('holding the stick back blocks by itself (no guard button)', async ({ page }) => {
  await boot(page, 'autostart,cpu=off,seed=2,touch'); await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  const td = touchDriver(page), { stick: { center: c, radius: R } } = await layout(page), LEFT = 1;
  await td.down(1, c.cx, c.cy);
  await td.move(1, c.cx - 0.6 * R, c.cy); // left = away from the opponent
  await page.waitForFunction((left) => window.__sb.held === left, LEFT);
  await sb(page, () => { // the other one gives him a strong blow, from as near as he can be: a computer would choose by itself, and a low one is not for who stands
    const [a, b] = window.__sb.state.fighters; a.x = 400; b.x = 480;
    Object.assign(b, { action: 'attack', moveId: 'H', actionTick: 0, moveConnect: null });
  });
  await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'blockstun');
  const mine = await sb(page, () => window.__sb.log.filter((e) => e.type === 'hit' && e.defender === 0).map((e) => [e.move, e.blocked]));
  expect(mine).toEqual([['H', true]]);
  await shot(page, 'block');
});

test('holding the stick up keeps jumping', async ({ page }) => {
  await boot(page, HASH);
  await page.evaluate(() => {
    window.__jumps = 0; let was = false;
    const w = () => {
      const j = window.__sb.state.fighters[0].action === 'jumpsquat';
      if (j && !was) window.__jumps += 1;
      was = j; requestAnimationFrame(w);
    };
    w();
  });
  const td = touchDriver(page);
  const { stick: { center: c, radius: R } } = await layout(page);
  await td.down(1, c.cx, c.cy);
  await td.move(1, c.cx, c.cy - 0.8 * R); // up, and then the finger rests
  await page.waitForFunction(() => window.__jumps >= 3, null, { timeout: 15_000 });
});
