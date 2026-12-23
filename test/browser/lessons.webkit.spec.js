import { test, expect } from '@playwright/test';
import { sb, synthPointer } from './helpers.js';
import { at, begin, done, learn, lost, near, rest } from './lessons.shared.js';

test('lessons: three punches by touch are the lesson of the punch, and it is still known when the page is opened again', async ({ page }) => {
  const errors = await learn(page, 'touch', 'punch'); await begin(page); await at(page, 'punch'); const { buttons: { light } } = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
  for (let i = 1; i <= 3; i++) { await near(page); await synthPointer(page, 'pointerdown', 2, light.cx, light.cy); await synthPointer(page, 'pointerup', 2, light.cx, light.cy); await done(page, i); await rest(page); }
  await at(page, 'kick'); await page.getByRole('button', { name: 'SALTA' }).click(); await at(page, 'throw'); expect(await sb(page, () => localStorage.getItem('sb-lessons'))).toMatch(/ punch$/); expect(errors).toEqual([]);
});
for (const file of ['app/lessons', 'data/lessons']) lost(file);
