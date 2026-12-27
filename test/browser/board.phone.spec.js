import { test } from '@playwright/test';
import { theFaces, theName, thePages, theWaits } from './board.shared.js';

test('the board on a phone, the smallest and a large one: all of it is on the screen', async ({ page }) => { await thePages(page, [{ width: 568, height: 320 }, { width: 932, height: 430 }], 'touch,'); });
test('what waits for the board, on a phone: what is said of it is all on the screen', async ({ page }) => { test.setTimeout(120_000); await theWaits(page, [{ width: 568, height: 320 }, { width: 844, height: 390 }], 'touch,'); });
for (const [width, height] of [[568, 320], [932, 430]]) test(`the climb is over on a phone, ${width}x${height}: his name, over the keyboard, and his line on the board`, async ({ page }) => { await theName(page, { width, height }, 'touch,'); });
for (const n of [7, 11]) test(`who was beaten, on the smallest phone, if there are ${n} saints: each has a face that a finger can press`, async ({ page }) => { await theFaces(page, n, { width: 568, height: 320 }, 'touch,'); });
