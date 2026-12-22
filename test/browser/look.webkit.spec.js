import { test } from '@playwright/test';
import { FILES, theNet } from './look.shared.js';

for (const name of FILES) test(`${name}.js of the look does not come once, and the look comes when the fighters are known in WebKit`, async ({ page }) => { await theNet(page, name); });
