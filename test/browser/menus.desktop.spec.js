import { test, expect } from '@playwright/test';
import { boot, sb } from './helpers.js';
import { gallery, theSpaceBar } from './menus.shared.js';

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
