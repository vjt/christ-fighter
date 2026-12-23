import { expect, test } from '@playwright/test';
import { boot, endMatch, press, sb, shot } from './helpers.js';

// 3D for everybody: the page as it is opened, without a flag. What the player may choose instead, and what he has where the models do not come.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const PAIR = 'p1=babbo,p2=babbo,cpu=off,seed=1,touch', NOW = 'GIOCA SUBITO, DIPINTI', SIZES = [[568, 320], [844, 390], [1920, 1080]];
const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
const title = async (page) => { const { errors } = await boot(page, PAIR, { asIs: true }); await page.waitForFunction(() => window.__sb.artReady); return errors; };
const toFight = (page) => press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'), solid = (page) => sb(page, () => window.__sb.solid);
// The page that is open at each size, all of it on the screen: the pictures that people look at.
async function everySize(page, name) {
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await page.waitForFunction(() => !document.fullscreenElement); // a window that is full screen has one size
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
  const errors = await title(page), of = (name) => page.getByRole('button', { name: `GRAFICA: ${name}` }), again = async () => { await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); };
  await toFight(page); await inFight(page); await page.keyboard.press('Escape'); await of('ALTA').click(); await of('LEGGERA').click(); await expect(of('DIPINTA')).toBeVisible();
  await press(page, 'RIPRENDI'); await page.waitForTimeout(500); expect(await solid(page), 'this match stays as it began').toEqual({ count: 1, on: true });
  await again(); expect(await solid(page)).toEqual({ count: 0, on: false }); expect(models.length).toBe(1);
  const tick = await sb(page, () => { window.chip = document.querySelectorAll('body > .sheet')[1].getContext('webgl2').getExtension('WEBGL_lose_context'); window.chip.loseContext(); return window.__sb.state.tick; });
  await page.waitForFunction((t) => window.__sb.state.tick > t + 60, tick, { timeout: 5000 }); expect(await sb(page, () => window.__sb.paused)).toBe(false);
  await sb(page, () => window.chip.restoreContext()); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await expect(of('DIPINTA')).toBeVisible(); await everySize(page, 'pause'); await of('DIPINTA').click(); await expect(of('ALTA')).toBeVisible();
  await press(page, 'RIPRENDI'); await page.waitForTimeout(500); expect((await solid(page)).on, 'nor does this one change').toBe(false);
  await again(); expect(await solid(page)).toEqual({ count: 1, on: true }); expect(errors.filter((e) => !/context/i.test(e))).toEqual([]);
});
test('who saves data is painted: nothing of the 3D is asked for until he chooses it', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }));
  const asked = []; page.on('request', (r) => { if (/solid|three|\.glb/.test(r.url())) asked.push(r.url()); });
  const errors = await title(page); await toFight(page); await inFight(page); expect([await solid(page), asked]).toEqual([null, []]);
  await page.keyboard.press('Escape'); await press(page, 'GRAFICA: DIPINTA', 'RIPRENDI'); await page.waitForTimeout(300); expect(asked, 'not in the middle of a match').toEqual([]);
  await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); expect((await solid(page)).on).toBe(true); expect(errors).toEqual([]);
});
test('a line where neither the models nor the code of a fight have come: the way to play now is there at once, nobody presses it for him, and the match begins painted', async ({ page }) => {
  let code; const slow = new Promise((go) => { code = go; }); await page.route('**/src/render/fight.js', async (r) => { await slow; await r.continue(); }); await page.route('**/*.glb', () => { /* it never comes */ });
  const errors = await title(page); await toFight(page); const now = page.getByRole('button', { name: NOW }), at = () => sb(page, () => [window.__sb.screen, window.__sb.state.tick]);
  await expect(now).toBeVisible({ timeout: 1000 }); await expect(page.getByRole('progressbar', { name: 'ARRIVANO…' })).toBeVisible(); await everySize(page, 'waits'); await page.setViewportSize({ width: 844, height: 390 });
  code(); await page.waitForTimeout(1500); expect(await at(), 'nobody goes on for him').toEqual(['loading', 0]); await expect(now).toBeVisible();
  await now.click(); await inFight(page); expect((await solid(page)).on).toBe(false); expect(errors).toEqual([]);
});
test('after a match in 3D that went by fits and starts the page names the next one down, and it is all on the smallest screen', async ({ page }) => {
  const errors = await title(page); await toFight(page); await inFight(page); await page.waitForTimeout(3000); // the machine of the tests has no graphics card: it is slow enough
  // lost on the Scala Santa to a finisher: the most lines that the page may have
  await sb(page, () => { const { state: s, game } = window.__sb; game.ladder = { rungs: ['babbo', 'bue'], at: 0 }; s.phase = 'matchEnd'; s.phaseTicks = 119; s.result = { winner: 1, fatality: 'pacco_regalo', forgiven: false }; });
  await expect(page.getByText('Va a scatti? Prova GRAFICA: LEGGERA')).toBeVisible(); expect(await page.locator('#ui .panel > p').count()).toBe(3); await everySize(page, 'result'); expect(errors).toEqual([]);
});
