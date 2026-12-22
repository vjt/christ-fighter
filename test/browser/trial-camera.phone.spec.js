import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';

// The camera that moves away, in the trial page: two who fight, in one kind of drawing.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZES = { phone: { width: 844, height: 390 }, desktop: { width: 1280, height: 720 } };
// [how far apart, the size of the picture, where, and how high the left one jumps]
const LOOKS = { near: [170, 1], middle: [600, 0.922], far: [1150, 0.75], jump: [300, 1, 185], corner: [170, 1, 0, 1465], left: [170, 1, 0, 135] };

async function open(page, hash) {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`./trial/#touch,two,${hash}`);
  await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 });
  return errors;
}
// Holds the two so far apart around `mid`, until the camera has got there.
async function hold(page, [apart, zoom, y = 0, mid = 800]) {
  await page.evaluate(([apart, y, mid]) => {
    const t = window.__trial; clearInterval(window.held);
    const set = () => t.state.fighters.forEach((f, i) => { t.state.hitstop = 1000; Object.assign(f, { x: mid + (i ? 1 : -1) * apart / 2, y: i ? 0 : y, vy: 0, facing: i ? -1 : 1, action: y && !i ? 'jump' : 'idle', actionTick: y && !i ? 14 : 0, moveId: null, crouching: false }); });
    set(); window.held = setInterval(set, 4);
  }, [apart, y, mid]);
  await page.waitForFunction((zoom) => Math.abs(window.__trial.camera.zoom - zoom) < 0.002, zoom, { timeout: 20_000 });
  await page.waitForTimeout(700);
}
// What one frame asks of the flat canvases and of the graphics card.
const calls = (page) => page.evaluate(() => {
  const P = CanvasRenderingContext2D.prototype, names = Object.getOwnPropertyNames(P).filter((k) => typeof Object.getOwnPropertyDescriptor(P, k).value === 'function' && k !== 'constructor'), old = {}; let flat = 0;
  for (const k of names) { old[k] = P[k]; P[k] = function (...a) { flat += 1; return old[k].apply(this, a); }; }
  try { window.__trial.draw(); } finally { Object.assign(P, old); }
  return { flat, card: window.__trial.mode.view === 'model' ? window.__trial.scene.calls : 0 };
});

// How bright the coat of each of the two is, 0 to 255: the mean of what is red round the middle of the first, and of what is blue round the other's: he is his double.
const coats = (page) => page.evaluate(() => {
  const t = window.__trial, h = innerHeight, k = t.view.model.scale, c = new OffscreenCanvas(innerWidth, h), g = c.getContext('2d'); t.draw(); g.drawImage(document.getElementById('model'), 0, 0, innerWidth, h);
  return t.state.fighters.map((f, i) => {
    const own = i ? 2 : 0, others = i ? [0] : [1, 2], { x, y } = t.onPage('model', f.x, f.y + 110), r = 55 * k, { data } = g.getImageData(x - r, y - r, 2 * r, 2 * r); let sum = 0, n = 0;
    for (let at = 0; at < data.length; at += 4) { const c = data[at + own]; if (data[at + 3] > 200 && c > 30 && others.every((k) => c > 1.6 * data[at + k])) { sum += c; n += 1; } }
    return { bright: Math.round(sum / n), part: n / (data.length / 4) };
  });
});
for (const [name, size] of Object.entries(SIZES)) for (const view of ['drawn', 'model']) test(`the camera moves away, ${view}, ${name}`, async ({ page }) => {
  await page.setViewportSize(size); const errors = await open(page, `view=${view}`), floors = [], all = {};
  for (const [look, what] of Object.entries(LOOKS)) {
    await hold(page, what); await shot(page, `camera-${view}-${look}-${name}`);
    const at = await page.evaluate((view) => { const t = window.__trial; return t.state.fighters.map((f) => t.onPage(view, f.x, 0)); }, view); floors.push(at[0].y);
    for (const { x } of at) expect(x > 30 && x < size.width - 30, `${look}: ${x}`).toBe(true);
    console.log(view, name, look, JSON.stringify(await calls(page)));
    if (view === 'model') { // under one lantern: who is far is darker, and his coat still has its colour
      const seen = await coats(page); console.log(name, look, JSON.stringify(seen)); all[look] = seen;
      const shaded = { corner: 1, left: 0 }[look]; // at a wall the one behind stands in the shadow of the other
      seen.forEach(({ bright, part }, i) => { expect(bright, `${look}: the coat of ${i}`).toBeGreaterThan(i === shaded ? 68 : 85); expect(part, `${look}: the coat of ${i}`).toBeGreaterThan(0.15); });
    }
  }
  if (view === 'model') expect(all.near[0].bright, 'near the lantern is brighter').toBeGreaterThan(all.far[0].bright * 1.1);
  expect(Math.max(...floors) - Math.min(...floors)).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});
test('the camera: side by side the stage is that of today; with less movement one size; #zoom chooses how far', async ({ page }) => {
  await page.setViewportSize(SIZES.phone); await open(page, 'view=both,zoom=0.85');
  const start = () => page.evaluate(() => window.__trial.state.fighters.map((f) => f.x)), begin = () => page.evaluate(() => window.__trial.begin());
  await begin(); expect(Math.max(...await start())).toBeLessThan(700);
  await page.locator('#view').click(); await expect(page.locator('#view')).toHaveText('SOLO DISEGNO'); expect(Math.max(...await start())).toBeGreaterThan(800);
  await hold(page, [1150, 0.85]);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await hold(page, [170, 0.913]); await hold(page, [1150, 0.913]); await shot(page, 'camera-calm-phone');
});
