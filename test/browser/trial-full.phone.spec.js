import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';

// The whole picture of the game in the trial page: the painted stable, wide, with its two lanterns, the bodies, and in front of them bars, blood and buttons.
// The machine of the tests has no graphics card: this says that it works and how it looks, not how fast it is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZES = { phone: { width: 844, height: 390 }, desktop: { width: 1280, height: 720 } };
const LOOKS = { near: [170, 1, 800], far: [1150, 0.75, 800], left: [170, 1, 135], right: [170, 1, 1465], lantern: [170, 1, 400] }; // [how far apart, the size, round where]

async function open(page, hash) {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`./trial/#touch,full,${hash}`);
  await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 });
  return errors;
}
// Holds the two so far apart, `poses` what each does, until the camera is there.
async function hold(page, [apart, zoom, mid], poses = [{}, {}]) {
  await page.evaluate(([apart, mid, poses]) => {
    const t = window.__trial; clearInterval(window.held);
    const set = () => t.state.fighters.forEach((f, i) => { t.state.hitstop = 1000; Object.assign(f, { x: mid + (i ? 1 : -1) * apart / 2, y: 0, vy: 0, facing: i ? -1 : 1, action: 'idle', actionTick: 0, moveId: null, moveConnect: null, crouching: false, meter: 600 }, poses[i]); });
    set(); window.held = setInterval(set, 4);
  }, [apart, mid, poses]);
  await page.waitForFunction((zoom) => Math.abs(window.__trial.camera.zoom - zoom) < 0.002, zoom, { timeout: 20_000 });
  await page.waitForTimeout(700);
}
for (const [name, size] of Object.entries(SIZES)) for (const view of ['model', 'drawn']) test(`the whole picture, ${view}, ${name}`, async ({ page }) => {
  await page.setViewportSize(size); const errors = await open(page, `view=${view}`);
  for (const [look, what] of Object.entries(LOOKS)) { await hold(page, what); await shot(page, `full-${view}-${look}-${name}`); }
  // the page's own numbers and buttons cover neither the bars of the fight nor the buttons of the game
  const { boxes, free } = await page.evaluate(() => {
    const { light, super: pill } = window.__trial.layout.buttons, { stick, R } = window.__trial.layout, k = Math.min(innerWidth / 960, innerHeight / 540);
    return { boxes: ['bar', 'buttons'].map((id) => { const { left, right, top, bottom } = document.getElementById(id).getBoundingClientRect(); return { id, left, right, top, bottom }; }),
      free: { left: stick.center.cx + R, right: Math.min(light.cx - light.r, pill.x), top: (innerHeight - 540 * k) / 2 + 440 * k, bottom: innerHeight } };
  });
  for (const b of boxes) expect(b.left >= free.left && b.right <= free.right && b.top >= free.top && b.bottom <= free.bottom, JSON.stringify({ b, free })).toBe(true);
  expect(errors).toEqual([]);
});
for (const drops of ['soft', 'painted']) test(`the whole picture: the blood on the model, ${drops}`, async ({ page }) => {
  await page.setViewportSize(SIZES.phone); const errors = await open(page, `view=model,blood=${drops}`);
  const near = [100, 1, 460], hit = [{ action: 'attack', moveId: 'H', actionTick: 12 }, { action: 'hitstun', actionTick: 6 }];
  await hold(page, near, hit);
  for (const [name, after] of [['air', 9], ['floor', 55]]) {
    await page.evaluate((after) => {
      const t = window.__trial, s = t.state, from = s.tick; Object.defineProperty(s, 'tick', { get: () => from, set() {}, configurable: true, enumerable: true });
      t.effects.add({ type: 'hit', attacker: 0, defender: 1, move: 'H', moveId: 'H', damage: 90, x: 470, y: 130, blocked: false }, s);
      Object.defineProperty(s, 'tick', { get: () => from + after, set() {}, configurable: true, enumerable: true });
    }, after);
    await page.waitForTimeout(400); expect(await page.evaluate(() => window.__trial.effects.count('blood'))).toBeGreaterThan(5);
    await shot(page, `full-blood-${drops}-${name}`);
  }
  expect(errors).toEqual([]);
});
test('the button goes from one, to two, to the whole picture, and back', async ({ page }) => {
  await page.setViewportSize(SIZES.phone); await page.goto('./trial/#touch'); await page.waitForFunction(() => window.__trial?.scene, null, { timeout: 30_000 });
  const two = page.locator('#two');
  await expect(two).toHaveText('UNO'); await two.click(); await expect(two).toHaveText('DUE'); await two.click(); await expect(two).toHaveText('TUTTO');
  await expect(page.locator('#view')).toHaveText('SOLO 3D'); expect(await page.evaluate(() => window.__trial.report().includes('tutta la scena') || window.__trial.mode.full)).toBe(true);
  await two.click(); await expect(two).toHaveText('UNO');
});
