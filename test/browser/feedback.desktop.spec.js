import { test, expect } from '@playwright/test';
import { boot, sb } from './helpers.js';
import { fakeServer, wholeLetter } from './feedback.shared.js';

test('FEEDBACK from the pause: every key writes, none plays; what fails stays, what goes says so', async ({ page }) => {
  const box = await fakeServer(page); await boot(page, 'autostart,cpu=off,seed=1');
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'FEEDBACK' }).click();
  const text = page.locator('textarea'); await expect(text).toBeFocused();
  const words = 'jkl zxcvbnm wasd p P'; await page.keyboard.type(words); await page.keyboard.press('Escape'); await page.keyboard.press('ArrowLeft'); await page.keyboard.type('!');
  await expect(text).toHaveValue('jkl zxcvbnm wasd p !P');
  await text.selectText(); expect(await sb(page, () => { const t = document.querySelector('textarea'); return t.selectionEnd - t.selectionStart; })).toBe(words.length + 1);
  await wholeLetter(page, 'feedback');
  box.status = 500; await page.locator('input').fill('gino'); await page.keyboard.press('Enter');
  await expect(page.getByText('Non è partito.')).toBeVisible(); await expect(text).toHaveValue('jkl zxcvbnm wasd p !P'); await wholeLetter(page, 'feedback-failed');
  box.status = 204; await page.getByRole('button', { name: 'INVIA' }).click();
  await expect(page.getByText('Arrivato. Dio te ne renda merito.')).toBeVisible(); await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible(); await wholeLetter(page, 'feedback-sent');
  expect(box.got.length).toBe(2); expect(box.got[1]).toMatchObject({ text: 'jkl zxcvbnm wasd p !P', nick: 'gino', ctx: { screen: 'pause', chars: 'babbo-gesu', size: '1280x720' } });
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.__sb.paused); // nothing that was typed comes out in the fight
  await page.waitForTimeout(300); expect(await sb(page, () => [window.__sb.state.fighters[0].action, window.__sb.held])).toEqual(['idle', 0]);
});
