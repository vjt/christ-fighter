import { test } from '@playwright/test';
import { FILES, theChain, theFightAtOnce, theNet, theSlowNet } from './late.shared.js';

for (const name of FILES) test(`${name}.js, which no match begins without, does not come: the match waits and says so, and begins when a touch has brought it in WebKit`, async ({ page }) => { await theNet(page, name); });
test('what no match begins without is slow: the match waits and begins by itself in WebKit', async ({ page }) => { await theSlowNet(page, 'fight'); });
test('a page that begins with a fight waits too for what no match begins without in WebKit', async ({ page }) => { await theFightAtOnce(page, 'effects'); });
test('the files that no match begins without are on the line at once, each asked for once, and they are started in their order in WebKit', async ({ page }) => { await theChain(page); });
