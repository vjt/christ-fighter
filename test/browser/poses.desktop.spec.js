import { test, expect } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, shot } from './helpers.js';

for (const [flag, name] of ROSTER_ORDER.map((id) => [`poses=${id},debug`, `poses-${id}`])) {
  test(`the pose sheet: ${name}`, async ({ page }) => {
    const { errors } = await boot(page, flag);
    await page.waitForFunction(() => window.__sb.artReady);
    await page.waitForTimeout(300);
    await shot(page, name);
    expect(errors).toEqual([]);
  });
}
