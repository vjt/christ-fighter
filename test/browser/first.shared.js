import { expect } from '@playwright/test';

import { shot } from './helpers.js';

// The second measuring page (trial/first.html): one touch, and what the first picture in 3D is made of. `solid`: this browser has a graphics chip, or what stands for one.
export async function theFirst(page, solid, at = './trial/first.html') {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(at); await page.getByRole('button', { name: 'INIZIA' }).click(); await expect(page.getByRole('button', { name: 'COPIA I NUMERI' })).toBeVisible({ timeout: 200_000 });
  const text = await page.locator('#bench pre').textContent(); console.log(text); await shot(page, `first-${solid ? '3d' : 'no3d'}`);
  if (solid) {
    expect(text).not.toContain('NON È RIUSCITO'); expect(text).toMatch(/^chip: \w/m);
    expect(text.match(/^(prima coppia|la stessa|uno nuovo): in piedi \d+, primo \d+, col chip \d+, secondo \d+$/gm)).toHaveLength(9);
    expect(text.match(/^ {2}programmi \d+, figure \d+, maglia \d+, disegno \d+ \(\d+ programmi, \d+ figure\)$/gm)).toHaveLength(9);
  }
  expect(text.match(/^(da solo|accanto a uno basso|accanto a uno normale): \d+, \d+, \d+, \d+$/gm)).toHaveLength(3);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length]), 'it keeps nothing').toEqual([0, 0]); expect(errors).toEqual([]); return text;
}
