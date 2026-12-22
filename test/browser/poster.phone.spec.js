import { test, expect } from '@playwright/test';
import { ownLetters, shot } from './helpers.js';

// What a phone held upright shows first. The game is kept away for the whole of this: the poster is all in the page and in its style.
const PICTURE = [864, 1936], FACES = 0.34, BELTS = 0.57, AT = 0.25; // in parts of its height: from where there are the two faces, from where the two belts; and what `background-position` of the style is
const SCREENS = [['390x844', 390, 844, 0, 0], ['390x844-notch', 390, 844, 47, 34], ['360x640', 360, 640, 0, 0], ['360x640-notch', 360, 640, 32, 24], ['430x932', 430, 932, 0, 0], ['430x932-notch', 430, 932, 59, 34], ['320x568', 320, 568, 0, 0], ['768x1024', 768, 1024, 24, 20]];
test('the poster, before any of the game: its words in the screen, none on the two faces, and the picture is here', async ({ page }) => {
  await ownLetters(page); await page.route('**/src/main.js', () => { /* it never comes */ });
  const cdp = await page.context().newCDPSession(page);
  for (const [name, w, h, top, bottom] of SCREENS) {
    await page.setViewportSize({ width: w, height: h }); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } });
    await page.goto('./', { waitUntil: 'commit' }); await expect(page.locator('#rotate')).toBeVisible(); await expect(page.locator('#rotate p')).toHaveText('GIRA IL TELEFONO PORCO DIO!');
    await page.waitForFunction(() => performance.getEntriesByType('resource').some((r) => /assets\/poster\./.test(r.name) && r.responseEnd > 0)); await page.waitForTimeout(200);
    const seen = await page.evaluate(() => {
// across, the words themselves; up and down, their lines: the box of a letter is higher than its line, for signs that nobody writes here
      const box = (s) => { const e = document.querySelector(`#rotate ${s}`), r = document.createRange(), { top, bottom } = e.getBoundingClientRect(); r.selectNodeContents(e); const all = [...r.getClientRects()]; return { left: Math.min(...all.map((x) => x.left)), right: Math.max(...all.map((x) => x.right)), top, bottom }; };
      return { title: box('h1'), words: box('p'), small: box('small'), asked: performance.getEntriesByType('resource').filter((r) => /poster/.test(r.name)).length };
    });
    const k = Math.max(w / PICTURE[0], h / PICTURE[1]), tall = PICTURE[1] * k, [from, to] = [FACES, BELTS].map((f) => (h - tall) * AT + f * tall); console.log('POSTER', name, JSON.stringify({ ...seen, free: [from, to].map(Math.round) })); await shot(page, `poster-${name}`);
    for (const b of [seen.title, seen.words, seen.small]) { expect(b.left, name).toBeGreaterThanOrEqual(8); expect(b.right, name).toBeLessThanOrEqual(w - 8); expect(b.top, name).toBeGreaterThanOrEqual(top); expect(b.bottom, name).toBeLessThanOrEqual(h - bottom); }
    expect(seen.title.bottom, `${name}: the title is over them`).toBeLessThanOrEqual(from); expect(seen.words.top, `${name}: the words are under them`).toBeGreaterThanOrEqual(to); expect(seen.asked, 'once').toBe(1);
  }
});
test('a phone held flat does not ask for the poster', async ({ page }) => {
  const asked = []; page.on('request', (r) => { if (/poster/.test(r.url())) asked.push(r.url()); }); await page.goto('./'); await page.waitForTimeout(300);
  await expect(page.locator('#rotate')).toBeHidden(); expect(asked).toEqual([]);
});
