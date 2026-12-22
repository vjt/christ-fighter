import { expect, test } from '@playwright/test';
import { boot, endMatch, press, sb, shot } from './helpers.js';
import { FILES, HOMES, atHome, inFight, theNet, where } from './places.shared.js';

const PHONES = { 'phone-568': { width: 568, height: 320 }, 'phone-844': { width: 844, height: 390 } };

for (const place of Object.keys(HOMES)) for (const [name, size] of Object.entries(PHONES)) test(`a match at the ${place}, in the game, ${name}`, async ({ page }) => { await atHome(page, place, name, size, ',touch'); });

for (const file of FILES) test(`${file} of a place does not come once: the match is in the stable, and the next one in its place`, async ({ page }) => { await theNet(page, file); });

test('who lives in the stable is fought there, and nothing of a place is asked for but its door and what all places need', async ({ page }) => {
  const asked = []; page.on('request', (r) => { if (/arenas/.test(r.url())) asked.push(r.url().replace(/^.*\/(src|assets)\//, '$1/')); });
  const { errors } = await boot(page, 'seed=1,cpu=off,p1=babbo,p2=bue'); await page.waitForFunction(() => window.__sb.artReady);
  expect(asked, 'nothing with the title').toEqual([]);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await inFight(page); expect(await where(page)).toBe('stable');
  expect(asked.sort()).toEqual(['src/data/arenas.js', 'src/render/arenas/brushes.js', 'src/render/arenas/door.js', 'src/render/arenas/stage.js']); expect(errors).toEqual([]);
});

test('a slow line: the page that waits, and the way to play now; that match is in the stable to its end, and the rematch at Golgotha', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/assets/arenas/golgotha/*.webp', async (route) => { await held; await route.continue(); });
  await page.setViewportSize({ width: 568, height: 320 }); const { errors } = await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu,touch'); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await expect(page.getByRole('progressbar', { name: 'ARRIVANO…' })).toBeVisible(); expect(await sb(page, () => [window.__sb.screen, window.__sb.state.tick])).toEqual(['loading', 0]);
  await page.waitForTimeout(700); expect(await sb(page, () => window.__sb.screen), 'nobody goes on for him').toBe('loading'); await shot(page, 'game-place-loading-568');
  await page.getByRole('button', { name: 'GIOCA SUBITO, DIPINTI' }).click(); await inFight(page); expect(await where(page)).toBe('stable');
  go(); await page.waitForTimeout(1500); expect(await where(page), 'this match stays where it began').toBe('stable');
  await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); expect(await where(page)).toBe('golgotha'); expect(errors).toEqual([]);
});

test('a place that comes while the player reads the commands: the fight begins there, without the page that waits', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/assets/arenas/golgotha/*.webp', async (route) => { await held; await route.continue(); });
  const { errors } = await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); expect(await where(page)).toBe('stable');
  go(); await expect.poll(() => where(page)).toBe('golgotha'); expect(await sb(page, () => window.__sb.screen), 'nobody goes on for him').toBe('guide');
  await press(page, 'BOTTE!'); expect(await sb(page, () => window.__sb.screen)).toBe('fight'); await inFight(page); expect(await where(page)).toBe('golgotha'); expect(errors).toEqual([]);
});
