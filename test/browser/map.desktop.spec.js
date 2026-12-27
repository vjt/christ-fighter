import { test, expect } from '@playwright/test';
import { boot, mapHere, press, sb, shot } from './helpers.js';
import { clear, inked, stands } from './map.shared.js';

const there = async (page) => { const { errors } = await boot(page, 'seed=3,cpu=off,p1=babbo,p2=gesu'); await mapHere(page); await page.keyboard.press('Enter'); await press(page, 'SFIDA', 'LUOGO'); await inked(page); return errors; };
test('map: with a mouse the row is taken and let go, and turned with the wheel; what was dragged is not pressed, a press on a place goes on', async ({ page }) => {
  const errors = await there(page), { width: w, height: h } = page.viewportSize(), step = await page.evaluate(() => { const [a, b] = document.querySelectorAll('.choice .stop'); return b.getBoundingClientRect().left - a.getBoundingClientRect().left; });
  const x = w / 2 - step; await page.mouse.move(x, h / 2); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x + (step * 1.8 * i) / 10, h / 2); await page.mouse.up(); await stands(page, 'workshop'); expect(await sb(page, () => window.__sb.screen)).toBe('map');
  await page.mouse.wheel(0, 100); await stands(page, 'pole'); await page.mouse.wheel(0, 100); await stands(page, 'golgotha'); await page.waitForTimeout(200); await page.mouse.wheel(0, -100); await stands(page, 'pole'); await clear(page, 'after the wheel');
  await page.mouse.click(w / 2 + step, h / 2); await page.waitForFunction(() => window.__sb.screen === 'guide'); expect(await sb(page, () => window.__sb.game.config.place)).toBe('golgotha'); expect(errors).toEqual([]);
});
test('map: with the keys the one chosen is ringed and in the light', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); const errors = await there(page); await page.keyboard.press('ArrowLeft'); await stands(page, 'pole'); await clear(page, 'keys'); expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label'))).toBe('IL POLO NORD'); await shot(page, 'map-keys-1920');
  const step = await page.evaluate(() => { const [a, b] = document.querySelectorAll('.choice .stop'), row = document.querySelector('.choice'); window.jumps = [0]; let was = row.scrollLeft; const see = () => { if (!row.isConnected) return; window.jumps.push(Math.abs(row.scrollLeft - was)); was = row.scrollLeft; requestAnimationFrame(see); }; see(); return b.getBoundingClientRect().left - a.getBoundingClientRect().left; });
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await stands(page, 'grotto'); expect(await page.evaluate(() => Math.max(...window.jumps)), 'it glides there').toBeLessThan(step); await page.mouse.move(960, 540); for (const to of ['stable', 'school']) { await page.mouse.wheel(0, -100); await stands(page, to); }
  expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'the light goes with the wheel').toBe('LA SCUOLA'); for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft'); await stands(page, 'pole');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'back on it').toBe('IL POLO NORD'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__sb.screen === 'guide'); expect(errors).toEqual([]);
});
