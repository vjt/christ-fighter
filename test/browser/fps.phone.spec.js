import { test, expect } from '@playwright/test';
import { boot, endMatch, sb, shot } from './helpers.js';

const NOTCH = 59, LOW = 21;
// The box of the counter and whether its white letters are on the canvas there. The place is the one the page draws at.
const seen = (page) => sb(page, () => {
  const cv = document.getElementById('game'), q = window.__sb.fps.box, k = cv.width / cv.clientWidth;
  const { data } = cv.getContext('2d').getImageData(q.x * k, q.y * k, q.w * k, q.h * k);
  let white = 0; for (let i = 0; i < data.length; i += 4) if (Math.min(data[i], data[i + 1], data[i + 2]) > 240) white += 1;
  return { box: q, share: white / (data.length / 4) };
});
const whole = async (page, w, h) => { // everything on the panel is on the screen
  for (const el of await page.locator('#ui .panel > *').all()) {
    const r = await el.boundingBox();
    expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, JSON.stringify(r)).toBe(true);
  }
};

for (const [name, w, h, l, r] of [['both', 932, 430, NOTCH, NOTCH], ['left', 844, 390, NOTCH, 0], ['right', 844, 390, 0, NOTCH], ['none', 568, 320, 0, 0]]) {
  test(`the counter on ${w}x${h}, notch: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: l, right: r, bottom: l || r ? LOW : 0 } });
    const { errors } = await boot(page, 'autostart,seed=3,touch,fps');
    expect(await sb(page, () => window.__sb.layout.insets)).toEqual({ t: 0, l, r, b: l || r ? LOW : 0 });
    await page.waitForFunction(() => window.__sb.artReady && window.__sb.fps.now !== null);
    const { box, share } = await seen(page);
    expect(box.x).toBeGreaterThanOrEqual(l); expect(box.x + box.w).toBeLessThanOrEqual(w - r);
    expect(share).toBeGreaterThan(0.08);
    await shot(page, `fps-${name}`);
    await page.keyboard.press('Escape');
    const line = page.getByText(/^\d+ fps in media, \d+ nel secondo peggiore$/);
    await expect(line).toBeVisible(); await whole(page, w, h);
    await shot(page, `fps-${name}-pause`);
    await page.getByRole('button', { name: 'RIPRENDI' }).click();
    await page.waitForFunction(() => !window.__sb.paused);
    await endMatch(page, 0);
    await expect(page.getByText('HAI VINTO')).toBeVisible(); await expect(line).toBeVisible(); await whole(page, w, h);
    await shot(page, `fps-${name}-result`);
    expect(errors).toEqual([]);
  });
}

test('the counter comes with a link opened on the page that is there, and goes with it', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,touch');
  await page.waitForFunction(() => window.__sb.fps.now !== null);
  expect((await seen(page)).share).toBeLessThan(0.02);
  await sb(page, () => { window.__same = true; location.hash = 'fps'; });
  await expect.poll(async () => (await seen(page)).share).toBeGreaterThan(0.08);
  expect(await sb(page, () => [window.__same, window.__sb.screen])).toEqual([true, 'fight']);
  await sb(page, () => { location.hash = ''; });
  await expect.poll(async () => (await seen(page)).share).toBeLessThan(0.02);
  expect(errors).toEqual([]);
});

test('Scala Santa on the smallest screen: the two numbers fit on every step', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await boot(page, 'touch,seed=3,fps');
  await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click();
  await page.getByRole('button', { name: 'SCALA SANTA' }).click();
  const rungs = await sb(page, () => window.__sb.game.ladder.rungs.length), line = page.locator('p.fps');
  for (let i = 0; i < rungs; i++) {
    await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.fps.now !== null);
    await endMatch(page, i === 1 ? 1 : 0);
    await expect(line).toBeVisible(); await whole(page, 568, 320);
    if (i === 1) { await page.getByRole('button', { name: 'RIPROVA' }).click(); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.fps.now !== null); await endMatch(page, 0); await expect(line).toBeVisible(); await whole(page, 568, 320); }
    if (i === 0) await shot(page, 'fps-rung');
    if (i + 1 < rungs) await page.getByRole('button', { name: 'AVANTI' }).click();
  }
  await expect(page.getByText('SEI IN CIMA ALLA SCALA SANTA')).toBeVisible(); await expect(line).toBeVisible();
  await shot(page, 'fps-summit');
});
