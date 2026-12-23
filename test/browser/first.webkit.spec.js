import { test } from '@playwright/test';
import { theFirst } from './first.shared.js';

test('the second measuring page in WebKit: one touch, and what there is to say', async ({ page }) => { test.setTimeout(240_000); await theFirst(page, await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))); });
