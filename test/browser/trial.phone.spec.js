import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';

// The page of the two Babbos (docs/model.md). The machine has no graphics card: this says that it works and how it looks, not how fast it is.
// One pixel for a pixel: drawn by the processor, at the density of a phone a frame takes half a second.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });

async function open(page, hash = '') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`./trial/#touch${hash}`);
  await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 });
  return errors;
}
// Holds him as `what` says ({ action, moveId, actionTick, y, facing }): the game stands still, what is drawn does not.
const hold = async (page, what) => {
  await page.evaluate((what) => {
    const { state } = window.__trial; clearInterval(window.held); window.__trial.mode.win = !!what.win;
    const set = () => { Object.assign(state.fighters[0], { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); state.hitstop = 1000; }; // many ticks go in one frame here
    set(); window.held = setInterval(set, 4);
  }, what);
  await page.waitForTimeout(500);
};
const move = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
// How far each of the two goes on the screen: { drawn, model }, each { top, low } in units of the game over the floor, { left, right } in px.
const reach = (page) => page.evaluate(async () => {
  const from = (p) => import(new URL(`../src/render/${p}`, location.href).href), { drawFighter } = await from('skin-dummy.js'), { castOf } = await from('figures/cast.js'), t = window.__trial, h = innerHeight;
  const box = (name, paint) => {
    const view = t.view[name], { x, y: floor } = t.onPage(name, t.middle, 0), from = x - (t.middle * view.scale + view.offX); // `from`: where this side begins
    const c = new OffscreenCanvas(view.w, h), g = c.getContext('2d'); paint(g, view);
    const { data } = g.getImageData(0, 0, view.w, h); let top = h, low = 0, left = view.w, right = 0;
    for (let y = 0; y < h; y++) for (let i = 0; i < view.w; i++) if (data[4 * (y * view.w + i) + 3] > 200) { top = Math.min(top, y); low = Math.max(low, y + 1); left = Math.min(left, i); right = Math.max(right, i + 1); }
    return { top: Math.round((floor - top) / view.scale), low: Math.round((floor - low) / view.scale), left: Math.round(from + left), right: Math.round(from + right) };
  };
  return {
    drawn: box('drawn', (g, view) => drawFighter(g, view, castOf(t.state, [t.state.fighters[0]], [t.poses[0]])[0], { art: t.art })),
    model: box('model', (g, view) => { t.draw(); g.drawImage(document.getElementById('model'), 0, 0, view.w, h); }),
  };
});
const POSES = { idle: { action: 'idle' }, kick: move('K2', 13), jump: { action: 'jump', y: 150, vy: 1, actionTick: 14 }, left: { action: 'idle', facing: -1 }, punch: move('cU', 9), crouch: { action: 'crouch' }, block: { action: 'blockstun', stun: 60 }, jab: move('L1', 5), cross: move('H', 15), sweep: move('cH', 9) };
// Both stand on the floor (`y`: how high the game has them), are as tall, and nothing covers them: `name` is what is held.
async function compare(page, name) {
  const { drawn, model } = await reach(page), { edge, split, head, under, y } = await page.evaluate((top) => { const { light, super: s } = window.__trial.layout.buttons; return { y: window.__trial.state.fighters[0].y, edge: Math.min(light.cx - light.r, s.x), split: window.__trial.view.drawn.w, head: window.__trial.onPage('model', 0, top).y, under: document.getElementById('bar').getBoundingClientRect().bottom }; }, model.top);
  console.log(name, JSON.stringify({ drawn, model, split, edge }));
  for (const [who, { low }] of Object.entries({ drawn, model })) expect(Math.abs(low - y), `${name}: ${who} on the floor`).toBeLessThanOrEqual(6);
  expect(Math.abs(drawn.top - model.top), `${name}: the same height`).toBeLessThanOrEqual(8);
  expect(model.right, `${name}: clear of the buttons`).toBeLessThanOrEqual(edge);
  expect(head, `${name}: under the numbers`).toBeGreaterThanOrEqual(under);
  expect(model.left, `${name}: on its own side`).toBeGreaterThan(split); expect(drawn.right, `${name}: on its own side`).toBeLessThan(split);
}

test('the two Babbos, on a phone: the same poses, the same floor, nothing over them', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(1500);
  for (const [name, what] of Object.entries(POSES)) { await hold(page, what); await compare(page, name); await shot(page, `trial-${name}`); }
  expect(errors).toEqual([]);
});

test('the page of the two Babbos: the lantern under the finger, the buttons, the numbers', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(1500);
  // the lantern goes with the finger, on both sides, and that finger is no command
  const was = await page.evaluate(() => ({ ...window.__trial.lamp }));
  const box = page.viewportSize(), at = await page.evaluate(() => { const t = window.__trial; return t.onPage('drawn', t.middle + t.lamp.x, t.lamp.y); });
  await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x + 150, at.y + 30, { steps: 5 }); await page.mouse.up();
  const now = await page.evaluate(() => ({ ...window.__trial.lamp }));
  expect(now.x - was.x).toBeGreaterThan(100); expect(now.y).toBeLessThan(was.y);
  await page.waitForTimeout(300);
  await shot(page, 'trial-lantern');

  await page.locator('#view').click(); await expect(page.locator('#view')).toHaveText('SOLO DISEGNO'); await expect(page.locator('#model')).toBeHidden();
  await page.waitForTimeout(1500);
  await page.locator('#view').click(); await expect(page.locator('#view')).toHaveText('SOLO 3D');
  await page.waitForTimeout(1500);
  await shot(page, 'trial-model');
  await page.locator('#shadow').click(); await expect(page.locator('#shadow')).toHaveText('OMBRA NO');
  await page.waitForTimeout(1500);
  await shot(page, 'trial-noshadow');
  await page.locator('#shadow').click();
  await page.locator('#two').click(); await expect(page.locator('#two')).toHaveText('DUE');
  await page.waitForTimeout(2500);
  await shot(page, 'trial-two');
  const text = await page.evaluate(() => window.__trial.report());
  console.log(text);
  for (const line of ['TUTTI E DUE, uno, con ombra: ', 'SOLO DISEGNO, uno: ', 'SOLO 3D, uno, con ombra: ', 'SOLO 3D, uno, senza ombra: ', 'SOLO 3D, due, con ombra: ']) expect(text).toContain(line);
  expect(text).toMatch(/disegno 0,\d*[1-9]\d* MB, 3D [1-9],\d+ MB/);
  for (const b of await page.locator('#buttons button:visible').all()) { const r = await b.boundingBox(); expect(r.height).toBeGreaterThanOrEqual(48); expect(r.x + r.width).toBeLessThanOrEqual(box.width); }
  expect(errors).toEqual([]);
});

test('close, as on a large screen: the same height and the same floor, the lantern on either side', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const errors = await open(page);
  for (const name of ['idle', 'kick', 'jump', 'left', 'punch']) {
    await hold(page, POSES[name]); await compare(page, name);
    for (const [side, x] of [['left', -150], ['right', 150]]) {
      await page.evaluate((x) => { window.__trial.lamp.x = x; }, x); await page.waitForTimeout(250);
      await shot(page, `trial-close-${name}-lamp-${side}`);
    }
  }
  expect(errors).toEqual([]);
});

// Not a check: the poses close and alone, to look at, both ways.
const CLOSE = {
  idle: { action: 'idle' }, crouch: { action: 'crouch' }, jab: move('L1', 5), cross: move('L3', 9), heavy: move('H', 11), kick: move('K1', 8), kickH: move('K2', 12), csweep: move('cH', 9), uppercut: move('cU', 9),
  block: { action: 'blockstun', stun: 60 }, hit: { action: 'hitstun', stun: 60, actionTick: 8 }, win: { action: 'idle', win: true }, down: { action: 'down', actionTick: 15 },
};
for (const [side, facing] of [['right', 1], ['left', -1]]) test(`the poses of the model, close, facing ${side}`, async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const errors = await open(page, ',view=model');
  for (const [name, what] of Object.entries(CLOSE)) {
    await hold(page, { ...what, facing });
    const { x, y } = await page.evaluate(() => { const t = window.__trial; return t.onPage('model', t.state.fighters[0].x, t.state.fighters[0].y); });
    await shot(page, `trial-pose-${name}-${side}`, { x: x - 200, y: Math.max(0, y - 400), width: 440, height: 440 });
  }
  expect(errors).toEqual([]);
});
