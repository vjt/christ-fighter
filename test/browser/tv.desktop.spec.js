import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';
import { readable } from './commands.shared.js';

// A console under a television: a pad and nothing else, and who reads is three metres away.
test.use({ viewport: { width: 1920, height: 1080 } });
const FAR = 24; // px on 1080 lines: under this nobody reads it from the sofa

test('from the title to the fight and back with the pad alone, on a television', async ({ page }) => {
  await page.addInitScript(() => { window.__pads = [{ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; navigator.getGamepads = () => window.__pads; });
  const { errors } = await boot(page, 'seed=3,cpu=off', { guide: true }), on = (screen) => page.waitForFunction((x) => window.__sb.screen === x, screen);
  const tap = (i) => sb(page, async (b) => {
    const [pad] = window.__pads, frames = async (n) => { for (let k = 0; k < n; k++) await new Promise(requestAnimationFrame); };
    for (const pressed of [true, false]) { pad.buttons[b] = { pressed, value: +pressed }; await frames(3); }
  }, i);
  const [A, B, START, DOWN] = [0, 1, 9, 13], least = {};
  const look = async (name) => {
    await page.waitForTimeout(300); await readable(page, `tv-${name}`);
    least[name] = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#ui .panel *')].filter((e) => e.offsetParent !== null && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))));
    expect(least[name], name).toBeGreaterThanOrEqual(FAR);
  };
  await page.waitForFunction(() => window.__sb.artReady); await look('title'); await tap(START); await on('select'); await look('select');
  await tap(DOWN); await tap(DOWN); const card = page.getByRole('button', { name: 'MOSSE', exact: true }); await expect(card).toBeFocused();
  expect(await card.evaluate((b) => { const s = getComputedStyle(b); return [s.outlineStyle, parseFloat(s.outlineWidth) >= 6, s.outlineColor]; }), 'the light is seen').toEqual(['solid', true, 'rgb(255, 213, 74)']);
  expect(await page.locator('[data-main]').evaluate((b) => [getComputedStyle(b).outlineStyle, getComputedStyle(b, '::after').animationName]), 'and nothing else calls').toEqual(['none', 'none']); await shot(page, 'tv-light'); await tap(A); await expect(page.locator('.told')).toBeVisible(); await look('card');
  await tap(B); await expect(page.locator('.told')).toHaveCount(0); await tap(A); await on('opponent'); await look('opponent'); await tap(B); await on('select'); await tap(A); await tap(A);
  await expect(page.locator('.guide.pad')).toBeVisible(); await look('guide'); await tap(A); await page.waitForFunction(() => window.__sb.state.phase === 'fight' && !window.__sb.paused); await shot(page, 'tv-fight');
  await sb(page, () => { window.__asleep = window.__pads; window.__pads = [null]; }); await page.waitForFunction(() => window.__sb.paused); await expect(page.getByText('Il pad si è scollegato')).toBeVisible(); await look('asleep');
  await sb(page, () => { window.__pads = window.__asleep; }); await tap(B); await page.waitForFunction(() => !window.__sb.paused);
  console.log('SMALLEST', JSON.stringify(least)); expect(errors).toEqual([]);
});
