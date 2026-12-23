import { expect, test } from '@playwright/test';
import { NAMES, WORD } from '../../src/app/wardrobe.js';
import { T } from '../../src/data/strings.js';
import { boot, press, sb, shot } from './helpers.js';
import { oneMain } from './menus.shared.js';

export const wear = (page) => page.locator('.wear button'), said = (page) => page.locator('.plate .strip span');
export const wears = (page, id, set) => expect(wear(page)).toHaveAttribute('aria-label', `${WORD}: ${NAMES[id][set]}`);
export const here = (page) => page.waitForFunction(() => window.__sb.clothes), saints = async (page) => { await here(page); await page.locator('#ui [data-main]').click(); await expect(wear(page)).toBeVisible(); };
// Where everything of the page is.
const places = (page) => page.locator('#ui h1, #ui button, #ui .strip').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(10 * v) / 10); }));
// The clothes on the portrait of who is chosen, as one number: another one is another portrait.
export const portrait = (page) => page.locator('.tile[aria-pressed="true"] canvas').evaluate((c) => c.getContext('2d').getImageData(0, c.height - 40, c.width, 30).data.reduce((n, v, i) => (n * 31 + v * (i % 97)) % 1_000_003, 7));
async function inside(page, w, h) {
  for (const b of await page.locator('#ui button, #ui .strip').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, `${await b.textContent()} ${JSON.stringify(r)}`).toBe(true); }
  expect(await page.locator('#ui .panel').evaluate((p) => p.scrollHeight - p.clientHeight), 'nothing to scroll').toBe(0);
  expect(await page.locator('.plate .strip > *').evaluateAll((all) => all.map((e) => { const range = document.createRange(); range.selectNodeContents(e); const r = range.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect(); return r.left >= p.left - 0.5 && r.right <= p.right + 0.5; })), 'the names in their place').toEqual([true, true]);
}

// The control on the two pages, as one finds it. `hit(button)`: a press as one does it there.
export function control(w, h, hit, flags = '') {
  test(`the control of the clothes, ${w}x${h}: a press is the next set, its portrait and its name; nothing moves, and it is still so when the page is opened again`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, `seed=1,cpu=off${flags}`), face = () => portrait(page), who = (id) => page.getByRole('button', { name: T.chars[id].name }), snap = async (name) => { await page.waitForTimeout(300); await inside(page, w, h); await shot(page, `wardrobe-${name}-${w}`); }; await saints(page);
    await wears(page, 'babbo', 0); await expect(said(page)).toHaveText(`«${T.chars.babbo.nick}»`); await oneMain(page, 'select'); await snap('select');
    const at = await places(page), was = await face(), b = await wear(page).boundingBox(); expect(b.width).toBeGreaterThanOrEqual(56); expect(b.height).toBeGreaterThanOrEqual(44);
    for (const set of [1, 2, 3, 0]) { const before = await face(); await hit(wear(page)); await wears(page, 'babbo', set); await expect(said(page)).toHaveText(NAMES.babbo[set]); await expect.poll(face).not.toBe(before); expect(await places(page), 'nothing moves').toEqual(at); }
    expect(await face(), 'four presses, and he is as he came').toBe(was); await expect(page.locator('.wear .on')).toHaveCount(1);
    for (const [id, times] of [['madonna', 1], ['giuseppe', 3]]) { await hit(who(id)); await wears(page, id, 0); for (let i = 0; i < times; i++) await hit(wear(page)); await wears(page, id, times); await snap(id); }
    await hit(page.getByRole('button', { name: T.duel })); await expect(page.getByRole('heading', { name: T.chooseOpponent })).toBeVisible(); await hit(who('giuseppe')); await wears(page, 'giuseppe', 0); await expect(page.locator('.wear .taken')).toHaveCount(1); const there = await places(page);
    for (const set of [1, 2, 0, 1]) { await hit(wear(page)); await wears(page, 'giuseppe', set); expect(await places(page)).toEqual(there); } await snap('twins');
    await page.reload(); await saints(page); await hit(who('giuseppe')); await wears(page, 'giuseppe', 3); await expect(said(page)).toHaveText(NAMES.giuseppe[3]); await hit(who('madonna')); await wears(page, 'madonna', 1); expect(errors).toEqual([]);
  });
}
// What is asked for of the clothes, by its name.
export const asks = (page) => { const all = []; page.on('request', (r) => { const m = r.url().match(/(clothes\/[\w-]+\.webp|dye[sd]\.js|wardrobe\.js)/); if (m) all.push(m[1]); }); return all; };
export const worn = (page) => sb(page, async () => { const { setsOf } = await import(new URL('src/render/palette.js', document.baseURI).href); return setsOf(window.__sb.state); });
