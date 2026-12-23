import { expect } from '@playwright/test';
import { boot, endMatch, sb, shot } from './helpers.js';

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
// Title, choice, opponent, fight, pause, result: each looked at, and a picture of each. `start`: what the button of the title says.
export async function gallery(page, start, tag) {
  const { width, height } = page.viewportSize(), at = async (name) => {
    await page.waitForTimeout(300); await oneMain(page, name);
    for (const el of await page.locator('#ui .panel > *, #ui button').all()) { const r = await el.boundingBox(); if (r) expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, `${name}: ${await el.textContent()} ${JSON.stringify(r)}`).toBe(true); }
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
