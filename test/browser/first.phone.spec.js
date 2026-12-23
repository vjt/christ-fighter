import { test } from '@playwright/test';
import { theFirst } from './first.shared.js';

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });
test('the second measuring page: one touch, and what the first picture in 3D is made of', async ({ page }) => { test.setTimeout(240_000); await theFirst(page, true); });
