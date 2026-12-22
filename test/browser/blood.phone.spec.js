import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';

// The blow that `key` gives lands, and `after` ticks later time stands still for the picture.
async function strike(page, key, after) {
  await sb(page, () => { window.hitAt = null; });
  await page.keyboard.press(key);
  await page.waitForFunction((n) => {
    const { state: s, log } = window.__sb;
    if (window.hitAt === null) { if (log.some((e) => e.type === 'hit')) window.hitAt = s.tick; return false; }
    if (s.tick < window.hitAt + n) return false;
    const at = s.tick; Object.defineProperty(s, 'tick', { get: () => at, set() {}, configurable: true, enumerable: true });
    s.hitstop = 1e6; return true;
  }, after);
}
const CASES = [['babbo', 'gesu', 'babbo', 10], ['gesu', 'babbo', 'gesu', 10], ['bue', 'giuseppe', 'bue', 10], ['floor', 'babbo', 'gesu', 50], ['ko', 'babbo', 'gesu', 14, 5]];

for (const [name, p1, p2, after, hp] of CASES) test(`blood, on the phone: ${name}`, async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const { errors } = await boot(page, `autostart,cpu=off,seed=1,touch,p1=${p1},p2=${p2}`);
  await page.waitForFunction(() => window.__sb.artReady);
  await sb(page, (hp) => { const [a, b] = window.__sb.state.fighters; a.x = 420; b.x = 510; if (hp) b.hp = hp; b.carisma.used = true; }, hp);
  await strike(page, 'KeyK', after);
  await page.waitForTimeout(150);
  await shot(page, `blood-${name}`);
  expect(errors).toEqual([]);
});
