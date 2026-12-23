import { test, expect } from '@playwright/test';
import { boot } from './helpers.js';
import { MUSIC } from '../../src/data/music.js';
import { PARTS, theFight, theFiles, theJoint, theNet, theReading, theVoices } from './music.shared.js';
import { out } from './sound.shared.js';

test('the end of a piece of music is joined to its beginning', async ({ page }) => { await theJoint(page, 'chromium'); });
for (const [place, piece] of Object.entries(MUSIC)) test(`the piece of the ${place} is joined too`, async ({ page }) => { await theJoint(page, 'chromium', piece); });
test('the page goes on while a piece is read', async ({ page }) => { await theReading(page, 'chromium', Object.values(MUSIC)); });
test('a fight with music and voices: asked for when it runs, still in the pause, gone with who goes away; SUONO with three words fits the smallest phone', async ({ page }) => { await theFight(page, 'chromium', { tap: 'tap' }); });
test('the voices of the game: every file is read, and they are here before the fight', async ({ page }) => { await theVoices(page, 'chromium'); });
test('the files of the music stay: that of the place comes on the page before the fight, and the net is asked for none of them twice', async ({ page }) => { await theFiles(page); });
for (const file of PARTS) test(`${file} does not come once, and the voices come at the fight`, async ({ page }) => { await theNet(page, file); });
test('music, voices and blows together stay under full scale', async ({ page }) => {
  await boot(page, 'seed=1'); const [a, b, c, d, e] = [1, 2, 3, 4, 5].map((seed) => ({ seed, db: -2 })), hum = { hum: -5.8 + 20 * Math.log10(0.355) }, low = [1, 2, 3].map((seed) => ({ seed, db: -12 }));
  const all = await out(page, { 'the music alone': [hum], 'a blow and a cry': [hum, a, b], 'the last blow, K.O. and two cries': [hum, a, b, c, d], 'two shouts over three blows': [hum, d, e, ...low] }); console.log('DESK with music', JSON.stringify(all));
  expect(Math.max(...all['the music alone'].held)).toBeLessThan(0.3); for (const [name, { out: top }] of Object.entries(all)) expect(top, name).toBeLessThanOrEqual(0);
});
