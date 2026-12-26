import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { linesOf } from '../../src/app/lines.js';
import { ENDINGS } from '../../src/data/finals.js';
import { boot, climb, endMatch, mapHere, press, sb, shot } from './helpers.js';

// The film at the top of the Scala Santa, or its stand-in (tools/serve.mjs), on a real browser, the same for each of them.
const TOP = 'SEI IN CIMA ALLA SCALA SANTA', LONGEST = linesOf(fs.readFileSync(new URL('film.vtt', import.meta.url), 'utf8'))[1].text, SENTENCE = ENDINGS.gesu.says;
const now = (page) => page.evaluate(() => { const v = document.querySelector('.film video'); return { screen: window.__sb.screen, from: v?.src.slice(0, 4), at: v?.currentTime, muted: v?.muted, paused: v?.paused, music: window.__sb.sound.music, buttons: document.querySelectorAll('#ui button').length }; });

export function endingTests(name, sizes) {
  test('the ladder up to its film: asked for once, from the last rung but one on, and heard without a touch; the touch that skips it presses nothing; the top has his sentence and the button that shows it again', async ({ page }) => {
    test.setTimeout(150_000); const asked = []; let come = 0; page.on('requestfinished', (r) => { if (r.url().endsWith('/gesu.mp4')) come += 1; }); page.on('request', (r) => { if (r.url().includes('/assets/endings/') && !r.url().endsWith('.vtt')) asked.push(`${r.resourceType()} ${r.url().replace(/^.*\//, '')}`); });
    await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen window cannot change its size
    await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, 'touch,cpu=off,seed=1,p1=gesu');
    await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).tap(); await climb(page); const rungs = await sb(page, () => window.__sb.game.ladder.rungs.length);
    for (let i = 0; i < rungs; i++) {
      await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 30); if (i === rungs - 2) await expect.poll(() => asked).toEqual(['fetch gesu.mp4']); else expect(asked.length, `rung ${i + 1}`).toBe(i < rungs - 2 ? 0 : 1);
      await endMatch(page, 0); if (i === rungs - 3) await expect.poll(() => come, 'while he looks at the map').toBe(1); // a match that needs the line would have it given up, and asked for again from where it was
      if (i < rungs - 1) { await page.getByRole('button', { name: 'AVANTI' }).tap(); await page.getByRole('button', { name: 'BOTTE!' }).tap(); }
    }
    await expect.poll(async () => (await now(page)).at, { timeout: 20_000 }).toBeGreaterThan(0.5); const seen = await now(page); console.log('ENDING', name, JSON.stringify(seen), JSON.stringify(asked)); expect([seen.screen, seen.muted, seen.paused, seen.buttons]).toEqual(['ending', false, false, 0]);
    for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.evaluate(() => { document.querySelector('.film video').currentTime = 3.5; }); await page.waitForTimeout(600); expect((await now(page)).screen).toBe('ending');
      const said = await page.evaluate(() => { const p = document.querySelector('.film p'), range = document.createRange(); range.selectNodeContents(p); const { top, bottom, left, right } = range.getBoundingClientRect(); return { text: p.textContent, px: parseFloat(getComputedStyle(p).fontSize), top, bottom, left, right }; }); expect(said.text).toBe(LONGEST); expect(said.px).toBeGreaterThanOrEqual(18); expect(said.top >= 0.8 * height && said.bottom <= height && said.left >= 0 && said.right <= width, `${width}: ${JSON.stringify(said)}`).toBe(true);
      await shot(page, `${name}-film-${width}`); }
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300); await page.touchscreen.tap(422, 340); // where the top has its buttons
    await page.waitForFunction(() => window.__sb.screen === 'summit'); await page.waitForTimeout(500); expect((await now(page)).screen).toBe('summit');
    await expect(page.getByText(TOP)).toBeVisible(); await expect(page.getByText(SENTENCE)).toBeVisible(); const again = page.getByRole('button', { name: 'IL FINALE' }); await expect(again).toBeVisible();
    for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.waitForTimeout(300); await shot(page, `${name}-top-${width}`);
      const { left, right } = await page.getByText(SENTENCE).evaluate((p) => { const range = document.createRange(); range.selectNodeContents(p); return range.getBoundingClientRect().toJSON(); }); expect(left, `${width}`).toBeGreaterThanOrEqual(15); expect(right, `${width}`).toBeLessThanOrEqual(width - 15); }
    await page.setViewportSize({ width: 844, height: 390 }); await again.tap(); await expect.poll(async () => (await now(page)).at).toBeGreaterThan(0.3); await page.touchscreen.tap(422, 200); await page.waitForFunction(() => window.__sb.screen === 'summit');
    await press(page, 'CAMBIA SANTO'); await page.waitForFunction(() => window.__sb.screen === 'select' && window.__sb.game.ladder === null); expect(asked.filter((a) => a.startsWith('fetch'))).toEqual(['fetch gesu.mp4']); expect(await page.evaluate(() => localStorage.getItem('sb-won'))).toBe('gesu');
    expect(errors.filter((e) => !e.startsWith('Failed to load resource'))).toEqual([]);
  });
  test('the film that he asks for does not come: the top says so, and nothing covers anything', async ({ page }) => {
    const [[width, height]] = sizes; await page.route('**/assets/endings/*.mp4', (r) => r.fulfill({ status: 404 })); await page.setViewportSize({ width, height }); await boot(page, 'touch,cpu=off,seed=1,p1=gesu'); await press(page, 'TOCCA PER INIZIARE'); await climb(page); const rungs = await sb(page, () => window.__sb.game.ladder.rungs.length);
    for (let i = 0; i < rungs; i++) { await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 0); await endMatch(page, 0); if (i < rungs - 1) await press(page, 'AVANTI', 'BOTTE!'); }
    await page.waitForFunction(() => window.__sb.screen === 'summit'); await expect(page.locator('.note')).toHaveCount(0); await press(page, 'IL FINALE'); const note = page.locator('.note'); await expect(note).toHaveText('NON ARRIVA. TOCCA PER RIPROVARE.'); await page.waitForTimeout(300); await shot(page, `${name}-lost-${width}`);
    const said = await note.evaluate((e) => { const range = document.createRange(); range.selectNodeContents(e); return range.getBoundingClientRect().bottom; }); expect((await page.locator('#ui h1').boundingBox()).y).toBeGreaterThanOrEqual(said - 1); const last = await page.getByRole('button', { name: 'CAMBIA SANTO' }).boundingBox(); expect(last.y + last.height).toBeLessThanOrEqual(height);
  });
  test('what is said of him does not come at all: the top says what it says of everybody, and the game goes on', async ({ page }) => {
    await page.route('**/src/data/finals.js', (r) => r.abort()); await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, 'touch,cpu=off,seed=1,p1=gesu'); await press(page, 'TOCCA PER INIZIARE'); await climb(page); const rungs = await sb(page, () => window.__sb.game.ladder.rungs.length);
    for (let i = 0; i < rungs; i++) { await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 0); await endMatch(page, 0); if (i < rungs - 1) await press(page, 'AVANTI', 'BOTTE!'); }
    await page.waitForFunction(() => window.__sb.screen === 'summit'); await expect(page.getByText('Il presepe è tuo. Per ora.')).toBeVisible(); await page.waitForTimeout(300); await shot(page, `${name}-unsaid`);
    await press(page, 'CAMBIA SANTO'); await page.waitForFunction(() => window.__sb.screen === 'select'); expect(errors.filter((e) => !e.startsWith('Failed to load resource'))).toEqual([]);
  });
  // Its code and what it needs are on their way at once, and it is run when that is here: else WebKit does not run it again in that visit, and the ladder has no end.
  test('a file that the film of the end needs does not come, once: the next press asks for it again, and for nothing else, and then its code runs', async ({ page }) => {
    let n = 0, ends = 0; page.on('request', (r) => { if (r.url().endsWith('/src/app/ending.js')) ends += 1; }); await page.route('**/src/data/finals.js', (r) => { n += 1; return n === 1 ? r.abort() : r.continue(); });
    await boot(page, 'touch,cpu=off,seed=1,p1=gesu'); await press(page, 'TOCCA PER INIZIARE'); await mapHere(page); const lost = page.waitForEvent('requestfailed', (r) => r.url().endsWith('/finals.js')); await press(page, 'SCALA SANTA'); await lost; await page.waitForTimeout(200); expect([n, ends]).toEqual([1, 1]);
    await press(page, 'AVANTI', 'BOTTE!'); await expect.poll(() => n).toBe(2); expect(await page.evaluate(() => import(new URL('src/app/ending.js', location.href)).then((m) => typeof m.createEnding, () => 'lost'))).toBe('function'); expect([n, ends]).toEqual([2, 1]);
  });
}
