import { test, expect } from '@playwright/test';
import { boot, climb, endMatch, press, sb, shot, withEnding, SENTENCE } from './helpers.js';

// The film at the top of the Scala Santa, or its stand-in (tools/serve.mjs), on a real browser. One without the codec is told that it has it (helpers.js): there the film breaks, and he is at the top.
const TOP = 'SEI IN CIMA ALLA SCALA SANTA', SIZES = [[568, 320], [844, 390], [1920, 1080]];
const now = (page) => page.evaluate(() => { const v = document.querySelector('.film video'); return { screen: window.__sb.screen, from: v?.src.slice(0, 4), at: v?.currentTime, muted: v?.muted, paused: v?.paused, music: window.__sb.sound.music, buttons: document.querySelectorAll('#ui button').length }; });

export function endingTests(name) {
  test('the ladder up to its film: asked for once, from the last rung but one on, and heard without a touch; the touch that skips it presses nothing; the top has his sentence and the button that shows it again', async ({ page }) => {
    test.setTimeout(150_000); const plays = await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001E, mp4a.40.2"') !== '');
    const asked = []; page.on('request', (r) => { if (r.url().includes('/assets/endings/')) asked.push(`${r.resourceType()} ${r.url().replace(/^.*\//, '')}`); });
    await withEnding(page); await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, 'touch,cpu=off,seed=1,p1=gesu');
    await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).tap(); await climb(page); const rungs = await sb(page, () => window.__sb.game.ladder.rungs.length);
    for (let i = 0; i < rungs; i++) {
      await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 30); if (i === rungs - 2) await expect.poll(() => asked).toEqual(['fetch gesu.mp4']); else expect(asked.length, `rung ${i + 1}`).toBe(i < rungs - 2 ? 0 : 1);
      await endMatch(page, 0); if (i < rungs - 1) { await page.getByRole('button', { name: 'AVANTI' }).tap(); await page.getByRole('button', { name: 'BOTTE!' }).tap(); }
    }
    if (plays) {
      await expect.poll(async () => (await now(page)).at, { timeout: 20_000 }).toBeGreaterThan(0.5); const seen = await now(page); console.log('ENDING', name, JSON.stringify(seen), JSON.stringify(asked)); expect([seen.screen, seen.muted, seen.paused, seen.buttons]).toEqual(['ending', false, false, 0]);
      for (const [width, height] of SIZES) { await page.setViewportSize({ width, height }); await page.waitForTimeout(400); expect((await now(page)).screen).toBe('ending'); await shot(page, `${name}-film-${width}`); }
      await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300); await page.touchscreen.tap(422, 340); // where the top has its buttons
    }
    await page.waitForFunction(() => window.__sb.screen === 'summit'); await page.waitForTimeout(500); expect((await now(page)).screen).toBe('summit');
    await expect(page.getByText(TOP)).toBeVisible(); await expect(page.getByText(SENTENCE)).toBeVisible(); const again = page.getByRole('button', { name: 'IL FINALE' }); await expect(again).toBeVisible();
    for (const [width, height] of SIZES) { await page.setViewportSize({ width, height }); await page.waitForTimeout(300); await shot(page, `${name}-top-${width}`); }
    await page.setViewportSize({ width: 844, height: 390 }); await again.tap(); if (plays) { await expect.poll(async () => (await now(page)).at).toBeGreaterThan(0.3); await page.touchscreen.tap(422, 200); } await page.waitForFunction(() => window.__sb.screen === 'summit');
    await press(page, 'CAMBIA SANTO'); await page.waitForFunction(() => window.__sb.screen === 'select' && window.__sb.game.ladder === null); expect(asked.filter((a) => a.startsWith('fetch'))).toEqual(['fetch gesu.mp4']);
    expect(errors.filter((e) => !e.startsWith('Failed to load resource'))).toEqual([]);
  });
}
