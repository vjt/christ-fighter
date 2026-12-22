import { test } from '@playwright/test';
import { FILES, theNet } from './places.shared.js';

for (const file of FILES) test(`${file} of a place does not come once: the match is in the stable, and the next one in its place, in WebKit`, async ({ page }) => { await theNet(page, file); });
