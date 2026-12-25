import { test, expect } from '@playwright/test';
import { boot, crowd, press, sb } from './helpers.js';
import { gallery, theSpaceBar, twoRows } from './menus.shared.js';

test('the space bar presses the button that has the focus, once, from the title to the fight', async ({ page }) => { await theSpaceBar(page); });

for (const [w, h, tag] of [[1280, 720, 'desktop'], [1920, 1080, '1920'], [844, 390, 'window']]) test(`the menus, one by one, ${w}x${h}`, async ({ page }) => {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); await page.setViewportSize({ width: w, height: h });
  const { errors } = await boot(page, 'seed=3');
  await gallery(page, 'PREMI UN TASTO', tag);
  expect(errors).toEqual([]);
});

test('Enter, Enter reaches the opponent, Enter again the commands, and once more the fight; Esc goes back, pauses and resumes', async ({ page }) => {
  const { errors } = await boot(page, '');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sb.screen === 'select');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sb.screen === 'opponent');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__sb.screen === 'select');
  for (const key of ['Escape', 'KeyP']) {
    await page.keyboard.press(key); await page.waitForFunction(() => window.__sb.screen === 'title');
    await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__sb.screen === 'select');
  }
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sb.screen === 'opponent');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sb.screen === 'guide');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sb.screen === 'fight');
  await page.waitForFunction(() => !window.__sb.paused);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__sb.paused);
  await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__sb.paused);
  await page.keyboard.press('KeyP');
  await page.waitForFunction(() => window.__sb.paused);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__sb.paused);
  expect(await sb(page, () => [window.__sb.game.mode, window.__sb.state.config.chars[0]])).toEqual(['duel', 'babbo']);
  expect(errors).toEqual([]);
});

test('keys pressed during the pause are not commands of the fight', async ({ page }) => {
  await boot(page, 'autostart,cpu=off,seed=1');
  await page.keyboard.press('KeyP');
  await page.waitForFunction(() => window.__sb.paused);
  await page.keyboard.press('KeyK');
  await page.keyboard.down('KeyD');
  const x = await sb(page, () => window.__sb.state.fighters[0].x);
  // from here on every action the fighter takes is written down
  await sb(page, () => {
    window.__seen = new Set();
    const f = () => { window.__seen.add(window.__sb.state.fighters[0].action); requestAnimationFrame(f); };
    f();
  });
  await page.keyboard.press('Escape');
  await page.waitForFunction((x0) => window.__sb.state.fighters[0].x > x0, x); // a direction still held works
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  expect(await sb(page, () => [...window.__seen])).not.toContain('attack');
});

test('fifteen saints stand in two rows on a screen too, and in every window', async ({ page }) => { await twoRows(page, 15, 'seed=3', [[1280, 720], [844, 461], [1280, 600], [1024, 768], [1920, 1080]], { tag: 'desktop' }); });

// By what is seen: the focus goes to the tile of the other row that is nearest, and to no other.
for (const n of [10, 15]) test(`${n} saints in two rows: up and down go to the nearest of the other row, and left and right through all of them, with the keys and with a pad`, async ({ page }) => {
  await page.addInitScript(() => { window.__pads = [{ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; navigator.getGamepads = () => window.__pads; }); await crowd(page, n); const { errors } = await boot(page, 'seed=3');
  const push = (i) => sb(page, async (b) => { const [pad] = window.__pads, frames = async (k) => { for (let j = 0; j < k; j++) await new Promise(requestAnimationFrame); }; for (const pressed of [true, false]) { pad.buttons[b] = { pressed, value: +pressed }; await frames(3); } }, i);
  const hands = { keys: (way) => page.keyboard.press(`Arrow${way}`), pad: (way) => push({ Up: 12, Down: 13, Left: 14, Right: 15 }[way]) }, tile = page.locator('.tile');
  const at = () => tile.evaluateAll((all) => { const i = all.indexOf(document.activeElement); return [i, i < 0 ? '' : all[i].getAttribute('aria-pressed')]; }), middles = await (async () => { await page.waitForFunction(() => window.__sb.artReady); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__sb.screen === 'select'); return tile.evaluateAll((all) => all.map((t) => { const r = t.getBoundingClientRect(); return [(r.left + r.right) / 2, r.top]; })); })();
  const upper = middles.findIndex(([, y]) => y > middles[1][1] + 20), far = (i, j) => Math.round(Math.abs(middles[i][0] - middles[j][0])), others = (i) => middles.map((_, j) => j).filter((j) => (j < upper) !== (i < upper)); expect(upper).toBe(Math.ceil(n / 2));
  for (const screen of ['select', 'opponent']) {
    if (screen === 'opponent') { await press(page, 'SFIDA'); await page.waitForFunction(() => window.__sb.screen === 'opponent'); }
    for (const [how, go] of Object.entries(hands)) {
      await tile.first().focus(); for (let i = 1; i < n; i++) { await go('Right'); expect(await at(), `${screen}, ${how}: right`).toEqual([i, 'true']); } for (let i = n - 2; i >= 0; i--) { await go('Left'); expect(await at(), `${screen}, ${how}: left`).toEqual([i, 'true']); }
      for (let i = 0; i < n; i++) { await tile.nth(i).focus(); await go(i < upper ? 'Down' : 'Up'); const [to, chosen] = await at(); expect(chosen).toBe('true'); expect(others(i)).toContain(to); expect(far(i, to), `${screen}, ${how}: from ${i} to ${to}`).toBeLessThanOrEqual(Math.min(...others(i).map((j) => far(i, j))) + 6); } // who is chosen is larger than the others, and grows where he stands
      await tile.nth(upper).focus(); await go('Down'); expect((await at())[0], 'and out of them').toBe(-1); await tile.nth(1).focus(); await go('Up'); expect((await at())[0]).toBe(-1);
    }
  }
  expect(errors).toEqual([]);
});
