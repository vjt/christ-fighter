import { test } from '@playwright/test';
import { PARTS, theEnd, theNet, thePage, theTracks } from './radio.shared.js';

test('the radio in WebKit: all that a row may say', async ({ page }) => { await thePage(page, 'webkit', [[568, 320], [844, 390]], 'seed=1,touch'); });
test('a piece of the radio ends, and the next one comes, in WebKit', async ({ page }) => { await theEnd(page, 'webkit'); });
test('the bonus tracks are read in WebKit', async ({ page }) => { await theTracks(page, 'webkit'); });
for (const file of PARTS) test(`the radio in WebKit without ${file}, and then with it`, async ({ page }) => { await theNet(page, file); });
