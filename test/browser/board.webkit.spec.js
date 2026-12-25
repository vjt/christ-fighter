import { test } from '@playwright/test';
import { theName, theSameMatch } from './board.shared.js';

test('the climb is over: his name, and his line on the board in WebKit', async ({ page }) => { await theName(page, { width: 844, height: 390 }, 'touch,'); });
test('what was played in the page is played again in Node, tick by tick, in WebKit', async ({ page }) => { await theSameMatch(page); });
