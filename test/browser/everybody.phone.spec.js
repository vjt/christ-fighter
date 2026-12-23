import { expect, test } from '@playwright/test';
import { boot, endMatch, press, sb, shot, touchDriver } from './helpers.js';

// 3D for everybody: the page as it is opened, without a flag. What the player may choose instead, and what he has where the models do not come.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const PAIR = 'p1=babbo,p2=babbo,cpu=off,seed=1,touch', NOW = 'GIOCA SUBITO, DIPINTI', SIZES = [[568, 320], [844, 390], [1920, 1080]];
const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
const title = async (page) => { const { errors } = await boot(page, PAIR, { asIs: true }); await page.waitForFunction(() => window.__sb.artReady); return errors; };
const toFight = (page) => press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'), solid = (page) => sb(page, () => window.__sb.solid);
async function windowed(page) { await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await page.waitForFunction(() => !document.fullscreenElement); } // a window that is full screen has one size
// The page that is open at each size, all of it on the screen: the pictures that people look at.
async function everySize(page, name) {
  await windowed(page);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(400); await shot(page, `everybody-${name}-${width}`);
    for (const b of await page.locator('#ui .panel > *:visible').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, `${name} ${width}: ${await b.textContent()} ${JSON.stringify(r)}`).toBe(true); }
  }
}

test('the page without a flag: the match is in 3D', async ({ page }) => {
  const errors = await title(page); await toFight(page); await inFight(page); expect(await solid(page)).toEqual({ count: 1, on: true }); expect(errors).toEqual([]);
});
test('GRAFICA: DIPINTA counts from the next match, and so does the way back; painted, the chip is free, and the match goes on without it', async ({ page }) => {
  const models = []; page.on('request', (r) => { if (r.url().endsWith('.glb')) models.push(r.url()); });
  const errors = await title(page), of = (name) => page.getByRole('button', { name: `GRAFICA: ${name}`, exact: true }), again = async () => { await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); };
  await toFight(page); await inFight(page); await page.keyboard.press('Escape'); await of('ALTA').click(); await of('LEGGERA').click(); await expect(of('DIPINTA (DAL PROSSIMO)'), 'this match is in 3D').toBeVisible(); await everySize(page, 'pause-3d');
  await press(page, 'RIPRENDI'); await page.waitForTimeout(500); expect(await solid(page), 'this match stays as it began').toEqual({ count: 1, on: true });
  await again(); expect(await solid(page)).toEqual({ count: 0, on: false }); const asked = models.length; expect(new Set(models).size, 'nobody twice').toBe(asked);
  const tick = await sb(page, () => { window.chip = document.querySelectorAll('body > .sheet')[1].getContext('webgl2').getExtension('WEBGL_lose_context'); window.chip.loseContext(); return window.__sb.state.tick; });
  await page.waitForFunction((t) => window.__sb.state.tick > t + 60, tick, { timeout: 5000 }); expect(await sb(page, () => window.__sb.paused)).toBe(false);
  await sb(page, () => window.chip.restoreContext()); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await expect(of('DIPINTA')).toBeVisible(); await of('DIPINTA').click(); await expect(of('ALTA (DAL PROSSIMO)'), 'and this one is not').toBeVisible(); await everySize(page, 'pause');
  await press(page, 'RIPRENDI'); await page.waitForTimeout(500); expect((await solid(page)).on, 'nor does this one change').toBe(false); expect(models.length, 'painted, nobody is asked for').toBe(asked);
  await again(); expect(await solid(page)).toEqual({ count: 1, on: true }); expect(errors.filter((e) => !/context/i.test(e))).toEqual([]);
});
test('who saves data is painted: nothing of the 3D is asked for until he chooses it', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }));
  const asked = []; page.on('request', (r) => { if (/solid|three|\.glb/.test(r.url())) asked.push(r.url()); });
  const errors = await title(page); await toFight(page); await inFight(page); expect([await solid(page), asked]).toEqual([null, []]);
  await page.keyboard.press('Escape'); await press(page, 'GRAFICA: DIPINTA', 'RIPRENDI'); await page.waitForTimeout(300); expect(asked, 'not in the middle of a match').toEqual([]);
  await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); expect((await solid(page)).on).toBe(true); expect(errors).toEqual([]);
});
// The models are on their way until `come()`; the last button before the wait is still to be pressed.
async function waitFor3d(page) { let come; const slow = new Promise((go) => { come = go; }); await page.route('**/*.glb', async (r) => { await slow; await r.continue().catch(() => { /* given up */ }); }); return () => come(); }
const beforeIt = (page) => press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'), where = (page) => sb(page, () => [window.__sb.screen, window.__sb.state.tick]);
test('a line where neither the models nor the code of a fight have come: after a second, and not before, there is a way to play now; it looks like any other button, it is not the way on, nothing moves when it comes, and the match begins painted', async ({ page }) => {
  let code; const slow = new Promise((go) => { code = go; }); await page.route('**/src/render/fight.js', async (r) => { await slow; await r.continue(); }); await waitFor3d(page);
  const errors = await title(page); await beforeIt(page); await expect(page.locator('.guide')).toBeVisible(); const now = page.getByRole('button', { name: NOW });
  const [took, before, after] = await page.evaluate((name) => new Promise((done) => {
    const of = (text) => [...document.querySelectorAll('#ui button')].find((b) => b.textContent === text), high = () => document.querySelector('#ui progress').getBoundingClientRect().top; let first = null;
    const t0 = performance.now(), look = () => { const b = of(name); first ??= document.querySelector('#ui progress') && high(); if (b && !b.disabled) done([performance.now() - t0, first, high()]); else requestAnimationFrame(look); }; of('BOTTE!').click(); look();
  }), NOW);
  expect(took).toBeGreaterThanOrEqual(1000); expect(after, 'the bar stays where it was').toBe(before); await expect(now).toBeVisible(); await expect(now).not.toBeFocused(); expect(await page.locator('#ui [data-main]').count()).toBe(0); await expect(page.getByRole('progressbar', { name: 'ARRIVANO…' })).toBeVisible();
  await windowed(page); await page.setViewportSize({ width: 800, height: 380 }); await page.waitForTimeout(400); expect(await now.isVisible(), 'a window that changes its size does not begin the second again').toBe(true);
  await everySize(page, 'waits'); await page.setViewportSize({ width: 844, height: 390 }); code(); await page.waitForTimeout(1500); expect(await where(page), 'nobody goes on for him').toEqual(['loading', 0]); await expect(now).toBeVisible();
  await now.click(); await inFight(page); expect((await solid(page)).on).toBe(false); expect(errors).toEqual([]);
});
const PADS = () => { window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; };
const WAYS = {
  Enter: (page) => ({ down: () => page.keyboard.down('Enter'), up: () => page.keyboard.up('Enter'), move: () => page.keyboard.press('ArrowDown') }),
  A: (page) => { const set = (b, on) => page.evaluate(([b, on]) => { window.__pad.buttons[b] = { pressed: on, value: +on }; }, [b, on]); return { down: () => set(0, true), up: () => set(0, false), async move() { await set(13, true); await page.waitForTimeout(150); await set(13, false); } }; },
};
// The first press on the page of the commands says only what he has in his hands now.
async function inHand(page, { down, up }) { const guide = page.locator('.guide'); await expect(guide).toHaveClass(/touch/); await down(); await page.waitForTimeout(100); await up(); await expect(guide).not.toHaveClass(/touch/); await page.waitForTimeout(100); }
for (const [name, way] of Object.entries(WAYS)) test(`${name}, held and pressed again and again through the wait, chooses nothing: the match is in 3D`, async ({ page }) => {
  if (name === 'A') await page.addInitScript(PADS);
  const come = await waitFor3d(page), errors = await title(page), { down, up } = way(page), now = page.getByRole('button', { name: NOW }); await beforeIt(page); await inHand(page, { down, up });
  await down(); await expect.poll(async () => (await where(page))[0]).toBe('loading'); await expect(now).toBeVisible(); for (let i = 0; i < 5; i++) { await down(); await page.waitForTimeout(60); }
  expect(await where(page), 'held').toEqual(['loading', 0]); for (let i = 0; i < 5; i++) { await up(); await page.waitForTimeout(80); await down(); await page.waitForTimeout(80); } expect(await where(page), 'pressed').toEqual(['loading', 0]); await expect(now).toBeVisible(); await up();
  come(); await inFight(page); expect((await solid(page)).on).toBe(true); expect(errors).toEqual([]);
});
for (const [name, way] of Object.entries(WAYS)) test(`${name}, once he has moved to the button: the match begins painted`, async ({ page }) => {
  if (name === 'A') await page.addInitScript(PADS);
  await waitFor3d(page); const errors = await title(page), { down, up, move } = way(page), now = page.getByRole('button', { name: NOW }); await beforeIt(page); await inHand(page, { down, up });
  await down(); await page.waitForTimeout(100); await up(); await expect(now).toBeVisible(); await move(); await expect(now).toBeFocused(); await down(); await page.waitForTimeout(100); await up(); await inFight(page); expect((await solid(page)).on).toBe(false); expect(errors).toEqual([]);
});
test('a finger that is down where the way to play now comes, before it does, does nothing when it goes up, though the browser gives the tap to what is there then', async ({ page }) => {
  await waitFor3d(page); const errors = await title(page), td = touchDriver(page), now = page.getByRole('button', { name: NOW }); await beforeIt(page); await expect(page.locator('.guide')).toBeVisible();
  const [under, at] = await page.evaluate(() => new Promise((done) => {
    let at = null, under = ''; [...document.querySelectorAll('#ui button')].find((b) => b.textContent === 'BOTTE!').click();
    const look = () => {
      const b = document.querySelector('#ui progress ~ button'); if (!b) { requestAnimationFrame(look); return; }
      if (!at) { const r = b.getBoundingClientRect(); at = [r.x + r.width / 2, r.y + r.height / 2]; const e = document.elementFromPoint(...at); under = e.tagName; e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }
      if (b.disabled) requestAnimationFrame(look); else { b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); done([under, at]); }
    }; look();
  }));
  expect(under, 'the finger was there before it').toBe('SECTION'); await page.waitForTimeout(200); expect(await where(page)).toEqual(['loading', 0]); await expect(now).toBeVisible();
  await td.tap(...at); await inFight(page); expect((await solid(page)).on).toBe(false); expect(errors).toEqual([]);
});
test('beside FEEDBACK too the longest words of GRAFICA are all on the screen, in the pause and after a match', async ({ page }) => {
  await page.route((url) => url.pathname === '/', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace('<head>', `<head><link rel="canonical" href="${new URL('/', route.request().url()).href}">`) }); });
  await page.addInitScript(() => localStorage.setItem('sb-detail', 'painted')); const errors = await title(page); await toFight(page); await inFight(page); await page.keyboard.press('Escape'); await press(page, 'GRAFICA: DIPINTA', 'GRAFICA: ALTA');
  const long = page.getByRole('button', { name: 'GRAFICA: LEGGERA (DAL PROSSIMO)', exact: true }); await expect(long).toBeVisible(); await expect(page.getByRole('button', { name: 'FEEDBACK' })).toBeVisible(); await everySize(page, 'pause-feedback');
  await press(page, 'RIPRENDI'); await endMatch(page, 0); await expect(long).toBeVisible(); await everySize(page, 'result-feedback'); expect(errors).toEqual([]);
});
test('after a match in 3D that went by fits and starts the page names the next one down, and it is all on the smallest screen', async ({ page }) => {
  const errors = await title(page); await toFight(page); await inFight(page); await page.waitForTimeout(3000); // the machine of the tests has no graphics card: it is slow enough
  // lost on the Scala Santa to a finisher: the most lines that the page may have
  await sb(page, () => { const { state: s, game } = window.__sb; game.ladder = { rungs: ['babbo', 'bue'], at: 0 }; s.phase = 'matchEnd'; s.phaseTicks = 119; s.result = { winner: 1, fatality: 'pacco_regalo', forgiven: false }; });
  await expect(page.getByText('Va a scatti? Prova GRAFICA: LEGGERA')).toBeVisible(); expect(await page.locator('#ui .panel > p').count()).toBe(3); await everySize(page, 'result'); expect(errors).toEqual([]);
});
