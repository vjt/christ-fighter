import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';

// The film before the game, or its stand-in (tools/serve.mjs), on a real browser, the same for each of them. One without the codec goes to the menu at once.
const plays = (page) => page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001E, mp4a.40.2"'));
const screen = (page) => sb(page, () => window.__sb.screen);

export function filmTests(name) {
  test('the film: from the first touch, and the touch that skips it presses nothing', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    const { errors } = await boot(page, 'touch,seed=1', { film: true });
    const can = await plays(page); console.log('FILM', name, 'canPlayType', JSON.stringify(can));
    await page.waitForFunction(() => window.__sb.artReady);
    await shot(page, `${name}-title-568`);
    if (!can) {
      await expect(page.getByRole('button', { name: 'VIDEO' })).toHaveCount(0);
      await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click();
      expect(await screen(page)).toBe('select');
      return;
    }
    await page.waitForFunction(() => window.__sb.filmReady);
    await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).tap();
    const video = () => page.evaluate(() => {
      const v = document.querySelector('.film video');
      return v ? { from: v.src.slice(0, 4), at: v.currentTime, ready: v.readyState, net: v.networkState, paused: v.paused, error: v.error && `${v.error.code} ${v.error.message}` } : { screen: window.__sb.screen };
    });
    const at = async (s) => {
      let v;
      for (let i = 0; i < 60; i++) { v = await video(); if (v.screen || v.at > s) break; await page.waitForTimeout(250); if (i % 8 === 0) console.log('FILM', name, JSON.stringify(v)); }
      expect(v.at, JSON.stringify(v)).toBeGreaterThan(s);
    };
    await at(7.2);
    const size = await page.evaluate(() => { const e = document.querySelector('.film video'), r = e.getBoundingClientRect(); return { w: r.width, h: r.height, vw: e.videoWidth, vh: e.videoHeight, muted: e.muted }; });
    expect(size).toEqual({ w: 568, h: 320, vw: 864, vh: 480, muted: false });
    await shot(page, `${name}-568`);
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); // where the game had it
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.setViewportSize({ width: 932, height: 430 });
    await at(7.7); await shot(page, `${name}-932`);
    // a tap where the menu has a button: it only skips
    await page.touchscreen.tap(466, 290);
    await page.waitForFunction(() => window.__sb.screen === 'select');
    await page.waitForTimeout(500);
    expect(await screen(page)).toBe('select');
    expect(await sb(page, () => [window.__sb.game.config.chars[0], window.__sb.game.config.cpu[1]])).toEqual(['babbo', 'parroco']);
    await shot(page, `${name}-after`);

    await page.reload(); await page.waitForFunction(() => window.__sb?.artReady);
    await page.getByRole('button', { name: 'VIDEO' }).tap(); // from the server this time, in parts
    await at(0.3);
    await page.waitForFunction(() => window.__sb.screen === 'title', null, { timeout: 20_000 }); // up to its end
    await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).tap();
    expect(await screen(page)).toBe('select');
    expect(errors).toEqual([]);
  });
  // Nothing may be asked of the page before it is turned: what a test asks counts as a touch.
  for (const touched of [false, true]) test(`a phone that opens upright is turned, ${touched ? 'after a touch on the poster: the film has its sound' : 'and nobody has touched it: the film without it, the first touch gives it, the second skips'}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen window cannot be turned by a test
    let came = null; page.on('requestfinished', (r) => { if (r.url().endsWith('/assets/intro.mp4')) came = true; }); await page.goto('./#seed=1'); for (let i = 0; i < 40 && !came; i++) await page.waitForTimeout(250);
    console.log('TURN', name, 'the film came:', came); await page.waitForTimeout(500); if (touched) { await page.touchscreen.tap(195, 420); await page.waitForTimeout(500); }
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(1200);
    const now = () => page.evaluate(() => { const v = document.querySelector('.film video'); return { screen: window.__sb.screen, muted: v?.muted, paused: v?.paused, at: v?.currentTime, says: document.querySelector('.film span')?.textContent, full: !!document.fullscreenElement }; });
    const first = await now(); console.log('TURN', name, touched ? 'touched' : 'not touched', JSON.stringify(first)); if (!(await plays(page))) { expect(first.screen).toBe('title'); return; }
    expect(first.screen).toBe('film'); await expect.poll(async () => (await now()).at).toBeGreaterThan(0.3); await shot(page, `${name}-turned-${touched ? 'touched' : 'dumb'}`);
    if (touched) expect(first.muted).toBe(false);
    if (first.muted) { expect(first.says).toBe('TOCCA PER L’AUDIO'); await page.touchscreen.tap(422, 195); const then = await now(); console.log('TURN', name, 'then', JSON.stringify(then)); expect([then.screen, then.muted, then.paused, then.says]).toEqual(['film', false, false, 'TOCCA PER SALTARE']); }
    await page.touchscreen.tap(422, 195); await expect.poll(async () => (await now()).screen).toBe('title'); expect(errors).toEqual([]);
  });
  test('a phone that is turned before all of the film is here, on a line that is fast enough: it is played while it comes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    let asked = 0; await page.route('**/assets/intro.mp4', (r) => (r.request().resourceType() === 'fetch' ? void (asked += 1) : r.continue())); // the download of the page never ends
    await page.goto('./#seed=1'); for (let i = 0; i < 60 && !asked; i++) await page.waitForTimeout(250); if (!asked) { expect(await plays(page)).toBe(''); return; }
    await page.waitForTimeout(500); await page.setViewportSize({ width: 844, height: 390 });
    const now = () => page.evaluate(() => { const v = document.querySelector('.film video'); return { screen: window.__sb.screen, from: v?.src.slice(0, 4), at: v?.currentTime, files: performance.getEntriesByType('resource').filter((e) => e.transferSize > 0).length }; });
    await expect.poll(async () => (await now()).at).toBeGreaterThan(0.3); const seen = await now(); console.log('TURN', name, 'early', JSON.stringify(seen)); expect([seen.screen, seen.from]).toEqual(['film', 'http']); expect(errors).toEqual([]);
  });
}
