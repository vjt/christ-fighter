import { test } from '@playwright/test';
import { MUSIC } from '../../src/data/music.js';
import { PARTS, theFight, theFiles, theJoint, theNet, theReading, theSite, theVoices } from './music.shared.js';

test('the end of a piece of music is joined to its beginning, in WebKit too', async ({ page }) => { await theJoint(page, 'webkit'); });
for (const [place, piece] of Object.entries(MUSIC)) test(`the piece of the ${place} is joined in WebKit too`, async ({ page }) => { await theJoint(page, 'webkit', piece); });
test('the page goes on while a piece is read in WebKit', async ({ page }) => { await theReading(page, 'webkit', Object.values(MUSIC)); });
test('a fight with music and voices in WebKit', async ({ page }) => { await theFight(page, 'webkit', { tap: 'tap' }); });
test('the voices of the game in WebKit', async ({ page }) => { await theVoices(page, 'webkit'); });
test('the voices that only the site has are the ones that come in WebKit', async ({ page }) => { await theSite(page); });
test('the files of the music stay in WebKit', async ({ page }) => { await theFiles(page); });
for (const file of PARTS) test(`${file} does not come once, and the voices come at the fight in WebKit`, async ({ page }) => { await theNet(page, file); });
