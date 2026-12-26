import { expect, test } from '@playwright/test';
import { boot, crowd, press, sb, shot } from './helpers.js';
import { control, here, saints, wear, wears } from './wardrobe.shared.js';

control(1920, 1080, (b) => b.click());

const focused = (b) => expect(b).toBeFocused(), on = (page, screen) => page.waitForFunction((s) => window.__sb.screen === s, screen);
test('the control of the clothes by the keyboard: one Down from the saints, and Enter goes round; the focus stays there. Who only presses Enter goes to the fight as ever', async ({ page }) => {
  await crowd(page, 8); // more stand in two rows
  await boot(page, 'seed=1,cpu=off'); await here(page); for (const screen of ['select', 'opponent', 'guide', 'fight']) { await page.keyboard.press('Enter'); await on(page, screen); }
  await page.reload(); await saints(page); const key = (k) => page.keyboard.press(k), chosen = page.locator('.tile[aria-pressed="true"]');
  await focused(page.locator('[data-main]')); await key('ArrowDown'); await focused(chosen); await key('ArrowDown'); await focused(wear(page)); for (const set of [1, 2, 3, 0, 1]) { await key('Enter'); await wears(page, 'babbo', set); await focused(wear(page)); }
  await page.waitForTimeout(300); await shot(page, 'wardrobe-keys'); await key('ArrowDown'); await focused(page.getByRole('button', { name: 'MOSSE' })); await key('ArrowUp'); await key('ArrowUp'); await focused(chosen);
});
test('the control of the clothes by the pad, on the page of the rival', async ({ page }) => {
  await page.addInitScript(() => { window.__pads = [{ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; navigator.getGamepads = () => window.__pads; });
  const tap = (i) => sb(page, async (b) => { const [pad] = window.__pads; for (const pressed of [true, false]) { pad.buttons[b] = { pressed, value: +pressed }; for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame); } }, i), [A, DOWN] = [0, 13];
  await crowd(page, 8);
  await boot(page, 'seed=1,cpu=off,p2=babbo'); await saints(page); await press(page, 'SFIDA'); await on(page, 'opponent'); await wears(page, 'babbo', 1); await tap(DOWN); await focused(page.locator('.tile[aria-pressed="true"]')); await tap(DOWN); await focused(wear(page));
  for (const set of [2, 3, 1]) { await tap(A); await wears(page, 'babbo', set); await focused(wear(page)); } await page.waitForTimeout(300); await shot(page, 'wardrobe-pad');
});
