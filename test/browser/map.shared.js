import { expect } from '@playwright/test';
import { ladderOf } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { boot, endMatch, mapHere, press, sb, shot } from './helpers.js';

// The two pages of the map: the row of the places and the road of the Scala Santa. What the numbers alone can say is in test/unit/roads.test.js and flight.test.js: here it is what one sees.
// No full screen: in it the window of the test's Chromium takes neither another size nor a finger beyond its own.
const small = (page) => page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; });
export const toRoad = async (page, flags = '') => { const { errors } = await boot(page, `touch,seed=3,cpu=off${flags}`); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA'); await expect(page.locator('.world')).toBeVisible(); return errors; };
export const toRow = async (page, flags = '') => { await small(page); const { errors } = await boot(page, `touch,seed=3,cpu=off,p1=babbo,p2=gesu${flags}`); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'LUOGO'); await expect(page.locator('.choice')).toBeVisible(); return errors; };
// Whether somebody looks at the page: while nobody does, the road does not go on by itself.
const seen = (page, yes) => page.evaluate((state) => { Object.defineProperty(document, 'visibilityState', { value: state, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, yes ? 'visible' : 'hidden');
export const inked = (page) => page.waitForFunction(() => [...document.querySelectorAll('#ui .stop .ink')].every((c) => c.width !== 300) && document.querySelector('#ui img.ground').className === 'ground' && document.querySelector('.next .large, [aria-pressed="true"] .large'));

// What lies on what, as one sees it now. Nothing of the page is outside, or on another; no name, no face and no road is under a name, the title or a button, and no road under a face.
export async function clear(page, what) {
  const { bad, names, dashes } = await page.evaluate(() => {
    const W = innerWidth, H = innerHeight, rect = (e) => { const r = e.getBoundingClientRect(); return { is: e.textContent || e.className, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, cross = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, bad = [];
    const all = (sel) => [...document.querySelectorAll(`#ui ${sel}`)].filter((e) => !e.closest('.none')).map(rect).filter((r) => r.r > 0 && r.l < W && r.b > 0 && r.t < H), names = all('.stop b'), said = [...all('h1'), ...all('.feet button'), ...names], faces = all('.stop .faces span'), points = [];
    for (const p of document.querySelectorAll('#ui .roads > path')) for (let i = 0, n = p.getTotalLength(), m = p.getScreenCTM(); i <= n; i += 0.5) { const q = p.getPointAtLength(i).matrixTransform(m); points.push([q.x, q.y]); }
    for (const d of all('.dash')) points.push([d.l + 2, (d.t + d.b) / 2], [(d.l + d.r) / 2, (d.t + d.b) / 2], [d.r - 2, (d.t + d.b) / 2]);
    for (const b of said) if (b.l < 0 || b.t < 0 || b.r > W || b.b > H) bad.push(`${b.is} is not whole`); said.forEach((a, i) => { for (const b of said.slice(i + 1)) if (cross(a, b)) bad.push(`${a.is} lies on ${b.is}`); });
    for (const b of said) { if (faces.some((f) => cross(f, b))) bad.push(`a face lies on ${b.is}`); if (names.includes(b) && points.some(([x, y]) => x > b.l && x < b.r && y > b.t && y < b.b)) bad.push(`a road goes through ${b.is}`); }
    for (const f of faces) if (points.some(([x, y]) => Math.hypot(x - (f.l + f.r) / 2, y - (f.t + f.b) / 2) < (f.r - f.l) / 2)) bad.push('a road goes under a face');
    const next = all('.next .pic')[0]; if (next) for (const b of said) if (cross(b, next)) bad.push(`${b.is} lies on the next place`);
    for (const e of document.querySelectorAll('#ui b, #ui h1, #ui h1 small, #ui button')) if (parseFloat(getComputedStyle(e).fontSize) < parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.8) bad.push(`${e.textContent} is too small to read`);
    return { bad, names: names.map((b) => b.is), dashes: points.length };
  });
  expect(bad, what).toEqual([]); return { names, dashes };
}
// Every rung of `id`: the way of the camera, forty moments of it, and where it ends.
export async function road(page, id, w, h) {
  await page.setViewportSize({ width: w, height: h }); const errors = await toRoad(page, `,p1=${id}`), rungs = ladderOf(id);
  for (const [i, foe] of rungs.entries()) {
    await expect(page.getByText(`GRADINO ${i + 1} / ${rungs.length}`)).toBeVisible(); await seen(page, false); // the way is read while it is flown: the large drawing may come after its end
    const way = await page.evaluate(async () => {
      const r = (e) => e.getBoundingClientRect(), pic = document.querySelector('.next .pic'), faces = document.querySelector('.next .faces'), over = [], all = () => document.getAnimations().filter((a) => !a.animationName); await new Promise((go) => { requestAnimationFrame(() => requestAnimationFrame(go)); });
      const moves = all(); for (const a of moves) { a.pause(); a.currentTime = 0; } const first = r(document.querySelector('.world')), parchment = [first.left, first.top, first.right, first.bottom];
      for (let ms = 0; ms <= 2500; ms += 62.5) { for (const a of moves) a.currentTime = ms; const a = r(pic), f = r(faces), box = [a.left, a.top, Math.max(a.right, f.right), a.bottom]; for (const e of document.querySelectorAll('#ui h1, #ui .feet button')) { const q = r(e); if (box[0] < q.right && q.left < box[2] && box[1] < q.bottom && q.top < box[3]) over.push(`${e.textContent} at ${ms}`); } }
      for (const a of moves) a.finish(); return { moves: moves.length, over, parchment };
    });
    expect(way.moves, 'the camera, the place, its name at least').toBeGreaterThan(3); expect(way.over, `on the next place, ${foe}`).toEqual([]); const [l, t, r, b] = way.parchment; expect(l >= 0 && t >= 0 && r <= w && b <= h, `it begins above all of it: ${way.parchment}`).toBe(true);
    await inked(page); const { names, dashes } = await clear(page, `${foe}, ${w}x${h}`); expect(names.length).toBeGreaterThan(0); expect(dashes).toBeGreaterThan(20); await expect(page.locator('.next')).toHaveCount(1); await shot(page, `map-road-${id}-${i + 1}-${w}`);
    await seen(page, true); await press(page, 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight'); if (i < rungs.length - 1) { await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung'); }
  }
  expect(errors).toEqual([]);
}
const middle = (page) => page.evaluate(() => { const row = document.querySelector('.choice').getBoundingClientRect(), all = [...document.querySelectorAll('.choice .stop')].map((e) => { const r = e.querySelector('.pic').getBoundingClientRect(); return [Math.abs((r.left + r.right) / 2 - (row.left + row.right) / 2), e.getAttribute('aria-label'), e.getAttribute('aria-pressed')]; }).sort((a, b) => a[0] - b[0]); return { off: all[0][0], is: all[0][1], chosen: all.filter((a) => a[2] === 'true').map((a) => a[1]) }; });
// The row stands, with `place` in the middle, and it is the one that is chosen.
export const stands = async (page, place) => { await expect.poll(async () => { const { off, is, chosen } = await middle(page); return [off < 2, is, ...chosen, await sb(page, () => { const { config } = window.__sb.game; return config.place; })]; }, { message: place }).toEqual([true, T.places[place], T.places[place], place]); };
// `pull(by)`: a finger moves the row by so many pixels.
export async function row(page, w, h, pull) {
  await page.setViewportSize({ width: w, height: h }); const errors = await toRow(page), order = Object.keys(await page.evaluate(async () => (await import(new URL('src/app/roads.js', location.href).href)).WORLD.places)), at = order.indexOf('golgotha');
  await inked(page); const first = await middle(page); expect([first.off < 2, first.is, ...first.chosen], 'the home of who is fought').toEqual([true, T.places.golgotha, T.places.golgotha]); await clear(page, `the row, ${w}x${h}`); await shot(page, `map-row-${w}`);
  const step = await page.evaluate(() => { const [a, b] = document.querySelectorAll('.choice .stop'); return b.getBoundingClientRect().left - a.getBoundingClientRect().left; }); for (const b of await page.locator('.choice .stop').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }))) expect(b, 'a finger finds it').toBeGreaterThanOrEqual(44);
  await pull(-step * 0.8); await stands(page, order[at + 1]); await clear(page, 'one on'); await shot(page, `map-row-on-${w}`); // it holds on to the next one
  await page.locator('.choice [aria-pressed="true"]').focus(); for (let i = at + 1; i < order.length - 1; i++) await page.keyboard.press('ArrowRight'); await stands(page, order.at(-1)); await clear(page, 'the last'); for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft'); await stands(page, order[0]); await clear(page, 'the first');
  await page.getByRole('button', { name: T.places[order[1]] }).tap(); await page.waitForFunction(() => window.__sb.screen === 'guide'); expect(await sb(page, () => window.__sb.game.config.place)).toBe(order[1]); expect(errors).toEqual([]);
}
// The camera takes its time, and what it shows at the end stays two seconds. Who touches the page does not wait, wherever it is by then.
export async function goesOn(page) {
  const errors = await toRoad(page), flying = () => page.evaluate(() => document.querySelector('.world').getAnimations().length), from = Date.now(); expect(await flying()).toBe(1); await expect.poll(flying, { intervals: [50] }).toBe(0); const stood = Date.now(); expect(stood - from).toBeGreaterThan(1500);
  await page.waitForFunction(() => window.__sb.screen === 'guide', null, { timeout: 15_000 }); expect(Date.now() - stood).toBeGreaterThan(1900);
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight'); await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung'); const { width, height } = page.viewportSize(), before = Date.now(); await page.touchscreen.tap(width * 0.3, height * 0.6); await page.waitForFunction(() => window.__sb.screen === 'guide'); expect(Date.now() - before).toBeLessThan(1500); expect(errors).toEqual([]);
}
export async function calm(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await toRoad(page); await press(page, 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight'); await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'rung');
  expect(await page.evaluate(() => [document.getAnimations().length, new Set([...document.querySelectorAll('.dash')].map((d) => getComputedStyle(d).opacity)).size, document.querySelectorAll('.dash').length > 2, getComputedStyle(document.querySelector('.next .pic'), '::before').animationName])).toEqual([0, 1, true, 'none']); await inked(page); await clear(page, 'less motion');
}
export async function turned(page) {
  await small(page); await page.setViewportSize({ width: 390, height: 844 }); await boot(page, 'touch,seed=3,cpu=off'); await page.setViewportSize({ width: 844, height: 390 }); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA'); await expect(page.locator('.world')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(3000); expect(await page.evaluate(() => [window.__sb.screen, document.querySelector('.world').getAnimations().length]), 'nobody sees it').toEqual(['rung', 0]);
  await page.setViewportSize({ width: 844, height: 390 }); await expect.poll(() => page.evaluate(() => document.querySelector('.world').getAnimations()[0]?.currentTime ?? -1), 'from its beginning').toBeGreaterThanOrEqual(0); expect(await page.evaluate(() => document.querySelector('.world').getAnimations()[0].currentTime)).toBeLessThan(1500);
  await seen(page, false); await page.setViewportSize({ width: 667, height: 375 }); await expect.poll(() => page.evaluate(() => document.querySelector('.world').getAnimations().length)).toBe(0); await inked(page); await clear(page, 'and it ends where it has to on another screen');
}
