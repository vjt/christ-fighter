import { test } from '@playwright/test';
import { theName, theSameMatch, theWaits } from './board.shared.js';

test('the climb is over: his name, and his line on the board in WebKit', async ({ page }) => { await theName(page, { width: 844, height: 390 }, 'touch,'); });
test('what waits for the board, in WebKit: what is said of it is all on the screen', async ({ page }) => { test.setTimeout(120_000); await theWaits(page, [{ width: 568, height: 320 }, { width: 844, height: 390 }], 'touch,'); });
test('what was played in the page is played again in Node, tick by tick, in WebKit', async ({ page }) => { await theSameMatch(page); });
