import { test, expect } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, endMatch, mapHere, press, shot, touchDriver } from './helpers.js';
import { calm, goesOn, inked, road, row, toRoad, turned } from './map.shared.js';
import { again, inFight, where } from './places.shared.js';

// The map of the places on the smallest phone, on a common one, on a tablet and on a large screen; the row also under the bars of Safari, where the name of the fourth would be cut; in WebKit: map.webkit.spec.js; with a mouse and with the keys: map.desktop.spec.js.
const SIZES = [[568, 320], [844, 390], [1024, 768], [1920, 1080]];
for (const [w, h] of [...SIZES, [932, 330]]) test(`map: the row of the places, ${w}x${h}`, async ({ page }) => { const finger = touchDriver(page); await row(page, w, h, async (by) => { await finger.down(1, w / 2, h / 2); for (let i = 1; i <= 12; i++) { await finger.move(1, w / 2 + (by * i) / 12, h / 2); await page.waitForTimeout(16); } await page.waitForTimeout(120); await finger.up(1); }); });
// Everybody has a road of his own: each of them on the smallest phone, and one on the others.
for (const [w, h, id] of [...ROSTER_ORDER.map((id) => [568, 320, id]), ...SIZES.slice(1).map(([w, h]) => [w, h, 'babbo'])]) test(`map: the Scala Santa of ${id}, ${w}x${h}`, async ({ page }) => { test.setTimeout(120_000); await road(page, id, w, h); });
test('map: the road goes on by itself, two seconds after the camera stands, and at once at a touch', async ({ page }) => { await goesOn(page); });
test('map: who wants less motion sees the end at once, and nothing blinks', async ({ page }) => { await calm(page); });
test('map: a phone that is upright: the camera sets out when it is turned', async ({ page }) => { await turned(page); });
// How far each drawing goes is written in src/app/roads.js, where the roads are made round it (`ink`): here against the pictures. A picture that has changed, or whose line is that of another, is seen.
test('map: what is written of the ink of each drawing is where its ink is, small and large', async ({ page }) => {
  await boot(page, 'seed=3,cpu=off'); await mapHere(page);
  const wrong = await page.evaluate(async () => {
    const { BOX, drawnOn, WORLD } = await import(new URL('src/app/roads.js', location.href).href), wrong = [], drawn = drawnOn(WORLD);
    for (const [place, [X, Y]] of Object.entries(WORLD.places)) for (const file of [`${place}-small`, place]) {
      const img = new Image(); img.src = `assets/map/${file}.webp`; await img.decode(); const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(BOX[0] / w, BOX[1] / h), c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d'), ink = [];
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(img, 0, 0); const { data } = c.getImageData(0, 0, w, h); // it stands in the middle of the lower side of its box, as large as it can be there
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[4 * (y * w + x)] < 140) ink.push([X + (x + 0.5 - w / 2) * k, Y + (y + 0.5 - h) * k + BOX[1] / 2]);
      if (ink.length < 300) wrong.push(`${file}: nothing is drawn`); const out = ink.filter((p) => !drawn(p)); if (out.length) wrong.push(`${file}: ${out.length} points of ink are not in it, as ${out[0].map((v) => v.toFixed(1))}`);
      WORLD.ink[place].forEach((r, i) => { const at = [X + r * Math.cos((i * Math.PI) / 8), Y + r * Math.sin((i * Math.PI) / 8)], off = Math.min(Math.hypot(at[0] - X - 10.8, at[1] - Y - 2) - 4.9, ...ink.filter((_, n) => n % 5 === 0).map(([x, y]) => Math.hypot(x - at[0], y - at[1]))); if (off > 5) wrong.push(`${file}: in direction ${i} it says ${r}, and the ink is ${off.toFixed(1)} from there`); });
    }
    return wrong;
  });
  expect(wrong).toEqual([]);
});
// The place that is chosen is that of the match and of its rematch, and the home of who is fought is not even asked for. A match for which none was chosen is there again.
test('map: the match is fought in the place that was chosen, and so is the rematch; the next one, with no place chosen, is at the home of who is fought', async ({ page }) => {
  const asked = new Set(); page.on('request', (r) => { const m = r.url().match(/assets\/arenas\/(\w+)\//); if (m) asked.add(m[1]); }); await page.setViewportSize({ width: 844, height: 390 });
  const { errors } = await boot(page, 'touch,seed=3,cpu=off,p1=babbo,p2=gesu'); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'LUOGO', 'LA GROTTA');
  await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => where(page)).toBe('grotto'); await press(page, 'BOTTE!'); await inFight(page); expect(await where(page)).toBe('grotto');
  await page.waitForTimeout(1500); await shot(page, 'map-match-grotto-844'); // the words of the beginning are gone
  await again(page); await press(page, 'BOTTE!'); await inFight(page); expect(await where(page), 'the rematch').toBe('grotto'); expect([...asked]).toEqual(['grotto']);
  await endMatch(page, 0); await press(page, 'CAMBIA SANTO', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => where(page)).toBe('golgotha'); await press(page, 'BOTTE!'); await inFight(page); expect(await where(page)).toBe('golgotha'); expect(errors).toEqual([]);
});
// Any of the files that it is made of.
for (const file of ['map', 'roads', 'flight']) test(`map: ${file}.js does not come: no page speaks of it, and the ladder goes on to the commands`, async ({ page }) => {
  await page.route(`**/src/app/${file}.js`, (r) => r.abort()); await boot(page, 'touch,seed=3,cpu=off'); await page.waitForFunction(() => window.__sb.map === 'lost'); await press(page, 'TOCCA PER INIZIARE', 'SFIDA'); await expect(page.getByRole('button', { name: 'BOTTE!' })).toBeVisible(); await expect(page.getByRole('button', { name: 'LUOGO' })).toHaveCount(0);
  await press(page, 'INDIETRO', 'SCALA SANTA'); await expect(page.locator('.guide')).toBeVisible();
});
test('map: a large drawing that does not come leaves the small one, and holds up nobody else', async ({ page }) => {
  await page.route('**/assets/map/stable.webp', (r) => r.abort()); await toRoad(page); await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('/golgotha.webp'))), 'that of the rung after it').toBe(true);
  expect(await page.evaluate(() => [...document.querySelector('.next').querySelectorAll('.ink')].map((c) => [c.className, getComputedStyle(c).opacity]))).toEqual([['ink', '1']]); await press(page, 'AVANTI', 'BOTTE!'); await inFight(page); await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung'); await inked(page); await shot(page, 'map-large-844');
});
