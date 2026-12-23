import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';
import { readable } from './commands.shared.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';

test('the commands by keyboard before a fight; then COMANDI, closed by INVIO and ESC, from the pause too', async ({ page }) => {
  const { errors } = await boot(page, 'seed=3,cpu=off'), open = page.locator('.guide.keys');
  await expect(page.getByText('Come si gioca: vedi COMANDI')).toBeVisible(); await shot(page, 'commands-title');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); // the choice, the opponent, and the commands
  await expect(open).toBeVisible(); await readable(page, 'guide-keys'); await page.keyboard.press('KeyJ'); await expect(open).toHaveCount(0);
  await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  await page.keyboard.press('Escape'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await readable(page, 'commands-from-pause'); await page.keyboard.press('Enter'); await expect(open).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeFocused(); expect(errors).toEqual([]);
});

// On its own: the first INVIO of the title goes to the full screen, and a full screen window cannot be made smaller.
for (const [w, h] of [[1440, 900], [1280, 720], [1024, 600], [844, 390], [568, 320]]) for (const way of ['keys', 'pad']) test(`COMANDI for ${way} on ${w}x${h}`, async ({ page }) => {
  await page.addInitScript(() => { window.__pad = { id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; });
  await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, 'seed=3,cpu=off');
  await page.getByRole('button', { name: 'COMANDI' }).click();
  if (way === 'pad') await sb(page, () => { window.__pad.buttons[13] = { pressed: true, value: 1 }; });
  await expect(page.locator(`.guide.${way}`)).toBeVisible(); await readable(page, `guide-${way}-${w}`);
  await page.getByRole('button', { name: 'REGOLE' }).click(); await expect(page.locator('.rules')).toBeVisible(); await readable(page, `rules-${way}-${w}`, { broken: 5 }); await page.getByRole('button', { name: 'INDIETRO' }).click(); await expect(page.locator(`.guide.${way}`)).toBeVisible(); await page.getByRole('button', { name: 'INDIETRO' }).click();
  for (let i = 0; i < 3; i++) await page.locator('[data-main]').click(); // before a fight its button is the large one
  await expect(page.locator(`.guide.${way}`)).toBeVisible(); await readable(page, `guide-${way}-${w}-fight`); expect(errors).toEqual([]);
});

for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768]]) for (const way of ['keys', 'pad']) test(`the cards of them all with the ${way} on ${w}x${h}: all of it on one page`, async ({ page }) => {
  await page.addInitScript(() => { window.__pad = { id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; });
  await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, 'seed=3'); await page.waitForFunction(() => window.__sb.artReady); await page.keyboard.press('Enter');
  for (const { name } of ROSTER_ORDER.map((id) => T.chars[id])) {
    await page.getByRole('button', { name, exact: true }).click(); if (name === 'BABBO NATALE') { await page.waitForTimeout(300); await shot(page, `select-with-card-${w}`); }
    await page.getByRole('button', { name: 'MOSSE', exact: true }).click(); await expect(page.locator('.told')).toBeVisible(); await expect(page.locator('.moves')).toBeVisible();
    await page.waitForTimeout(200); if (way === 'pad') { await sb(page, () => { window.__pad.buttons[13] = { pressed: true, value: 1 }; }); await expect(page.locator('.moves kbd').first()).toHaveText('LB'); await sb(page, () => { window.__pad.buttons[13] = { pressed: false, value: 0 }; }); }
    await readable(page, `card-${way}-${w}-${name.split(/[ ’]/).at(-1)}`); await page.getByRole('button', { name: 'INDIETRO' }).click();
  }
  expect(errors).toEqual([]);
});
