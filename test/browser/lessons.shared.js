import { expect, test } from '@playwright/test';
import { LESSONS, WORDS } from '../../src/data/lessons.js';
import { boot, press, sb, shot, touchDriver } from './helpers.js';
import { oneMain } from './menus.shared.js';

// CATECHISMO, from the title. `from`: the first lesson that is not known yet, by its id; null: they all are.
export async function learn(page, flags, from = LESSONS[0].id) {
  const known = []; for (const { id } of LESSONS) { if (id === from) break; known.push(id, `${id}:babbo`); } // a lesson is of all or of one fighter: the other mark is of nothing
  await page.addInitScript((all) => localStorage.setItem('sb-lessons', all), known.join(' '));
  const { errors } = await boot(page, `cpu=off,seed=1,p1=babbo,${flags}`); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'CATECHISMO'); await page.waitForFunction(() => window.__sb.screen === 'lessons'); return errors;
}
export async function begin(page) {
  await page.locator('#ui [data-main]').click(); await page.waitForFunction(() => window.__sb.screen === 'fight' && !window.__sb.paused, null, { timeout: 30_000 }); await expect(page.locator('.lesson .how')).toBeVisible();
}
export const near = (page) => sb(page, () => { const [a, b] = window.__sb.state.fighters; a.x = 420; b.x = 520; });
export const rest = (page) => page.waitForFunction(() => window.__sb.state.phase === 'fight' && window.__sb.state.fighters.every((f) => ['idle', 'crouch'].includes(f.action)), null, { timeout: 30_000 });
export const done = (page, n) => expect(page.locator('.lesson .dots .on')).toHaveCount(n, { timeout: 15_000 });
export const nameOf = (id) => LESSONS.find((l) => l.id === id)?.name ?? WORDS.free.name;
export const at = (page, id) => expect(page.locator('.lesson .head')).toContainText(nameOf(id), { timeout: 15_000 });

// CATECHISMO on the smallest phone, on a common one and on a large screen: everything is inside, and what is said over the fight lies neither on the bars nor on what one presses.
const layout = (page) => sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
const box = (page, sel) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, small: Math.min(...(e.tagName === 'BUTTON' ? [e] : [...e.querySelectorAll('p')]).map((x) => parseFloat(getComputedStyle(x).fontSize))) }; });
async function clear(page, w, h, touch) {
  const said = await box(page, '.lesson .lines'), out = await box(page, '.lesson button'), L = await layout(page), k = Math.min(w / 960, h / 540); expect(said.b, `over the heads: ${await page.locator('.lesson .lines').textContent()}`).toBeLessThanOrEqual(h / 2 - 42 * k);
  const has = await page.locator('.lesson button').isVisible(); if (has) { expect(out.r - out.x).toBeGreaterThanOrEqual(56); expect(out.b - out.y).toBeGreaterThanOrEqual(44); expect(said.r).toBeLessThanOrEqual(out.x); }
  const rect = (p) => ({ x: p.x, y: p.y, r: p.x + p.w, b: p.y + p.h }), round = (b) => ({ x: b.cx - b.r, y: b.cy - b.r, r: b.cx + b.r, b: b.cy + b.r }), zones = touch ? [round(L.buttons.light), round(L.buttons.heavy), rect(L.buttons.super), rect(L.pause)] : [];
  for (const one of has ? [said, out] : [said]) {
    expect(one.x >= 0 && one.r <= w, JSON.stringify(one)).toBe(true); expect(one.y, 'under the bars').toBeGreaterThanOrEqual(h / 2 - 175 * k); expect(one.small).toBeGreaterThanOrEqual(18);
    for (const z of zones) expect(one.x < z.r && z.x < one.r && one.y < z.b && z.y < one.b, `${JSON.stringify(one)} lies on ${JSON.stringify(z)}`).toBe(false);
  }
}
async function pause(page, flags) {
  if (flags) { const { pause: q } = await layout(page); await touchDriver(page).tap(q.x + q.w / 2, q.y + q.h / 2); } else await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__sb.paused);
}
const tapLight = async (page, touch) => { if (!touch) { await page.keyboard.press('KeyJ', { delay: 60 }); return; } const { buttons: { light } } = await layout(page); await touchDriver(page).tap(light.cx, light.cy); };
// His first special, which throws a parcel, or, `up`, another one.
function specialOf(page, flags, { swipeZone: z }) {
  const x = z.x + 60, y = z.y + 100, td = touchDriver(page);
  return async (up) => { if (flags) { await td.swipe(x, up ? y + 40 : y - 40, x, up ? y - 40 : y + 40, 90); return; } if (up) await page.keyboard.down('KeyW'); await page.keyboard.press('KeyL', { delay: 60 }); if (up) await page.keyboard.up('KeyW'); };
}
// Two seconds later on this machine it would be gone: while the parcel flies everything stands still, for the picture. `go` lets it fly on.
const flies = (page) => page.waitForFunction(() => { const s = window.__sb.state; if (!s.projectiles.length) return false; s.hitstop = 100_000; return true; }, null, { timeout: 15_000 }), go = (page) => sb(page, () => { window.__sb.state.hitstop = 1; });
async function finish(page, flags, name) {
  await near(page); await tapLight(page, !!flags); await page.waitForFunction(() => window.__sb.state.phase === 'finish', null, { timeout: 30_000 }); expect(await page.locator('.lesson').isVisible(), 'the rings are alone').toBe(false);
  for (const [n, beat] of [90, 180, 270].entries()) { await page.waitForFunction((p) => window.__sb.state.phaseTicks >= p - 3, beat, { timeout: 60_000 }); await tapLight(page, !!flags); await page.waitForFunction((n) => (window.__sb.state.finish?.results.length ?? 9) > n, n); }
  await page.waitForFunction(() => window.__sb.state.phase === 'fatality' && window.__sb.state.phaseTicks > 90, null, { timeout: 60_000 }); if (name) await shot(page, name); await rest(page);
}
// The same in 3D, as nearly everybody sees it: the first lesson, a special, a finisher, and what comes at the end. The finisher not on the large screen, which this machine draws too slowly.
export function carved(w, h, flags) {
  test(`lessons: the wooden dummy in 3D, ${w}x${h}`, async ({ page }) => {
    test.setTimeout(300_000); await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, `figures=3d${flags && ','}${flags}`), to = async (id) => { while (!(await page.locator('.lesson .head').textContent()).includes(nameOf(id))) await press(page, 'SALTA'); await page.waitForTimeout(500); };
    await begin(page); await page.waitForFunction(() => window.__sb.solid.on); await page.waitForTimeout(1500); await shot(page, `lessons-3d-first-${w}`);
    await to('special'); await sb(page, () => { const [a, b] = window.__sb.state.fighters; a.x = 300; b.x = 900; }); await specialOf(page, flags, await layout(page))(false); await flies(page); await done(page, 1); await shot(page, `lessons-3d-special-${w}`); await go(page); await rest(page);
    await to('fatality'); if (flags) { await finish(page, flags, `lessons-3d-fatality-${w}`); await done(page, 1); } await shot(page, `lessons-3d-last-${w}`); await press(page, 'SALTA'); await at(page, 'free'); await page.waitForTimeout(800); await shot(page, `lessons-3d-end-${w}`); expect(errors).toEqual([]);
  });
}
export function looks(w, h, flags) {
  test(`lessons: the page and the first lesson, ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, flags); await oneMain(page, 'lessons');
    for (const el of await page.locator('#ui .panel > *, #ui button').all()) { const r = await el.boundingBox(); if (r) expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, `${await el.textContent()} ${JSON.stringify(r)}`).toBe(true); }
    await shot(page, `lessons-page-${w}`); await begin(page); await at(page, 'walk'); await page.waitForTimeout(700); await clear(page, w, h, !!flags); await shot(page, `lessons-first-${w}`);
    if (!flags) { await page.keyboard.press('KeyD', { delay: 700 }); await done(page, 1); await clear(page, w, h, false); await shot(page, `lessons-first-done-${w}`); }
    await pause(page, flags); await expect(page.getByRole('button', { name: 'SALTA' })).toBeVisible(); await page.waitForTimeout(300); for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.y >= 0 && r.y + r.height <= h && r.x >= 0 && r.x + r.width <= w, `${await b.textContent()} ${JSON.stringify(r)}`).toBe(true); }
    await shot(page, `lessons-pause-${w}`); await press(page, 'SALTA'); await at(page, 'jump'); for (const { id } of LESSONS.slice(2)) { await clear(page, w, h, !!flags); await press(page, 'SALTA'); await at(page, id); if (!flags && id === 'super') { await page.keyboard.press('Space', { delay: 60 }); await done(page, 1); await rest(page); } } await clear(page, w, h, !!flags); await shot(page, `lessons-skipped-${w}`); await press(page, 'SALTA'); await at(page, 'free'); await clear(page, w, h, !!flags); await pause(page, flags); await press(page, 'ESCI'); await page.waitForFunction(() => window.__sb.screen === 'lessons'); expect(errors).toEqual([]);
  });
  test(`lessons: a special, the right one and another, ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, flags, 'special'); await begin(page); await at(page, 'special'); const L = await layout(page), special = specialOf(page, flags, L);
    await special(false); await flies(page); await done(page, 1); await clear(page, w, h, !!flags); await shot(page, `lessons-special-${w}`); await go(page); await rest(page);
    await special(true); await expect(page.locator('.lesson .bad')).toBeVisible({ timeout: 15_000 }); await done(page, 1); await clear(page, w, h, !!flags); await shot(page, `lessons-special-other-${w}`); expect(errors).toEqual([]);
  });
  test(`lessons: the last one, by the finisher, and what comes after it, ${w}x${h}`, async ({ page }) => {
    test.setTimeout(150_000); await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, flags, 'fatality'); await begin(page); await at(page, 'fatality'); await page.waitForTimeout(700); await clear(page, w, h, !!flags); await shot(page, `lessons-last-${w}`);
    for (let i = 1; i <= 3; i++) { await finish(page, flags, i === 1 ? `lessons-fatality-${w}` : ''); await done(page, i); }
    await shot(page, `lessons-end-${w}`); await at(page, 'free'); await clear(page, w, h, !!flags); await shot(page, `lessons-free-${w}`); expect(await sb(page, () => localStorage.getItem('sb-lessons'))).toContain('fatality:babbo');
    await pause(page, flags); await press(page, 'ESCI'); await page.waitForFunction(() => window.__sb.screen === 'lessons'); await expect(page.getByRole('button', { name: 'PRATICA LIBERA' })).toBeVisible(); await page.waitForTimeout(300); await shot(page, `lessons-known-${w}`); expect(errors).toEqual([]);
  });
}
