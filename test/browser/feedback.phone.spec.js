import { test, expect } from '@playwright/test';
import { boot } from './helpers.js';
import { fakeServer, wholeLetter } from './feedback.shared.js';

for (const [w, h] of [[568, 320], [932, 430]]) test(`FEEDBACK on a phone, ${w}x${h}: it fits, and what is needed stands over the keyboard`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); const box = await fakeServer(page); await boot(page, 'touch,seed=1');
  await page.waitForFunction(() => window.__sb.artReady); await wholeLetter(page, `feedback-title-${w}`);
  await page.getByRole('button', { name: 'FEEDBACK' }).tap(); await wholeLetter(page, `feedback-${w}`);
  await page.locator('textarea').tap(); await page.locator('textarea').fill('Manca il Papa, e il bue pesta troppo.');
  await page.setViewportSize({ width: w, height: 150 }); // what the keyboard of an iPhone leaves
  for (const el of [page.locator('textarea'), page.locator('input'), page.getByRole('button', { name: 'INVIA' }), page.getByRole('button', { name: 'INDIETRO' })]) { const r = await el.boundingBox(); expect(r.y >= 0 && r.y + r.height <= 150, JSON.stringify(r)).toBe(true); }
  await page.waitForTimeout(300); await page.screenshot({ path: `test-results/screens/phone-feedback-keyboard-${w}.png` });
  await page.setViewportSize({ width: w, height: h });
  box.status = 429; await page.getByRole('button', { name: 'INVIA' }).tap(); await expect(page.getByText('Troppi, riprova fra un po’.')).toBeVisible(); await wholeLetter(page, `feedback-many-${w}`);
  box.status = 204; await page.getByRole('button', { name: 'INVIA' }).tap(); await expect(page.getByText('Arrivato. Dio te ne renda merito.')).toBeVisible(); await expect(page.getByRole('button', { name: 'TOCCA PER INIZIARE' })).toBeVisible();
  expect(box.got.at(-1)).toMatchObject({ text: 'Manca il Papa, e il bue pesta troppo.', ctx: { screen: 'title', size: `${w}x${h}` } });
});
