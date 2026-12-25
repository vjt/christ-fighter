import { test, expect } from '@playwright/test';
import { ownLetters, sb, shot } from './helpers.js';

// The notice before everything, on a device that has not answered it yet. `touch`: how a button is pressed there.
const WORDS = ['QUESTO GIOCO È BLASFEMO', 'I santi se le danno, e si bestemmia forte. Se ti offende, gira al largo.'];
const fresh = { cookies: [], origins: [] };
const YES = 'ACCETTO', NO = 'NO GRAZIE', by = (page, name) => page.getByRole('button', { name, exact: true });
const kept = (page) => sb(page, () => localStorage.getItem('sb-notice'));

export function noticeTests({ name, sizes, touch }) {
  const press = (page, which) => by(page, which)[touch ? 'tap' : 'click']();
  test.describe('the notice', () => {
    test.use({ storageState: fresh });

    test('before any of the game, on every screen: all of it is seen, nothing else is, and its two buttons are large enough', async ({ page }) => {
      let held, come; await ownLetters(page); await page.route('**/src/main.js', async (r) => { await held; await r.fulfill({ contentType: 'text/javascript', body: '' }); }); // on its way until all is measured; and then there is nothing in it
      for (const [w, h] of sizes) {
        const size = `${w}x${h}`; held = new Promise((r) => { come = r; }); await page.setViewportSize({ width: w, height: h }); await page.goto('./', { waitUntil: 'commit' });
        await expect(page.getByRole('alertdialog', { name: WORDS[0] })).toBeVisible(); await expect(page.locator('#notice h1')).toHaveText(WORDS[0]); await expect(page.locator('#notice p')).toHaveText(WORDS[1]);
        await page.evaluate(() => Promise.all(['600', '900'].map((w) => document.fonts.load(`${w} 16px Game`)))); // not `ready`: in WebKit that waits for the whole page, and main.js is on its way
        await page.waitForTimeout(200);
        const seen = await page.evaluate(() => {
          const words = [...document.querySelectorAll('#notice h1, #notice span, #notice button')].map((e) => {
            const r = document.createRange(); r.selectNodeContents(e); const all = [...r.getClientRects()], b = e.getBoundingClientRect(), own = e.tagName === 'BUTTON' ? [b] : all;
            return { what: e.textContent, lines: new Set(all.map((x) => Math.round(x.top))).size, left: Math.min(...own.map((x) => x.left)), right: Math.max(...own.map((x) => x.right)), top: b.top, bottom: b.bottom, high: b.height };
          });
          const under = [0.02, 0.5, 0.98].flatMap((x) => [0.02, 0.5, 0.98].map((y) => document.elementFromPoint(x * innerWidth, y * innerHeight))).filter((e) => !e?.closest('#notice')).length;
          return { words, under, hidden: ['#rotate', '#ui', '#game'].map((s) => getComputedStyle(document.querySelector(s)).visibility), scrolls: document.querySelector('#notice').scrollHeight > innerHeight };
        });
        await expect.poll(() => sb(page, () => performance.getEntriesByName('first-contentful-paint').length), `${size}: it is painted while the game is on its way`).toBe(1);
        console.log('NOTICE', name, size, JSON.stringify(seen)); come(); await shot(page, `notice-${size}`); // a picture waits for `ready`
        for (const b of seen.words) { expect(b.left, `${size} ${b.what}`).toBeGreaterThanOrEqual(8); expect(b.right, `${size} ${b.what}`).toBeLessThanOrEqual(w - 8); expect(b.top, `${size} ${b.what}`).toBeGreaterThanOrEqual(8); expect(b.bottom, `${size} ${b.what}`).toBeLessThanOrEqual(h - 8); }
        if (!process.env.WIDE) expect(seen.words[0].lines, `${size}: the title is on two lines`).toBe(2); // in the letters of the device, which may be wide ones, it breaks where it must: all of it is on the screen
        for (const b of seen.words.slice(-2)) expect(b.high, b.what).toBeGreaterThanOrEqual(44);
        expect([seen.under, seen.scrolls, ...seen.hidden], size).toEqual([0, false, 'hidden', 'hidden', 'hidden']);
      }
    });

    test('ACCETTO before the game is here: what is under it is seen, and it is not asked again on this device', async ({ page }) => {
      let come; const held = new Promise((r) => { come = r; }); await page.route('**/src/main.js', async (r) => { await held; await r.continue(); });
      await page.setViewportSize({ width: 390, height: 844 }); await page.goto('./', { waitUntil: 'commit' }); await press(page, YES); await expect(page.locator('#notice')).toBeHidden(); expect(await kept(page)).toBe('yes');
      if (touch) await expect(page.locator('#rotate')).toBeVisible();
      come(); await page.waitForFunction(() => window.__sb); await expect(page.locator('#notice')).toHaveCount(0);
      await page.reload(); await page.waitForFunction(() => window.__sb); await expect(page.locator('#notice')).toHaveCount(0); expect(await sb(page, () => window.__sb.screen)).toBe('title');
    });

    test('NO GRAZIE goes elsewhere and keeps nothing: who comes back is asked again', async ({ page }) => {
      await page.route('https://www.disney.it/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>elsewhere</title>' }));
      await page.goto('./'); await page.waitForFunction(() => window.__sb); await press(page, NO); await page.waitForURL('https://www.disney.it/');
      await page.goto('./'); expect(await kept(page)).toBe(null); await expect(by(page, YES)).toBeVisible();
    });

    test('the title comes under it meanwhile, and no touch gets there; ACCETTO opens it, with its music', async ({ page }) => {
      const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.goto('./#seed=1'); await page.waitForFunction(() => window.__sb?.artReady);
      const now = () => sb(page, () => ({ screen: window.__sb.screen, sound: window.__sb.sound.state, title: !!document.querySelector('#ui [data-main]') })), { width, height } = page.viewportSize();
      for (const [x, y] of [[0.5, 0.05], [0.05, 0.5], [0.95, 0.95]]) await (touch ? page.touchscreen.tap(x * width, y * height) : page.mouse.click(x * width, y * height));
      await page.waitForTimeout(300); const before = await now(); console.log('NOTICE', name, 'under it', JSON.stringify(before)); expect(before.screen).toBe('title'); expect(before.title).toBe(true); expect(before.sound).not.toBe('running');
      await press(page, YES); await expect(page.locator('#notice')).toHaveCount(0); await expect.poll(async () => (await now()).sound).toBe('running'); expect((await now()).screen).toBe('title'); await shot(page, `${name}-notice-after`);
      await press(page, touch ? 'TOCCA PER INIZIARE' : 'PREMI UN TASTO'); await expect.poll(async () => (await now()).screen).not.toBe('title'); expect(errors).toEqual([]);
    });
  });
}
