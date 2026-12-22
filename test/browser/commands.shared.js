import { expect } from '@playwright/test';
import { shot } from './helpers.js';

// COMANDI is open: all of it is on the screen, its words are not small, and no line is broken in two.
export async function readable(page, name) {
  const { width: w, height: h } = page.viewportSize();
  await expect(page.locator('dl.keys')).toBeVisible();
  for (const el of await page.locator('#ui .panel > *, dl.keys > *').all()) {
    const r = await el.boundingBox(), what = await el.textContent();
    expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, `${what}: ${JSON.stringify(r)}`).toBe(true);
  }
  const lines = await page.locator('dl.keys > *').evaluateAll((all) => all.map((e) => { const cs = getComputedStyle(e); return { t: e.textContent, px: parseFloat(cs.fontSize), rows: Math.round(e.getBoundingClientRect().height / parseFloat(cs.lineHeight)) }; }));
  for (const l of lines) { expect(l.px, l.t).toBeGreaterThanOrEqual(18); expect(l.rows, l.t).toBe(1); }
  await shot(page, name);
}
