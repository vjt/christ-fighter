import { expect, test } from '@playwright/test';
import { boot, crowd, endMatch, press, sb, shot } from './helpers.js';

// One button of a screen goes on: full, red, larger than all the others, which are outlines (but for the faces, and what is chosen).
export async function oneMain(page, name) {
  const all = await page.locator('#ui button:not(.tile)').evaluateAll((bs) => bs.map((b) => {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return { t: b.textContent, main: !!b.dataset.main, chosen: b.getAttribute('aria-pressed') === 'true', fill: cs.backgroundColor, font: parseFloat(cs.fontSize), h: r.height };
  }));
  const main = all.filter((b) => b.main); expect(main.length, `${name}: one main button`).toBe(1); expect(main[0].fill, name).toBe('rgb(179, 18, 29)');
  for (const b of all) if (!b.main) { expect(b.font, `${name}: ${b.t}`).toBeLessThan(main[0].font); expect(b.h, `${name}: ${b.t}`).toBeLessThan(main[0].h + 0.5); if (!b.chosen) expect(b.fill, `${name}: ${b.t}`).toBe('rgba(0, 0, 0, 0)'); }
}
// The space bar presses the button that has the focus, once: a browser presses one too, when the key comes up, and by then it is that of the next page.
export async function theSpaceBar(page) {
  const { errors } = await boot(page, 'seed=1'), at = () => sb(page, () => window.__sb.screen), space = async () => { await page.keyboard.press('Space'); await page.waitForTimeout(200); return at(); };
  await page.waitForFunction(() => window.__sb.artReady); expect(await sb(page, () => window.__sb.things)).toBe(true); expect([await space(), await space(), await space()]).toEqual(['select', 'opponent', 'guide']);
  await page.getByRole('button', { name: 'REGOLE' }).focus(); expect(await space()).toBe('guide'); await expect(page.locator('.rules')).toBeVisible(); await space(); await expect(page.locator('.rules')).toHaveCount(0); expect(await space()).toBe('fight'); expect(errors).toEqual([]);
}
// By how much a page is higher than the screen.
const over = (page) => page.locator('#ui .panel').evaluate((p) => p.scrollHeight - p.clientHeight);
// A screen as low as the bars of a browser may leave it, and lower: a page that is higher begins with its first line, and can be scrolled to its last. `drag(from, to)`: a finger goes up the page.
export async function theLowScreen(page, name, drag = (from, to) => page.locator('#ui .panel').evaluate((p, by) => p.scrollBy(0, by), from - to)) {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, 'touch,seed=1');
  await page.waitForFunction(() => window.__sb.artReady); const press = (label) => page.getByRole('button', { name: label }).click(); let higher = 0;
  const ends = () => page.locator('#ui .panel').evaluate((p) => { const all = [...p.querySelectorAll('h1, h2, p, li, dt, dd, button, strong')].map((e) => e.getBoundingClientRect()).filter((r) => r.height); return [Math.min(...all.map((r) => r.top)), Math.max(...all.map((r) => r.bottom))]; });
  const at = async (what) => {
    expect(await over(page), `${what} at 844x390`).toBe(0);
    for (const [w, h] of [[844, 300], [568, 240]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200); await page.locator('#ui .panel').evaluate((p) => { p.scrollTop = 0; }); const by = await over(page), [top, end] = await ends(), said = `${what} at ${w}x${h}, ${by} too high`; expect(top, said).toBeGreaterThanOrEqual(-0.5);
      if (!by) { expect(end, said).toBeLessThanOrEqual(h + 0.5); continue; }
      higher += 1; if (h === 240) await shot(page, `low-${what}-${name}`); await expect.poll(async () => { await drag(h - 20, 20); await page.waitForTimeout(300); return (await ends())[1]; }, { message: said, timeout: 8000 }).toBeLessThanOrEqual(h + 0.5);
    }
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(200);
  };
  await at('title'); await press('RICONOSCIMENTI'); await at('credits'); await press('INDIETRO'); await press('TOCCA PER INIZIARE'); await at('select'); await press('SFIDA'); await at('opponent'); await press('BOTTE!'); await press('REGOLE'); await at('rules');
  expect(higher).toBeGreaterThan(3); expect(errors).toEqual([]);
}
// Title, choice, opponent, fight, pause, result: each looked at, and a picture of each. `start`: what the button of the title says.
export async function gallery(page, start, tag) {
  const { width, height } = page.viewportSize(), at = async (name) => {
    await page.waitForTimeout(300); await oneMain(page, name);
    for (const el of await page.locator('#ui .panel > *, #ui button').all()) { const r = await el.boundingBox(); if (r) expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, `${name}: ${await el.textContent()} ${JSON.stringify(r)}`).toBe(true); }
    expect(await over(page), `${name}: nothing to scroll`).toBe(0);
    const { y, height: tall } = await page.locator('[data-main]').boundingBox(); expect(y + tall, `${name}: air under the main button`).toBeLessThanOrEqual(height - 14);
    await shot(page, `menu-${name}-${tag}`);
  };
  const press = (name) => page.getByRole('button', { name }).click(), screen = (s) => page.waitForFunction((x) => window.__sb.screen === x, s);
  await page.waitForFunction(() => window.__sb.artReady);
  await at('title'); await press(start); await screen('select'); await at('select');
  await press('SFIDA'); await screen('opponent'); await at('opponent'); await press('BOTTE!'); await screen('guide'); await press('BOTTE!'); await screen('fight');
  await page.waitForFunction(() => window.__sb.state.phase === 'fight' && !window.__sb.paused);
  await page.keyboard.press('KeyP'); await page.waitForFunction(() => window.__sb.paused); await at('pause'); await press('RIPRENDI');
  await endMatch(page, 0); await screen('result'); await at('result');
}

// More than eight saints: on every page where one is chosen they stand in two rows, the upper one with the odd one, all of one size, large enough for a finger and in the middle; what says how hard the computer is stands beside
// its buttons, and all of it is on the screen, `inset` from its sides. `sizes`: [width, height, notch]; `notched(px)`: gives the page that notch. `looks()`: what else to look at on every page.
export async function twoRows(page, n, hash, sizes, { notched = async () => {}, looks = async () => {}, tag } = {}) {
  test.setTimeout(150_000); await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); await crowd(page, n); await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] }); const { errors } = await boot(page, hash); await page.waitForFunction(() => window.__sb.artReady && window.__sb.clothes);
  const on = (screen) => page.waitForFunction((s) => window.__sb.screen === s, screen), upper = Math.ceil(n / 2), tile = page.locator('.tile');
  const at = async (name) => {
    for (const which of [0, n - 1]) for (const [width, height, notch = 0] of sizes) { // who is chosen is larger
      await notched(notch); await page.setViewportSize({ width, height }); await tile.nth(which).click(); await expect(tile.nth(which)).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(200); // he grows
      const said = `${name}, ${n} of them at ${width}x${height}`, { rows, level, all } = await page.evaluate(() => {
        const box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom, wide: e.offsetWidth, high: e.offsetHeight, says: e.textContent }; };
        return { rows: [...document.querySelectorAll('.tiles')].map((r) => [...r.children].map(box)), level: [...document.querySelectorAll('.level > *')].map(box), all: [...document.querySelectorAll('#ui .panel *')].map(box).filter((b) => b.wide) };
      });
      expect(rows.map((r) => r.length), said).toEqual([upper, n - upper]); const { wide, high } = rows[0][0]; for (const t of rows.flat()) expect([t.wide, t.high], said).toEqual([wide, high]);
      for (const r of rows) expect(Math.abs(r[0].left + r.at(-1).right - width), `${said}: in the middle`).toBeLessThan(0.1 * wide); // who is chosen is larger, to one side
      expect(rows[0][1].bottom, said).toBeLessThanOrEqual(rows[1][1].top); for (const b of all) expect(b.left >= notch && b.top >= 0 && b.right <= width - notch && b.bottom <= height, `${said}: ${JSON.stringify(b)}`).toBe(true);
      expect(level.length, said).toBe(name === 'select' ? 2 : 0); if (level.length) { const [label, pills] = level; expect(label.right, said).toBeLessThan(pills.left); expect(Math.abs(label.top + label.bottom - pills.top - pills.bottom), said).toBeLessThan(2); }
      expect(await over(page), `${said}: nothing to scroll`).toBe(0); const { y, height: tall } = await page.locator('[data-main]').boundingBox(); expect(y + tall, `${said}: air under the main button`).toBeLessThanOrEqual(height - 14); await looks();
      if (tag && !which) await shot(page, `rows-${tag}-${n}-${name}-${width}x${height}`);
    }
  };
  const start = page.locator('[data-main]'); await start.click(); await on('select'); await at('select'); await press(page, 'SFIDA'); await on('opponent'); await at('opponent');
  await press(page, 'INDIETRO'); await on('select'); await press(page, 'INDIETRO'); await on('title'); await press(page, 'CATECHISMO'); await on('lessons'); await at('lessons'); expect(errors).toEqual([]);
}
