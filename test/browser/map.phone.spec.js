import { test, expect } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, climb, endMatch, mapHere, press, sb, shot } from './helpers.js';

// The map of the places on the smallest phone, on a common one and on a large screen: everything is inside, and nothing lies on anything else.
const SIZES = [[568, 320], [844, 390], [1920, 1080]];
const boxes = (page) => page.evaluate(() => Object.fromEntries([['title', 'h1'], ['button', '.feet button'], ['name', '.stop b'], ['face', '.stop .faces span'], ['stop', '.stop']].map(([k, sel]) => [k, [...document.querySelectorAll(`#ui ${sel}`)].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent || e.getAttribute('aria-label'), l: r.left, t0: r.top, r: r.right, b: r.bottom }; })])));
const cross = (a, b) => a.l < b.r && b.l < a.r && a.t0 < b.b && b.t0 < a.b;
async function clear(page, w, h) {
  const all = await boxes(page), one = [...all.title, ...all.button, ...all.name], where = JSON.stringify(all);
  for (const b of [...one, ...all.face]) expect(b.l >= 0 && b.t0 >= 0 && b.r <= w && b.b <= h, `${JSON.stringify(b)} is outside`).toBe(true);
  for (const [i, a] of one.entries()) for (const b of one.slice(i + 1)) expect(cross(a, b), `${a.t} lies on ${b.t} ${where}`).toBe(false);
  for (const f of all.face) for (const b of one) expect(cross(f, b), `a face lies on ${b.t} ${where}`).toBe(false);
  // the roads, a point every half unit
  const road = await page.evaluate(() => { const svg = document.querySelector('.chart svg'), r = svg.getBoundingClientRect(), k = r.width / 200, all = []; for (const p of svg.querySelectorAll('.ahead, .walked')) for (let i = 0, n = p.getTotalLength(); i <= n; i += 0.5) { const { x, y } = p.getPointAtLength(i); all.push([r.left + x * k, r.top + y * k]); } return all; });
  expect(road.length).toBeGreaterThan(50); for (const b of one) expect(road.find(([x, y]) => x > b.l && x < b.r && y > b.t0 && y < b.b), `the road goes through ${b.t}`).toBeUndefined();
  expect(all.stop.length).toBe(5); return all;
}
const painted = (page) => expect(page.locator('.chart.painted')).toBeVisible();

for (const [w, h] of SIZES) {
  test(`map: a duel, ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, 'touch,seed=3,cpu=off'); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SFIDA');
    await shot(page, `map-foe-${w}`); await press(page, 'LUOGO'); await painted(page); const { stop } = await clear(page, w, h); for (const s of stop) expect(Math.min(s.r - s.l, s.b - s.t0), 'a finger finds it').toBeGreaterThanOrEqual(44);
    await shot(page, `map-duel-${w}`); await page.keyboard.press('ArrowRight'); expect(await sb(page, () => [window.__sb.screen, window.__sb.game.config.place])).toEqual(['map', 'pole']); await clear(page, w, h); await shot(page, `map-duel-other-${w}`); // his face stays at his home
    await page.getByRole('button', { name: 'LA GROTTA' }).tap(); await page.waitForFunction(() => window.__sb.screen === 'guide'); expect(await sb(page, () => window.__sb.game.config.place)).toBe('grotto'); expect(errors).toEqual([]);
  });
}
// Everybody has a road of his own: each of them on the smallest phone, and one on the others.
for (const [w, h, id] of [...ROSTER_ORDER.map((id) => [568, 320, id]), [844, 390, 'babbo'], [1920, 1080, 'babbo']]) test(`map: the Scala Santa of ${id}, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, `touch,seed=3,cpu=off,p1=${id}`); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA');
  for (let i = 1; ; i++) {
    await expect(page.getByText(`GRADINO ${i} / 5`)).toBeVisible(); await painted(page); await clear(page, w, h); await page.waitForTimeout(1400); await shot(page, `map-road-${id}-${i}-${w}`); // the road is drawn by then
    await press(page, 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight'); if (i === 5) break;
    await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung');
  }
  expect(errors).toEqual([]);
});
test('map: with the keys, the one chosen is ringed and in the light', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); const { errors } = await boot(page, 'seed=3,cpu=off'); await mapHere(page); for (const k of ['Enter', 'Enter']) await page.keyboard.press(k); await expect(page.getByRole('button', { name: 'LUOGO' })).toBeVisible();
  await press(page, 'LUOGO'); await page.keyboard.press('ArrowRight'); await painted(page); await clear(page, 1920, 1080); await shot(page, 'map-keys-1920'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__sb.screen === 'guide'); expect(errors).toEqual([]);
});
test('map: who wants less motion sees the road at once, and nothing blinks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await boot(page, 'touch,seed=3,cpu=off'); await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click(); await climb(page); await page.waitForFunction(() => window.__sb.screen === 'fight'); await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung');
  expect(await page.evaluate(() => [...new Set([...document.querySelectorAll('.chart .now')].map((p) => getComputedStyle(p).opacity))])).toEqual(['1']); expect(await page.evaluate(() => [getComputedStyle(document.querySelector('.chart .now')).animationName, getComputedStyle(document.querySelector('.stop.next'), '::before').animationName])).toEqual(['none', 'none']);
});
test('map: the road goes on by itself', async ({ page }) => {
  await boot(page, 'touch,seed=3,cpu=off'); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA'); const from = Date.now(); await page.waitForFunction(() => window.__sb.screen === 'guide', null, { timeout: 15_000 }); expect(Date.now() - from).toBeGreaterThan(3500);
});
test('map: its code does not come: no page speaks of it, and the ladder goes on to the commands', async ({ page }) => {
  await page.route('**/src/app/map.js', (r) => r.abort()); await boot(page, 'touch,seed=3,cpu=off'); await page.waitForFunction(() => window.__sb.map === 'lost'); await press(page, 'TOCCA PER INIZIARE', 'SFIDA'); await expect(page.getByRole('button', { name: 'BOTTE!' })).toBeVisible(); await expect(page.getByRole('button', { name: 'LUOGO' })).toHaveCount(0);
  await press(page, 'INDIETRO', 'SCALA SANTA'); await expect(page.locator('.guide')).toBeVisible();
});
