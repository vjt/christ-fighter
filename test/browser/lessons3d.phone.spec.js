import { test, expect } from '@playwright/test';
import { sb, shot } from './helpers.js';
import { at, begin, done, learn, near, rest } from './lessons.shared.js';

// The dummy as nearly everybody sees it: carved, in 3D. No graphics card here: how it looks, not how fast it is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
for (const [w, h] of [[844, 390], [1280, 720]]) test(`lessons: the wooden dummy in 3D, ${w}x${h}`, async ({ page }) => {
  test.setTimeout(150_000); await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, 'touch,figures=3d', 'punch'); await begin(page); await at(page, 'punch'); expect(await sb(page, () => window.__sb.solid.on)).toBe(true); await page.waitForTimeout(1500); await shot(page, `lessons-wood-${w}`);
  await near(page); await page.keyboard.press('KeyK', { delay: 100 }); await done(page, 1); await shot(page, `lessons-wood-blow-${w}`); await rest(page); expect(errors).toEqual([]);
});
