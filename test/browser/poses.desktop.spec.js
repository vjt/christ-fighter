import { test, expect } from '@playwright/test';
import { boot, shot } from './helpers.js';

for (const [flag, name] of [['poses=babbo,debug', 'poses-babbo'], ['poses=gesu,debug', 'poses-gesu'], ['poses=giuseppe,debug', 'poses-giuseppe'], ['poses=asinello,debug', 'poses-asinello'], ['poses=bue,debug', 'poses-bue'], ['poses=madonna,debug', 'poses-madonna']]) {
  test(`the pose sheet: ${name}`, async ({ page }) => {
    const { errors } = await boot(page, flag);
    await page.waitForFunction(() => window.__sb.artReady);
    await page.waitForTimeout(300);
    await shot(page, name);
    expect(errors).toEqual([]);
  });
}
