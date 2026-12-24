import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';
import { readable } from './commands.shared.js';
import { VIEWPORTS } from '../../src/input/touch-layout.js';

// A console under a television: a pad and nothing else, and who reads is three metres away.
// Without that argument this browser, which has no screen, makes each letter a whole number of pixels wide, and a line of large letters is not twice the line of small ones.
test.use({ viewport: { width: 1920, height: 1080 }, launchOptions: { args: ['--font-render-hinting=none'] } });
const FAR = 36; // px on 1080 lines: under this nobody reads it from the sofa
const YELLOW = 'rgb(255, 213, 74)';
// Who has something yellow on him, of all that is on a page: only what the light is on, and that is its ring.
const yellow = (page) => page.evaluate((y) => [...document.querySelectorAll('#ui *')].flatMap((e) => ['', '::after'].flatMap((part) => {
  const s = getComputedStyle(e, part); if (part && (s.content === 'none' || s.content === 'normal')) return [];
  return ['color', 'backgroundColor', 'borderTopColor', 'boxShadow', 'accentColor', ...(s.outlineStyle === 'none' ? [] : ['outlineColor'])].filter((k) => s[k].includes(y)).map((k) => `${e === document.activeElement ? 'the light' : e.textContent}${part} ${k}`);
})), YELLOW);

test('from the title to the fight and back with the pad alone, on a television', async ({ page }) => {
  await page.addInitScript(() => { window.__pads = [{ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; navigator.getGamepads = () => window.__pads; });
  const { errors } = await boot(page, 'seed=3,cpu=off'), on = (screen) => page.waitForFunction((x) => window.__sb.screen === x, screen);
  const tap = (i) => sb(page, async (b) => {
    const [pad] = window.__pads, frames = async (n) => { for (let k = 0; k < n; k++) await new Promise(requestAnimationFrame); };
    for (const pressed of [true, false]) { pad.buttons[b] = { pressed, value: +pressed }; await frames(3); }
  }, i);
  const [A, B, START, DOWN] = [0, 1, 9, 13], least = {};
  const look = async (name) => {
    await page.waitForTimeout(300); await readable(page, `tv-${name}`); expect((await yellow(page)).filter((x) => x !== 'the light outlineColor'), name).toEqual([]);
    least[name] = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#ui .panel *')].filter((e) => e.offsetParent !== null && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))));
    expect(least[name], name).toBeGreaterThanOrEqual(FAR);
  };
  const to = async (name) => { const b = page.getByRole('button', { name, exact: true }); for (let i = 0; i < 6 && !(await b.evaluate((e) => e === document.activeElement)); i++) await tap(DOWN); await expect(b).toBeFocused(); };
  await page.waitForFunction(() => window.__sb.artReady); await look('title');
  await to('COMANDI'); await tap(A); await expect(page.locator('.guide.pad')).toBeVisible(); await to('REGOLE'); await tap(A); await expect(page.locator('.rules')).toBeVisible(); await look('rules'); await tap(B); await expect(page.locator('.guide.pad')).toBeVisible(); await tap(B); await on('title');
  await tap(START); await on('select'); await tap(B); await on('title'); await tap(START); await on('select'); await look('select');
  await to('MOSSE'); const card = page.getByRole('button', { name: 'MOSSE', exact: true });
  expect(await card.evaluate((b) => { const s = getComputedStyle(b); return [s.outlineStyle, parseFloat(s.outlineWidth) >= 6, s.outlineColor]; }), 'the light is seen').toEqual(['solid', true, YELLOW]);
  expect(await page.locator('[data-main]').evaluate((b) => [getComputedStyle(b).outlineStyle, getComputedStyle(b, '::after').animationName]), 'and nothing else calls').toEqual(['none', 'none']); await shot(page, 'tv-light'); await tap(A); await expect(page.locator('.told')).toBeVisible(); await look('card');
  await tap(B); await expect(page.locator('.told')).toHaveCount(0); await tap(A); await on('opponent'); await look('opponent'); await tap(B); await on('select'); await tap(A); await tap(A);
  await expect(page.locator('.guide.pad')).toBeVisible(); await look('guide'); await tap(A); await page.waitForFunction(() => window.__sb.state.phase === 'fight' && !window.__sb.paused); await shot(page, 'tv-fight');
  await sb(page, () => { window.__asleep = window.__pads; window.__pads = [null]; }); await page.waitForFunction(() => window.__sb.paused); await expect(page.getByText('Il pad si è scollegato')).toBeVisible(); await look('asleep');
  await sb(page, () => { window.__pads = window.__asleep; }); await tap(B); await page.waitForFunction(() => !window.__sb.paused);
  console.log('SMALLEST', JSON.stringify(least)); expect(Math.min(least.guide, least.rules), 'the commands and the rules fill the screen').toBeGreaterThanOrEqual(53); expect(errors).toEqual([]);
});

const NO_WHOLE = () => { Element.prototype.requestFullscreen = undefined; }; // a full screen window cannot be made smaller
test('the pages are as large as the screen is: twice of 960x540 on a television, and on a phone as they were made', async ({ page }) => {
  await page.addInitScript(NO_WHOLE); await boot(page, 'seed=3'); await page.waitForFunction(() => window.__sb.artReady); const root = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('#ui .panel *')].filter((e) => e.offsetParent !== null && !e.closest('canvas')).map((e) => { const r = e.getBoundingClientRect(); return [e.className || e.tagName, r.x, r.y, r.width, r.height]; }));
  for (const at of ['title', 'select', 'opponent']) {
    await page.setViewportSize({ width: 960, height: 540 }); await page.waitForTimeout(300); const small = await boxes(); expect(await root()).toBe(16); await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(300); const large = await boxes(); expect(await root()).toBe(32);
    expect(large.length).toBe(small.length); expect(small.length).toBeGreaterThan(5); for (const [i, [what, ...box]] of large.entries()) for (const [k, v] of box.entries()) expect(Math.abs(v - 2 * small[i][k + 1]), `${at}: ${what} ${JSON.stringify([small[i], box])}`).toBeLessThanOrEqual(3); // letters are not twice as wide to the last pixel
    if (at !== 'opponent') await page.locator('[data-main]').click();
  }
  for (const { w, h } of VIEWPORTS.filter(({ h: tall }) => tall <= 540)) { await page.setViewportSize({ width: w, height: h }); expect(await root(), `${w}x${h}`).toBe(16); }
});
for (const [w, h] of [[844, 390], [1280, 720], [1440, 900], [1920, 1080]]) test(`the light and what is chosen, ${w}x${h}`, async ({ page }) => {
  await page.addInitScript(NO_WHOLE); await page.setViewportSize({ width: w, height: h }); await boot(page, 'seed=3'); await page.waitForFunction(() => window.__sb.artReady);
  const light = async (name, where) => { await where.focus(); await expect(where).toBeFocused(); await page.waitForTimeout(300); expect(await yellow(page), name).toEqual(['the light outlineColor']); await shot(page, `light-${name}-${w}`); }, key = (k) => page.keyboard.press(k);
  const main = page.locator('[data-main]'), chosen = page.locator('.tile[aria-pressed="true"]');
  await key('Enter'); await light('card', page.getByRole('button', { name: 'MOSSE', exact: true })); await light('chosen', chosen); await light('level', page.getByRole('button', { name: 'PARROCO' })); await light('sfida', main);
  await key('Enter'); await light('opponent', main); await page.locator('.tile').first().focus(); await key('Enter'); await light('double', chosen); // the same saint, in his other colours
});
