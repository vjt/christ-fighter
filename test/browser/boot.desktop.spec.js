import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';

test('boots without errors', async ({ page }) => {
  const { errors } = await boot(page);
  expect(errors).toEqual([]);
  const version = await sb(page, () => window.__sb.version);
  expect(version).toBe(process.env.SB_EXPECT_VERSION || 'dev');
  const dims = await page.evaluate(() => {
    const c = document.getElementById('game').getBoundingClientRect();
    return { cw: c.width, ch: c.height, iw: innerWidth, ih: innerHeight };
  });
  expect(dims.cw).toBe(dims.iw);
  expect(dims.ch).toBe(dims.ih);
  await shot(page, 'boot');
});
