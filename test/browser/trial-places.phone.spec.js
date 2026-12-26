import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';

// The places of the fights in the trial page, drawn by the stage of the places (src/render/arenas/): the two in 3D before each, near each other and far apart, at both
// ends, on a telephone and on a desktop. The machine of the tests has no graphics card: this says that it works and how it looks, not how fast it is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZES = { phone: { width: 844, height: 390 }, desktop: { width: 1280, height: 720 } };
const LOOKS = { near: [170, 1, 800], far: [1150, 0.75, 800], left: [170, 1, 135], right: [170, 1, 1465] }; // [how far apart, the size, round where]
const PLACES = ['workshop', 'grotto', 'pole', 'golgotha', 'newsroom', 'school', 'observatory', 'convent'], WHO = 'babbo'; // he is the one who is there in 3D

// Holds the two so far apart until the camera is there.
async function hold(page, [apart, zoom, mid]) {
  await page.evaluate(([apart, mid]) => {
    const t = window.__trial; clearInterval(window.held);
    const set = () => t.state.fighters.forEach((f, i) => { t.state.hitstop = 1000; Object.assign(f, { x: mid + (i ? 1 : -1) * apart / 2, y: 0, vy: 0, facing: i ? -1 : 1, action: 'idle', actionTick: 0, moveId: null, moveConnect: null, crouching: false, meter: 600 }); });
    set(); window.held = setInterval(set, 4);
  }, [apart, mid]);
  await page.waitForFunction((zoom) => Math.abs(window.__trial.camera.zoom - zoom) < 0.002, zoom, { timeout: 20_000 });
  await page.waitForTimeout(700);
}
for (const place of PLACES) for (const [name, size] of Object.entries(SIZES)) test(`${place}, with the two in 3D, ${name}`, async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize(size);
  await page.goto(`./trial/#touch,full,view=model,char=${WHO},place=${place}`);
  await page.waitForFunction((id) => window.__trial?.scene && window.__trial.drawnReady && window.__trial.stage.ready && window.__trial.stage.place.id === id, place, { timeout: 30_000 });
  expect(await page.evaluate(() => window.__trial.where)).toBe(place);
  for (const [look, what] of Object.entries(LOOKS)) { await hold(page, what); await shot(page, `place-${place}-${look}-${name}`); }
  // what moves by itself moves: two pictures of the same place of the camera, some ticks apart, are not the same
  const before = await page.screenshot(); await page.evaluate(() => { window.__trial.state.tick += 40; }); await page.waitForTimeout(300);
  expect(Buffer.compare(before, await page.screenshot())).not.toBe(0);
  // the report says where they are and what the place takes
  expect(await page.evaluate(() => window.__trial.report())).toMatch(new RegExp(`luogo: ${place}, \\d+ kB da scaricare, [\\d,]+ MB di piani`));
  expect(errors).toEqual([]);
});
