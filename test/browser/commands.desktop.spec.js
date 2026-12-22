import { test, expect } from '@playwright/test';
import { boot, shot } from './helpers.js';
import { readable } from './commands.shared.js';

test('COMANDI by keyboard: the title names it, INVIO and ESC close it, from the pause too', async ({ page }) => {
  const { errors } = await boot(page, 'seed=3,cpu=off'), list = page.locator('dl.keys');
  await expect(page.getByText('I tasti sono in COMANDI')).toBeVisible(); await shot(page, 'commands-title');
  await page.getByRole('button', { name: 'COMANDI' }).click(); await readable(page, 'commands');
  await page.keyboard.press('Escape'); await expect(list).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'PREMI INVIO' })).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); // the choice, the opponent, the fight
  await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  await page.keyboard.press('Escape'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await readable(page, 'commands-from-pause');
  await page.keyboard.press('Enter'); await expect(list).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeFocused();
  expect(errors).toEqual([]);
});

// On its own: the first INVIO of the title goes to the full screen, and a full screen window cannot be made smaller.
test('COMANDI fits a small computer window', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  const { errors } = await boot(page, 'seed=3,cpu=off');
  await page.getByRole('button', { name: 'COMANDI' }).click(); await readable(page, 'commands-1024');
  expect(errors).toEqual([]);
});
