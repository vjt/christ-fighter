import { test, expect } from '@playwright/test';
import { boot } from './helpers.js';
import { MUSIC } from '../../src/data/music.js';
import { HERALD, VOICES } from '../../src/data/voices.js';
import { DUCK } from '../../src/audio/player.js';
import { PARTS, theFight, theFiles, theJoint, theNet, theReading, theSite, theVoices } from './music.shared.js';
import { out } from './sound.shared.js';

test('the end of a piece of music is joined to its beginning', async ({ page }) => { await theJoint(page, 'chromium'); });
for (const [place, piece] of Object.entries(MUSIC)) test(`the piece of the ${place} is joined too`, async ({ page }) => { await theJoint(page, 'chromium', piece); });
test('the page goes on while a piece is read', async ({ page }) => { await theReading(page, 'chromium', Object.values(MUSIC)); });
test('a fight with music and voices: asked for when it runs, still in the pause, gone with who goes away; SUONO with three words fits the smallest phone', async ({ page }) => { await theFight(page, 'chromium', { tap: 'tap' }); });
test('the voices of the game: every file is read, and they are here before the fight', async ({ page }) => { await theVoices(page, 'chromium'); });
test('the voices that only the site has are the ones that come; of a line that does not come, the made one', async ({ page }) => { await theSite(page); });
test('the files of the music stay: that of the place comes on the page before the fight, and the net is asked for none of them twice', async ({ page }) => { await theFiles(page); });
for (const file of PARTS) test(`${file} does not come once, and the voices come at the fight`, async ({ page }) => { await theNet(page, file); });
// -4.1 dB: the peak of the loudest piece, the one of the grotto.
test('music, voices and blows together stay under full scale', async ({ page }) => {
  await boot(page, 'seed=1'); const [a, b, c, d, e] = [1, 2, 3, 4, 5].map((seed) => ({ seed, db: -2 })), hum = { hum: -4.1 + 20 * Math.log10(Math.max(...Object.values(MUSIC).map((p) => p.gain))) }, low = [1, 2, 3].map((seed) => ({ seed, db: -12 }));
  const all = await out(page, { 'the music alone': [hum], 'a blow and a cry': [hum, a, b], 'the last blow, K.O. and two cries': [hum, a, b, c, d], 'two shouts over three blows': [hum, d, e, ...low] }); console.log('DESK with music', JSON.stringify(all));
  expect(Math.max(...all['the music alone'].held)).toBeLessThan(0.3); for (const [name, { out: top }] of Object.entries(all)) expect(top, name).toBeLessThanOrEqual(0);
});
// How loud: the loudest 0.4 s of a file, or all of one that is shorter. The softest voice against the loudest moment of the loudest piece, as they are heard together.
test('who speaks is heard over the music that is held down for him', async ({ page }) => {
  await boot(page, 'seed=1');
  const voices = [...Object.entries(VOICES).flatMap(([id, { moves, ...rest }]) => [...Object.values(rest), ...Object.values(moves)].flatMap(Object.keys).map((f) => `voices/${id}/${f}`)), ...Object.keys(HERALD).map((f) => `voices/prete/${f}`)];
  const loud = await page.evaluate(async (files) => {
    const from = location.href.split('#')[0], ctx = new OfflineAudioContext(1, 1, 48000), STEP = 4800, all = {};
    for (const f of files) {
      const b = await ctx.decodeAudioData(await (await fetch(new URL(`assets/${f}.m4a`, from))).arrayBuffer()), sides = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), steps = [];
      for (let at = 0; at < b.length; at += STEP) { let sum = 0; const end = Math.min(b.length, at + STEP); for (const x of sides) for (let i = at; i < end; i++) sum += x[i] ** 2; steps.push({ sum: sum / sides.length, n: end - at }); }
      let most = 0; for (let i = 0; i <= Math.max(0, steps.length - 4); i++) { const four = steps.slice(i, i + 4); most = Math.max(most, four.reduce((a, s) => a + s.sum, 0) / four.reduce((a, s) => a + s.n, 0)); }
      all[f] = +(10 * Math.log10(most)).toFixed(1);
    }
    return all;
  }, [...new Set(voices), ...Object.values(MUSIC).map((p) => `music/${p.file}`)]);
  const db = (x) => 20 * Math.log10(x), music = Math.max(...Object.values(MUSIC).map((p) => loud[`music/${p.file}`] + db(p.gain))), [soft, level] = voices.map((f) => [f, loud[f]]).sort((a, b) => a[1] - b[1])[0];
  console.log('VOICES over the music', JSON.stringify({ soft, level, music: +music.toFixed(1), held: +(music + db(DUCK.music)).toFixed(1) }));
  expect(level, soft).toBeGreaterThan(music + db(DUCK.music));
});
