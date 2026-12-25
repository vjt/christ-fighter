import { test, expect } from '@playwright/test';
import { ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { boot, climb, endMatch, mapHere, press, sb, shot } from './helpers.js';
import { again, inFight, where } from './places.shared.js';

// The map of the places on the smallest phone, on a common one and on a large screen: everything is inside, and nothing lies on anything else.
const SIZES = [[568, 320], [844, 390], [1920, 1080]];
const boxes = (page) => page.evaluate(() => Object.fromEntries([['title', 'h1'], ['button', '.feet button'], ['name', '.stop b'], ['face', '.stop .faces span'], ['stop', '.stop']].map(([k, sel]) => [k, [...document.querySelectorAll(`#ui ${sel}`)].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent || e.getAttribute('aria-label'), l: r.left, t0: r.top, r: r.right, b: r.bottom }; })])));
const TOP = 19; // the highest drawings begin there, in hundredths of the height of the map: the antennas
const cross = (a, b) => a.l < b.r && b.l < a.r && a.t0 < b.b && b.t0 < a.b;
// The ring round the one that is chosen, or next: how near its outer edge comes to a line of words that is not its own name, and to which. Less than 0: it lies on it.
const ring = (page) => page.evaluate(() => {
  const stop = document.querySelector('#ui .stop:is([aria-pressed="true"], .next)'), at = stop.getBoundingClientRect(), css = getComputedStyle(stop, '::before'), [l, t, wide, high] = ['left', 'top', 'width', 'height'].map((k) => parseFloat(css[k])), turn = new DOMMatrix(css.transform), near = [];
  const edge = Array.from({ length: 180 }, (_, i) => turn.transformPoint(new DOMPoint((wide / 2) * Math.cos((i * Math.PI) / 90), (high / 2) * Math.sin((i * Math.PI) / 90)))).map((p) => [at.left + l + wide / 2 + p.x, at.top + t + high / 2 + p.y]);
  for (const e of document.querySelectorAll('#ui h1, #ui .feet button, #ui .stop b')) if (!stop.contains(e)) for (const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); words.nextNode();) {
    const line = document.createRange(); line.selectNodeContents(words.currentNode); const r = line.getBoundingClientRect();
    near.push([Math.min(...edge.map(([x, y]) => { const dx = Math.max(r.left - x, x - r.right), dy = Math.max(r.top - y, y - r.bottom); return dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy); })), line.toString()]);
  }
  return near.sort(([a], [b]) => a - b)[0];
});
async function clear(page, w, h) {
  const all = await boxes(page), one = [...all.title, ...all.button, ...all.name], where = JSON.stringify(all);
  for (const b of [...one, ...all.face]) expect(b.l >= 0 && b.t0 >= 0 && b.r <= w && b.b <= h, `${JSON.stringify(b)} is outside`).toBe(true);
  for (const [i, a] of one.entries()) for (const b of one.slice(i + 1)) expect(cross(a, b), `${a.t} lies on ${b.t} ${where}`).toBe(false);
  for (const f of all.face) for (const b of one) expect(cross(f, b), `a face lies on ${b.t} ${where}`).toBe(false);
  const chart = await page.locator('.chart').boundingBox(); for (const t of all.title) expect(((t.b - chart.y) / chart.height) * 100, 'the title is above the drawings').toBeLessThan(TOP);
  const [near, words] = await ring(page); expect(near, `the ring and ${words}`).toBeGreaterThan(1);
  // the roads, a point every half unit
  const road = await page.evaluate(() => { const svg = document.querySelector('.chart svg'), r = svg.getBoundingClientRect(), k = r.width / 200, all = []; for (const p of svg.querySelectorAll('.ahead, .walked')) for (let i = 0, n = p.getTotalLength(); i <= n; i += 0.5) { const { x, y } = p.getPointAtLength(i); all.push([r.left + x * k, r.top + y * k]); } return all; });
  expect(road.length).toBeGreaterThan(50); for (const b of one) expect(road.find(([x, y]) => x > b.l && x < b.r && y > b.t0 && y < b.b), `the road goes through ${b.t}`).toBeUndefined();
  expect(all.stop.length).toBe(Object.keys(T.places).length); return all;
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
  await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, `touch,seed=3,cpu=off,p1=${id}`); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA'); const rungs = ladderOf(id).length;
  for (let i = 1; ; i++) {
    await expect(page.getByText(`GRADINO ${i} / ${rungs}`)).toBeVisible(); await painted(page); await clear(page, w, h); await page.waitForTimeout(1400); await shot(page, `map-road-${id}-${i}-${w}`); // the road is drawn by then
    await press(page, 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight'); if (i === rungs) break;
    await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung');
  }
  expect(errors).toEqual([]);
});
// Where the ink of the picture is: what is much darker than the parchment round it. A picture whose drawings are elsewhere, or less wide, is seen here.
test('map: every road goes from the ink of one drawing to that of another, and over none', async ({ page }) => {
  await boot(page, 'seed=3,cpu=off'); await mapHere(page);
  const wrong = await page.evaluate(async () => {
    const { PLACES, roadOf } = await import(new URL('src/app/map.js', location.href).href), img = new Image(), k = 8, W = 200 * k; img.src = 'assets/map.webp'; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: W, height: 100 * k }).getContext('2d'); c.drawImage(img, 0, 0, W, 100 * k); const { data } = c.getImageData(0, 0, W, 100 * k), light = (x, y) => { const i = 4 * (y * W + x); return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; };
    const ink = Object.fromEntries(Object.entries(PLACES).map(([place, [mx, my]]) => {
      const all = []; for (let y = (my - 11.5) * k; y < (my + 11.5) * k; y += 2) for (let x = (mx - 17) * k; x < (mx + 17) * k; x += 2) { const round = []; for (let j = -40; j <= 40; j += 16) for (let i = -40; i <= 40; i += 16) round.push(light(x + i, y + j)); round.sort((a, b) => a - b); if (round[28] - light(x, y) > 40) all.push([x / k, y / k]); }
      return [place, all];
    })), off = (place, [x, y]) => Math.min(...ink[place].map(([a, b]) => Math.hypot(a - x, b - y))), wrong = Object.entries(ink).filter(([, all]) => all.length < 500).map(([place]) => `nothing is drawn at ${place}`), names = Object.keys(PLACES);
    for (const from of names) for (const to of [...names, 'chest']) {
      let dashes; try { dashes = roadOf(from, to); } catch { continue; } if (!dashes.length) continue; // no saint goes that way
      const n = dashes.join('').match(/-?[\d.]+/g).map(Number), points = []; for (let i = 0; i < n.length; i += 4) for (const t of [0, 0.5, 1]) points.push([n[i] + (n[i + 2] - n[i]) * t, n[i + 1] + (n[i + 3] - n[i + 1]) * t]);
      for (const [place, p] of [[from, points[0]], [to, points.at(-1)]]) if (place !== 'chest' && off(place, p) > 3) wrong.push(`${from} ${to}: it ends ${off(place, p).toFixed(1)} from the drawing of ${place}`);
      for (const place of names) { const d = Math.min(...points.map((p) => off(place, p))); if (d < 1) wrong.push(`${from} ${to}: it goes over ${place}`); }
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
