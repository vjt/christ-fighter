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
const box = (page, sel) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, small: Math.min(...[e, ...e.querySelectorAll('p, button')].map((x) => parseFloat(getComputedStyle(x).fontSize))) }; });
async function clear(page, w, h, touch) {
  const all = await box(page, '.lesson'), out = await box(page, '.lesson button'), L = await layout(page), k = Math.min(w / 960, h / 540); expect(all.x >= 0 && all.r <= w, JSON.stringify(all)).toBe(true); expect(all.y, 'under the bars').toBeGreaterThanOrEqual(h / 2 - 175 * k); expect(all.b, 'over the heads').toBeLessThan(h * 0.62);
  expect(out.r - out.x).toBeGreaterThanOrEqual(56); expect(out.b - out.y).toBeGreaterThanOrEqual(44); expect(out.small).toBeGreaterThanOrEqual(18); if (!touch) return;
  const { light, heavy, super: pill } = L.buttons, zones = [light, heavy].map((b) => ({ x: b.cx - b.r, y: b.cy - b.r, r: b.cx + b.r, b: b.cy + b.r })).concat([pill, L.pause].map((p) => ({ x: p.x, y: p.y, r: p.x + p.w, b: p.y + p.h })));
  for (const z of zones) expect(all.x < z.r && z.x < all.r && all.y < z.b && z.y < all.b, `${JSON.stringify(all)} lies on ${JSON.stringify(z)}`).toBe(false);
}
const tapLight = async (page, touch) => { if (!touch) { await page.keyboard.press('KeyJ', { delay: 60 }); return; } const { buttons: { light } } = await layout(page); await touchDriver(page).tap(light.cx, light.cy); };
export function looks(w, h, flags) {
  test(`lessons: the page and the first lesson, ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, flags); await oneMain(page, 'lessons');
    for (const el of await page.locator('#ui .panel > *, #ui button').all()) { const r = await el.boundingBox(); if (r) expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, `${await el.textContent()} ${JSON.stringify(r)}`).toBe(true); }
    await shot(page, `lessons-page-${w}`); await begin(page); await at(page, 'walk'); await page.waitForTimeout(700); await clear(page, w, h, !!flags); await shot(page, `lessons-first-${w}`);
    if (!flags) { await page.keyboard.press('KeyD', { delay: 700 }); await done(page, 1); await clear(page, w, h, false); await shot(page, `lessons-first-done-${w}`); }
    await page.keyboard.press('Escape'); await expect(page.getByRole('button', { name: 'SALTA' })).toBeVisible(); await page.waitForTimeout(300); for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.y >= 0 && r.y + r.height <= h && r.x >= 0 && r.x + r.width <= w, `${await b.textContent()} ${JSON.stringify(r)}`).toBe(true); }
    await shot(page, `lessons-pause-${w}`); await press(page, 'SALTA'); await at(page, 'jump'); await page.keyboard.press('Escape'); await press(page, 'ESCI'); await page.waitForFunction(() => window.__sb.screen === 'lessons'); expect(errors).toEqual([]);
  });
  test(`lessons: a special, the right one and another, ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, flags, 'special'); await begin(page); await at(page, 'special'); const L = await layout(page), x = L.swipeZone.x + 60, y = L.swipeZone.y + 100, td = touchDriver(page);
    const special = async (up) => { if (flags) await td.swipe(x, up ? y + 40 : y - 40, x, up ? y - 40 : y + 40, 90); else { if (up) await page.keyboard.down('KeyW'); await page.keyboard.press('KeyL', { delay: 60 }); if (up) await page.keyboard.up('KeyW'); } };
    await special(false); await done(page, 1); await page.waitForTimeout(250); await clear(page, w, h, !!flags); await shot(page, `lessons-special-${w}`); await rest(page);
    await special(true); await expect(page.locator('.lesson .bad')).toBeVisible({ timeout: 15_000 }); await done(page, 1); await clear(page, w, h, !!flags); await shot(page, `lessons-special-other-${w}`); expect(errors).toEqual([]);
  });
  test(`lessons: the last one, by the finisher, and what comes after it, ${w}x${h}`, async ({ page }) => {
    test.setTimeout(150_000); await page.setViewportSize({ width: w, height: h }); const errors = await learn(page, flags, 'fatality'); await begin(page); await at(page, 'fatality'); await page.waitForTimeout(700); await clear(page, w, h, !!flags); await shot(page, `lessons-last-${w}`);
    for (let i = 1; i <= 3; i++) {
      await near(page); await tapLight(page, !!flags); await page.waitForFunction(() => window.__sb.state.phase === 'finish', null, { timeout: 20_000 }); expect(await page.locator('.lesson').isVisible(), 'the rings are alone').toBe(false);
      for (const [n, beat] of [90, 180, 270].entries()) { await page.waitForFunction((p) => window.__sb.state.phaseTicks >= p - 3, beat); await tapLight(page, !!flags); await page.waitForFunction((n) => (window.__sb.state.finish?.results.length ?? 9) > n, n); }
      await page.waitForFunction(() => window.__sb.state.phase === 'fatality' && window.__sb.state.phaseTicks > 90, null, { timeout: 20_000 }); if (i === 1) await shot(page, `lessons-fatality-${w}`); await rest(page); await done(page, i);
    }
    await shot(page, `lessons-end-${w}`); await at(page, 'free'); await clear(page, w, h, !!flags); await shot(page, `lessons-free-${w}`); expect(await sb(page, () => localStorage.getItem('sb-lessons'))).toContain('fatality:babbo');
    await press(page, 'ESCI'); await page.waitForFunction(() => window.__sb.screen === 'lessons'); await expect(page.getByRole('button', { name: 'PRATICA LIBERA' })).toBeVisible(); await page.waitForTimeout(300); await shot(page, `lessons-known-${w}`); expect(errors).toEqual([]);
  });
}
