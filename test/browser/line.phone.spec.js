import { test, expect } from '@playwright/test';
import { boot, press, sb } from './helpers.js';

// What goes first on the line, from when it is known who fights whom: the code of the fight, the models of the two, then what is only heard.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const NOW = 'GIOCA SUBITO, DIPINTI', BABBOS = 'p1=babbo,p2=babbo,cpu=off,seed=1,figures=3d';
const held = async (page, what) => { let free; const until = new Promise((r) => { free = r; }); await page.route(what, async (route) => { await until; await route.continue().catch(() => { /* it was given up */ }); }); return free; };
// What of these is asked for, in order, and what of it is given up: by the end of its address.
function watch(page) {
  const asked = [], left = [], name = (r) => new URL(r.url()).pathname.match(/(models\/\w+\.glb|voices|music\/\w+|render\/fight\.js|assets\/babbo(?:-\w+)?\.webp)/)?.[1];
  page.on('request', (r) => { const n = name(r); if (n) asked.push(n); }); page.on('requestfailed', (r) => { const n = name(r); if (n) left.push(n); });
  return { asked, left, times: (n) => asked.filter((a) => a === n).length };
}
test('the code of the fight, then the models, then the voices and the music: the music of the pages is given up when a match is made, and in the fight nobody asks for it', async ({ page }) => {
  const { asked, left, times } = watch(page), menu = await held(page, '**/music/menu.m4a'), fight = await held(page, '**/src/render/fight.js'), model = await held(page, '**/babbo.glb'), { errors } = await boot(page, BABBOS);
  await page.waitForFunction(() => window.__sb.artReady); await expect.poll(() => times('music/menu'), 'who stays on the title hears it as ever').toBe(1); expect(left).toEqual([]);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => left).toEqual(['music/menu']);
  await page.waitForTimeout(700); expect([times('models/babbo.glb'), times('voices'), times('music/menu')], 'nothing but the code').toEqual([0, 0, 1]);
  fight(); await expect.poll(() => times('models/babbo.glb')).toBe(1); await press(page, 'BOTTE!'); await expect(page.getByRole('button', { name: NOW }), 'he may go on without them at once').toBeVisible();
  await page.waitForTimeout(700); expect([times('voices'), asked.filter((a) => a.startsWith('music')).length]).toEqual([0, 1]);
  model(); await page.waitForFunction(() => window.__sb.state.tick > 1); expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  await expect.poll(() => asked.filter((a) => a.startsWith('music')).length).toBe(2); expect(asked.at(-1)).not.toBe('music/menu'); expect(asked.indexOf('voices')).toBeLessThan(asked.findLastIndex((a) => a.startsWith('music')));
  menu(); expect(errors).toEqual([]);
});
test('who does not wait for the models has the line for his painted ones', async ({ page }) => {
  const { asked, left, times } = watch(page), model = await held(page, '**/babbo.glb'), { errors } = await boot(page, BABBOS); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await expect.poll(() => times('models/babbo.glb')).toBe(1);
  await press(page, NOW); await expect.poll(() => left.filter((a) => a.startsWith('models'))).toEqual(['models/babbo.glb']);
  await page.waitForFunction(() => window.__sb.state.tick > 1); expect(await sb(page, () => window.__sb.solid?.on ?? false)).toBe(false); expect(asked).toContain('assets/babbo-alt.webp'); model(); expect(errors).toEqual([]);
});
