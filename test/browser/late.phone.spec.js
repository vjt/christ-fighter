import { test } from '@playwright/test';
import { allAtOnce, FILES, theFightAtOnce, theFirstPage, theNet, theSlowNet, theSolidNet, theWayBack } from './late.shared.js';

for (const name of FILES) test(`${name}.js, which no match begins without, does not come: the match waits and says so, and begins when a touch has brought it`, async ({ page }) => { await theNet(page, name); });
test('what no match begins without is slow: the match waits and begins by itself', async ({ page }) => { await theSlowNet(page, 'fight'); });
test('what no match begins without is asked for all at once, and nothing of it twice', async ({ page }) => { await allAtOnce(page); });
test('a picture that never comes: there is a way back from the wait, and the next match asks for it anew', async ({ page }) => { await theWayBack(page, 'phone'); });
test('a page that begins with a fight waits too for what no match begins without', async ({ page }) => { await theFightAtOnce(page, 'effects'); });
for (const file of ['vendor/three', 'render/figures/solid/mesh', 'render/figures/solid']) test(`${file}.js, of the 3D, does not come while the title stands: it is asked for again with the match, which is in 3D`, async ({ page }) => { await theSolidNet(page, file); });
for (const named of [false, true]) test(`a file of the first page does not come: the page says so, and a touch opens it again${named ? ', where it names its modules' : ''}`, async ({ page }) => { await theFirstPage(page, 'phone', named); });
