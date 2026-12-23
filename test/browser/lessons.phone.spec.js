import { test, expect } from '@playwright/test';
import { boot, press, sb, shot } from './helpers.js';
import { looks } from './lessons.shared.js';

for (const size of [[568, 320], [844, 390]]) looks(...size, 'touch');
test('lessons: the file does not come: the title says so, and a press asks again', async ({ page }) => {
  await page.route('**/src/app/lessons.js', (r) => r.abort()); await boot(page, 'touch,cpu=off,seed=1'); await press(page, 'CATECHISMO'); await expect(page.locator('.note')).toBeVisible(); await shot(page, 'lessons-lost'); expect(await sb(page, () => window.__sb.screen)).toBe('title');
  await page.unroute('**/src/app/lessons.js'); await press(page, 'CATECHISMO'); await page.waitForFunction(() => window.__sb.screen === 'lessons');
});
