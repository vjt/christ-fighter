import { expect } from '@playwright/test';
import { LATE } from '../../src/render/late.js';
import { boot, sb } from './helpers.js';

// The files that no match begins without (src/render/late.js), those that others need first.
export const FILES = ['blood', 'grab', 'in-croce', 'stars', 'effects', 'chimney', 'glory', 'fight'];
const WAITS = 'STANNO MONTANDO LA STALLA', AGAIN = 'NON ARRIVA. TOCCA PER RIPROVARE.', PAIR = 'seed=1,cpu=off,p1=babbo,p2=gesu';
const toTheMatch = async (page) => { for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); await expect(page.locator('.guide')).toBeVisible(); await page.keyboard.press('Enter'); };
const stands = (page) => sb(page, () => [window.__sb.screen, window.__sb.state.tick]);
const begun = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 0);

// `name` does not come: not while the title stands, where it is asked for once, nor at the presses that lead to the match. The match waits at its first tick, and the page
// says that it does not come: there is nothing to skip. The net is back, a touch asks once more, and the match begins.
// One that waits for others is asked for twice while the title stands: its bytes ahead, with the whole chain, and then itself in its turn.
export async function theNet(page, name) {
  let n = 0, away = true; await page.route(`**/src/render/${name}.js`, (r) => { n += 1; return away ? r.abort() : r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady);
  await expect.poll(() => n, name).toBe(LATE[name].length ? 2 : 1); expect(await sb(page, () => window.__sb.things), name).toBe(false);
  await toTheMatch(page);
  const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible(); await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible();
  await expect(page.getByRole('button', { name: 'GIOCA SUBITO, DIPINTI' })).toHaveCount(0); await expect(page.locator('#ui .hint')).toBeHidden();
  expect(await stands(page), name).toEqual(['loading', 0]);
  const asked = n; away = false; await again.click(); await begun(page); expect(n, name).toBe(asked + 1);
}

// The chain is on the line at once: while the first file of it is held back, all that wait for it are asked for too. Each is asked for once, and the match begins.
export async function theChain(page) {
  const asked = []; let come; const held = new Promise((free) => { come = free; });
  await page.route('**/src/render/*.js', async (r) => { const name = r.request().url().split('/').at(-1).replace(/\.js$/, ''); if (FILES.includes(name)) asked.push(name); if (name === 'blood') await held; return r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady);
  await expect.poll(() => [...asked].sort(), 'while blood.js is not here').toEqual([...FILES].sort()); expect(await sb(page, () => window.__sb.things)).toBe(false);
  come(); await toTheMatch(page); await begun(page); expect([...asked].sort(), 'each once').toEqual([...FILES].sort());
}

// `name` is slow: the match waits for it, the page says what for and has no button; it comes, and the match begins by itself.
export async function theSlowNet(page, name) {
  let come; const slow = new Promise((free) => { come = free; }); await page.route(`**/src/render/${name}.js`, async (r) => { await slow; return r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady); await toTheMatch(page);
  await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible(); await expect(page.locator('#ui button')).toBeHidden();
  expect(await stands(page)).toEqual(['loading', 0]);
  come(); await begun(page);
}

// A page that begins with a fight waits for `name` too: it has not begun while the file is away, and it begins when a touch has brought it.
export async function theFightAtOnce(page, name) {
  let away = true; await page.route(`**/src/render/${name}.js`, (r) => (away ? r.abort() : r.continue()));
  await page.addInitScript(() => localStorage.setItem('sb-film', 'seen')); await page.goto('./#autostart,cpu=off,seed=1');
  const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible(); expect(await stands(page)).toEqual(['loading', 0]);
  away = false; await again.click(); await begun(page);
}
