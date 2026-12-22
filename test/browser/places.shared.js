import { expect } from '@playwright/test';
import { boot, endMatch, press, sb, shot } from './helpers.js';

// What a match away from the stable asks for (src/render/arenas/door.js), in the order in which it does, and one of its pictures.
export const FILES = ['src/render/arenas/door.js', 'src/data/arenas.js', 'src/render/arenas/brushes.js', 'src/render/arenas/stage.js', 'src/render/arenas/golgotha.js', 'assets/arenas/golgotha/wall.webp'];
// Who lives in each place, and who comes to fight him there.
export const HOMES = { workshop: ['madonna', 'giuseppe'], grotto: ['giuseppe', 'madonna'], pole: ['gesu', 'babbo'], golgotha: ['babbo', 'gesu'] };

export const where = (page) => sb(page, () => document.documentElement.dataset.place ?? 'stable');
export const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
const toGuide = async (page) => { await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); };

// The net is away while the place of the first match is asked for: `file` does not come. That match is fought in the stable. With the next one the file is asked for
// again, and that one is at Golgotha. Code is asked for once each time; a picture three times before it is given up (src/render/picture.js).
export async function theNet(page, file) {
  let n = 0, away = true; await page.route(`**/${file}`, (r) => { n += 1; return away ? r.abort() : r.continue(); });
  const code = file.endsWith('.js');
  await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await page.waitForFunction(() => window.__sb.artReady); await toGuide(page);
  await press(page, 'BOTTE!'); await inFight(page); expect(await where(page), file).toBe('stable'); if (code) expect(n, file).toBe(1); else expect(n, file).toBeGreaterThanOrEqual(3);
  away = false; const before = n;
  await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); expect(await where(page), file).toBe('golgotha');
  if (code) expect(n, file).toBe(2); else expect(n, file).toBeGreaterThan(before);
}

// The game from the title to a fight at the home of the one who lives in `place`, on a screen of this size, with the bodies painted: a picture of it, once the words
// of the beginning are gone.
export async function atHome(page, place, name, size, hash = '') {
  await page.setViewportSize(size);
  const [guest, host] = HOMES[place], { errors } = await boot(page, `seed=1,cpu=off,p1=${guest},p2=${host}${hash}`); await page.waitForFunction(() => window.__sb.artReady);
  await toGuide(page); await press(page, 'BOTTE!'); await inFight(page);
  expect(await where(page)).toBe(place); expect(await sb(page, () => window.__sb.solid?.on ?? false), 'painted').toBe(false);
  await page.waitForTimeout(1500); await shot(page, `game-${place}-${name}`); expect(errors).toEqual([]);
}
