import { expect } from '@playwright/test';
import { shot } from './helpers.js';

// A server that answers `box.status` and keeps what comes: nothing of these tests goes to the real one.
export async function fakeServer(page) {
  const box = { status: 204, got: [] };
  await page.route('**/feedback', async (route) => { box.got.push(route.request().postDataJSON()); await route.fulfill({ status: box.status }); });
  return box;
}
// The page to write is open: all of it is on the screen, and its words are not small.
export async function wholeLetter(page, name) {
  const { width: w, height: h } = page.viewportSize(); await page.waitForTimeout(300);
  for (const el of await page.locator('#ui .panel *:visible').all()) {
    const r = await el.boundingBox(); if (!r || !r.height) continue;
    expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h, `${await el.textContent()}: ${JSON.stringify(r)}`).toBe(true);
    expect(parseFloat(await el.evaluate((x) => getComputedStyle(x).fontSize))).toBeGreaterThanOrEqual(16);
  }
  await shot(page, name);
}
