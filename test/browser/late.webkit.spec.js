import { test } from '@playwright/test';
import { allAtOnce, FILES, theFightAtOnce, theFirstPage, theNet, theOldWay, theSlowNet, theSolidNet, theWayBack } from './late.shared.js';

for (const name of FILES) test(`${name}.js, which no match begins without, does not come: the match waits and says so, and begins when a touch has brought it in WebKit`, async ({ page }) => { await theNet(page, name); });
test('what no match begins without is slow: the match waits and begins by itself in WebKit', async ({ page }) => { await theSlowNet(page, 'fight'); });
test('what no match begins without is asked for all at once, and nothing of it twice in WebKit', async ({ page }) => { await allAtOnce(page); });
test('the same in a WebKit that knows of no modulepreload, and one of them does not come', async ({ page }) => { await theOldWay(page, 'blood'); });
test('a picture that never comes: there is a way back from the wait, and the next match asks for it anew in WebKit', async ({ page }) => { await theWayBack(page, 'webkit'); });
test('a page that begins with a fight waits too for what no match begins without in WebKit', async ({ page }) => { await theFightAtOnce(page, 'effects'); });
for (const file of ['vendor/three', 'render/figures/solid/mesh', 'render/figures/solid']) test(`${file}.js, of the 3D, does not come while the title stands: it is asked for again with the match, which is in 3D in WebKit`, async ({ page }) => { await theSolidNet(page, file); });
for (const named of [false, true]) test(`a file of the first page does not come: the page says so, and a touch opens it again${named ? ', where it names its modules' : ''} in WebKit`, async ({ page }) => { await theFirstPage(page, 'webkit', named); });
