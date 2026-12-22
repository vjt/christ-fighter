import { test } from '@playwright/test';
import { theBench, theGameAway, thePageAway, theResultUpright } from './bench.shared.js';

test('the measuring page in WebKit: one touch, and the numbers of a painted fight', async ({ page }) => { test.setTimeout(240_000); await theBench(page); await theResultUpright(page, 'bench-result'); });
test('the measuring page in WebKit when the game does not come: it says so and ends', async ({ page }) => { test.setTimeout(240_000); await theGameAway(page); });
test('the measuring page in WebKit when a file of its own does not come: it says so', async ({ page }) => { await thePageAway(page); });
