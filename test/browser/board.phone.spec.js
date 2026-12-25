import { test } from '@playwright/test';
import { theName, thePages } from './board.shared.js';

test('the board on a phone, the smallest and a large one: all of it is on the screen', async ({ page }) => { await thePages(page, [{ width: 568, height: 320 }, { width: 932, height: 430 }], 'touch,'); });
for (const [width, height] of [[568, 320], [932, 430]]) test(`the climb is over on a phone, ${width}x${height}: his name, over the keyboard, and his line on the board`, async ({ page }) => { await theName(page, { width, height }, 'touch,'); });
