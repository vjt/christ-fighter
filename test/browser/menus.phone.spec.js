import { test, expect } from '@playwright/test';
import { boot, climb, endMatch, press, sb, shot, toTop, touchDriver } from './helpers.js';
import { gallery, theLowScreen, twoRows } from './menus.shared.js';

const visibleButtons = (page) => page.evaluate(() => [...document.querySelectorAll('#ui :is(button, a)')]
  .map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent, main: !!b.dataset.main, w: r.width, h: r.height, fs: parseFloat(getComputedStyle(b).fontSize) }; })
  .filter((b) => b.w > 0));

async function noSmallButtons(page) {
  const bs = await visibleButtons(page);
  expect(bs.length).toBeGreaterThan(0);
  for (const b of bs) {
    expect(b.w, `${b.t} width`).toBeGreaterThanOrEqual(56);
    expect(b.h, `${b.t} height`).toBeGreaterThanOrEqual(b.main ? 56 : 44);
    expect(b.fs, `${b.t} font`).toBeGreaterThanOrEqual(18);
  }
}

for (const [w, h] of [[568, 320], [932, 430]]) test(`the menus, one by one, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  const { errors } = await boot(page, 'touch,seed=3');
  await gallery(page, 'TOCCA PER INIZIARE', String(w));
  expect(errors).toEqual([]);
});

test('a page higher than the screen begins with its first line, and a finger scrolls it to the last', async ({ page }) => {
  const finger = touchDriver(page);
  await theLowScreen(page, 'phone', async (from, to) => { await finger.down(1, 100, from); for (let i = 1; i <= 8; i++) { await finger.move(1, 100, from + ((to - from) * i) / 8); await page.waitForTimeout(16); } await finger.up(1); });
});

test('the credits are all on the screen, each on one line, with the way back', async ({ page }) => {
  await boot(page, 'touch,seed=3');
  for (const [width, height] of [[568, 320], [667, 331], [844, 343], [932, 430]]) {
    await page.setViewportSize({ width, height }); await page.getByRole('button', { name: 'RICONOSCIMENTI' }).tap(); await page.waitForTimeout(300);
    for (const el of await page.locator('#ui .panel *:visible').all()) { const r = await el.boundingBox(); expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, `${width}x${height}, ${await el.textContent()}: ${JSON.stringify(r)}`).toBe(true); }
    const tall = await page.locator('.credits li').evaluateAll((all) => all.map((li) => Math.round(li.getBoundingClientRect().height / parseFloat(getComputedStyle(li).fontSize))));
    expect(tall, `${width}x${height}`).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    await shot(page, `credits-${width}x${height}`); await page.getByRole('button', { name: 'INDIETRO' }).tap();
  }
});

test('the link of the credits: a finger that is not quite on the word opens it in a page of its own, and the game stays where it is', async ({ page, context }) => {
  await context.route('https://allmylinks.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>his</title>' })); // nobody is asked for anything from here
  await page.setViewportSize({ width: 568, height: 320 }); const { errors } = await boot(page, 'touch,seed=3'); await page.getByRole('button', { name: 'RICONOSCIMENTI' }).tap(); const a = page.locator('.credits a'), back = page.getByRole('button', { name: 'INDIETRO' });
  await noSmallButtons(page); const [box, under] = [await a.boundingBox(), await back.boundingBox()]; expect(box.y + box.height, 'they do not touch').toBeLessThanOrEqual(under.y);
  for (const y of [box.y + 2, box.y + box.height - 2]) expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).tagName, [box.x + box.width / 2, y]), 'over the lines beside it').toBe('A');
  const [other] = await Promise.all([page.waitForEvent('popup'), page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 3)]); await other.waitForLoadState(); expect(other.url()).toBe('https://allmylinks.com/ivo-grimaldi'); expect(await other.evaluate(() => [window.opener, document.referrer])).toEqual([null, '']);
  await other.close(); await expect(a).toBeVisible(); await back.tap(); await expect(page.locator('.credits')).toBeHidden(); expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'RICONOSCIMENTI' }).press('Enter'); await page.keyboard.press('ArrowUp'); await expect(back).toBeFocused(); await page.keyboard.press('Shift+Tab'); await expect(a).toBeFocused(); expect(await a.evaluate((x) => getComputedStyle(x).outlineStyle)).not.toBe('none'); await shot(page, 'credits-link-568');
  const [again] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('Enter')]); await again.close(); await expect(a).toBeVisible();
});

test('title, select, fight, result, rematch, pause', async ({ page }) => {
  const { errors } = await boot(page, 'touch,seed=3');
  await noSmallButtons(page);
  await page.getByRole('button', { name: 'RICONOSCIMENTI' }).click();
  await expect(page.getByText('camms per il nome')).toBeVisible();
  await noSmallButtons(page);
  await shot(page, 'credits');
  await page.getByRole('button', { name: 'INDIETRO' }).click();
  await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click();
  await page.waitForFunction(() => window.__sb.screen === 'select');
  await page.getByRole('button', { name: /GESÙ/ }).click();
  await page.getByRole('button', { name: 'INQUISITORE' }).click();
  await noSmallButtons(page);
  await shot(page, 'select');
  await page.getByRole('button', { name: 'SFIDA' }).click();
  await page.waitForFunction(() => window.__sb.screen === 'opponent');
  await noSmallButtons(page);
  await page.getByRole('button', { name: 'GESÙ' }).click();
  await page.getByRole('button', { name: 'INDIETRO' }).click();
  expect(await sb(page, () => window.__sb.game.config.chars)).toEqual(['gesu', 'gesu']);
  await page.getByRole('button', { name: 'SFIDA' }).click();
  await page.getByRole('button', { name: 'BABBO NATALE' }).click();
  await press(page, 'BOTTE!', 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight');
  expect(await sb(page, () => window.__sb.state.config.chars)).toEqual(['gesu', 'babbo']);
  expect(await sb(page, () => window.__sb.state.config.cpu[1])).toBe('inquisitore');

  // the pause bars are on the screen, and a tap on them opens the pause screen
  await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  const bars = await sb(page, () => {
    const cv = document.getElementById('game'), q = window.__sb.layout.pause, k = cv.width / cv.clientWidth;
    const { data, width, height } = cv.getContext('2d').getImageData(q.x * k, q.y * k, q.w * k, q.h * k);
    for (let y = 0; y < height; y++) { // the first row with two white pieces
      const at = [];
      for (let x = 0; x < width; x++) { const i = 4 * (y * width + x); if (Math.min(data[i], data[i + 1], data[i + 2]) > 240) at.push(x / k); }
      const pieces = at.filter((x, i) => i === 0 || x - at[i - 1] > 2);
      if (pieces.length === 2) return pieces.map((x) => ({ x: q.x + x + 1, y: q.y + y / k + 4 }));
    }
    return null;
  });
  expect(bars).not.toBeNull();
  await touchDriver(page).tap(bars[0].x, bars[0].y);
  await page.waitForFunction(() => window.__sb.paused);
  await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible();
  await noSmallButtons(page);
  await shot(page, 'pause');
  await page.getByRole('button', { name: 'RIPRENDI' }).click();
  await page.waitForFunction(() => !window.__sb.paused);

  // the end of the match, forced: the result screen, then a rematch
  await endMatch(page, 0);
  await page.waitForFunction(() => window.__sb.screen === 'result');
  await expect(page.getByText('HAI VINTO')).toBeVisible();
  await noSmallButtons(page);
  await shot(page, 'result');
  await press(page, 'RIVINCITA'); await expect(page.locator('.guide.touch')).toBeVisible(); await page.waitForTimeout(300); await shot(page, 'guide-rematch'); await press(page, 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight');
  expect(await sb(page, () => window.__sb.state.tick)).toBeLessThan(30);
  expect(await sb(page, () => window.__sb.state.config.cpu[1])).toBe('inquisitore');
  expect(errors).toEqual([]);
});

for (const [w, h] of [[568, 320], [844, 390]]) test(`back to the title from the choice of the saint, and out of a fight to CATECHISMO, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, 'touch,seed=3'), tap = (name) => page.getByRole('button', { name }).tap(), on = (screen) => page.waitForFunction((s) => window.__sb.screen === s, screen);
  await page.waitForFunction(() => window.__sb.artReady && window.__sb.clothes); await tap('TOCCA PER INIZIARE'); await on('select'); await tap('GESÙ'); await tap('INQUISITORE'); await tap(/^VESTITI/); await tap(/^VESTITI/);
  const chosen = () => sb(page, () => { const { chars, cpu, clothes } = window.__sb.game.config; return [chars[0], cpu[1], clothes[0]]; }), row = () => page.locator('.row button').evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [b.firstChild.textContent, r.left, (r.top + r.bottom) / 2]; }));
  const three = await row(); expect(three.map(([name]) => name)).toEqual(['INDIETRO', 'SCALA SANTA', 'SFIDA']); for (const [name, , middle] of three) expect(Math.abs(middle - three[0][2]), `${name}: one line`).toBeLessThan(1);
  expect(await chosen()).toEqual(['gesu', 'inquisitore', 2]); await noSmallButtons(page); await page.waitForTimeout(300); await shot(page, `back-select-${w}`);
  await tap('INDIETRO'); await on('title'); await page.waitForTimeout(300); await shot(page, `back-title-${w}`); await tap('TOCCA PER INIZIARE'); await on('select'); expect(await chosen()).toEqual(['gesu', 'inquisitore', 2]);
  for (const name of ['GESÙ', 'INQUISITORE']) await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await tap('SFIDA'); await tap('BOTTE!'); await on('guide'); await tap('BOTTE!'); await on('fight'); await page.waitForFunction(() => window.__sb.state.phase === 'fight'); await page.keyboard.press('KeyP'); await tap('ESCI'); await on('select');
  await tap('INDIETRO'); await on('title'); await tap('CATECHISMO'); await on('lessons'); expect(errors).toEqual([]);
});

// The row is filled up to eight with copies of the last one, however many can be met.
test('the choice of the saint: eight of them stand within the page, off the edge and out of the notch, and none is too small for a finger', async ({ page }) => {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); await page.setViewportSize({ width: 568, height: 320 });
  const { errors } = await boot(page, 'touch,seed=3'), cdp = await page.context().newCDPSession(page); await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click(); await page.locator('.tile').last().waitFor();
  await page.evaluate(() => { const row = document.querySelector('.tiles'); while (row.children.length < 8) row.append(row.lastElementChild.cloneNode(true)); for (const t of [row.firstElementChild, row.lastElementChild]) t.setAttribute('aria-pressed', 'true'); }); // who is chosen is larger
  for (const [width, height, notch] of [[568, 320, 0], [667, 331, 0], [844, 390, 47], [932, 430, 59], [1280, 720, 0], [1024, 768, 0]]) {
    await page.setViewportSize({ width, height }); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: notch, right: notch } }); const ends = () => page.evaluate(() => { const [a, ...b] = [...document.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect()); return [a.left, innerWidth - b.at(-1).right]; });
    await expect.poll(async () => Math.min(...await ends()), `${width}x${height}, notch ${notch}`).toBeGreaterThan(notch + 8); await noSmallButtons(page);
  }
  expect(errors).toEqual([]);
});

for (const n of [9, 15]) test(`the choice of the saint: ${n} of them stand in two rows, on every page and phone`, async ({ page }) => {
  const cdp = await page.context().newCDPSession(page), notched = (px) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: px, right: px } });
  await twoRows(page, n, 'touch,seed=3', [[568, 320], [667, 331], [844, 343, 47], [844, 390], [932, 430, 59]], { notched, looks: () => noSmallButtons(page), tag: 'phone' });
});

test('Scala Santa: from the first rung to the top, one lost on the way', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const { errors } = await boot(page, 'touch,seed=3');
  await page.waitForFunction(() => window.__sb.artReady);
  await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click();
  // the grid on the smallest screen, with the last saint chosen: everything is inside
  await page.locator('.tile').last().click();
  await noSmallButtons(page);
  for (const b of await page.locator('#ui button').all()) {
    const r = await b.boundingBox();
    expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= 568 && r.y + r.height <= 320, JSON.stringify(r)).toBe(true);
  }
  await shot(page, 'select-568');
  await page.getByRole('button', { name: 'GESÙ' }).click();
  await climb(page);
  await page.waitForFunction(() => window.__sb.screen === 'fight');
  const rungs = await sb(page, () => window.__sb.game.ladder.rungs);
  expect(rungs.length).toBeGreaterThanOrEqual(2);
  for (const [i, id] of rungs.entries()) {
    expect(await sb(page, () => window.__sb.state.config.chars)).toEqual(['gesu', id]);
    if (i === 1) {
      await endMatch(page, 1);
      await expect(page.getByText('HAI PERSO')).toBeVisible();
      await expect(page.getByText(`GRADINO 2 / ${rungs.length}`)).toBeVisible();
      await noSmallButtons(page);
      await shot(page, 'rung-lost');
      await press(page, 'RIPROVA', 'BOTTE!');
      await page.waitForFunction(() => window.__sb.screen === 'fight');
      expect(await sb(page, () => window.__sb.state.config.chars)).toEqual(['gesu', id]);
    }
    await endMatch(page, 0);
    if (i + 1 === rungs.length) break;
    await expect(page.getByText(`GRADINO ${i + 2} / ${rungs.length}`)).toBeVisible();
    await noSmallButtons(page);
    await shot(page, `rung-${i + 2}`);
    await press(page, 'AVANTI', 'BOTTE!');
    await page.waitForFunction(() => window.__sb.screen === 'fight');
  }
  await toTop(page); await expect(page.getByText('SEI IN CIMA ALLA SCALA SANTA')).toBeVisible();
  await noSmallButtons(page);
  await shot(page, 'summit');
  await page.getByRole('button', { name: 'CAMBIA SANTO' }).click();
  await page.waitForFunction(() => window.__sb.screen === 'select' && window.__sb.game.ladder === null);
  expect(errors).toEqual([]);
});
