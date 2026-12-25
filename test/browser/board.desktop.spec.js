import { test } from '@playwright/test';
import { theName, thePages, theSameMatch } from './board.shared.js';

test('the board on a computer, and on a television: all of it is on the screen', async ({ page }) => { await thePages(page, [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]); });
test('the climb is over on a computer: his name, and his line on the board', async ({ page }) => { await theName(page, { width: 1280, height: 720 }); });
test('what was played in the page is played again in Node, tick by tick', async ({ page }) => { await theSameMatch(page, { upright: false }); });
