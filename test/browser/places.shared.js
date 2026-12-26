import { expect } from '@playwright/test';
import { boot, endMatch, press, sb, shot } from './helpers.js';

// What a match at Golgotha cannot be there without, of what comes late (src/render/late.js): the door of the places, which is asked for when the title stands; the
// place and one of its pictures, which are when the match is made. What draws a place is in the first page, with the stable.
export const FILES = ['src/render/arenas/door.js', 'src/render/arenas/golgotha.js', 'assets/arenas/golgotha/wall.webp'];
// Who lives in each place, and who comes to fight him there.
export const HOMES = { workshop: ['madonna', 'giuseppe'], grotto: ['giuseppe', 'madonna'], pole: ['gesu', 'babbo'], golgotha: ['babbo', 'gesu'], newsroom: ['babbo', 'germano'], school: ['babbo', 'mario'], observatory: ['babbo', 'margherita'], convent: ['babbo', 'padrepio'] };

export const where = (page) => sb(page, () => document.documentElement.dataset.place ?? 'stable');
export const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
// From the title to the page of the commands, which is shown before every fight; and on from there.
export const toGuide = async (page) => { for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); await expect(page.locator('.guide')).toBeVisible(); };
export const goOn = async (page) => { await page.keyboard.press('Enter'); await inFight(page); };
export const again = async (page) => { await endMatch(page, 0); await press(page, 'RIVINCITA'); await expect(page.locator('.guide')).toBeVisible(); };

// The net is away from the title to the first match: `file` does not come, however often it is asked for. That match is fought in the stable, and nothing holds it.
// The net is back: with the next match the file is asked for once more, and that one is at Golgotha. A picture is asked for again by itself, and given up at the
// third time (three seconds).
export async function theNet(page, file) {
  let n = 0, away = true; await page.route(`**/${file}`, (r) => { n += 1; return away ? r.abort() : r.continue(); });
  const code = file.endsWith('.js');
  await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await page.waitForFunction(() => window.__sb.artReady); await toGuide(page);
  await expect.poll(() => n, file).toBeGreaterThan(0); if (!code) await page.waitForTimeout(4000);
  expect(await where(page), file).toBe('stable'); await goOn(page); expect(await where(page), file).toBe('stable');
  away = false; const before = n;
  await again(page); await expect.poll(() => where(page), file).toBe('golgotha'); await goOn(page); expect(await where(page), file).toBe('golgotha');
  if (code) expect(n, file).toBe(before + 1); else expect(n, file).toBeGreaterThan(before);
  return n;
}

// The game from the title to a fight at the home of the one who lives in `place`, on a screen of this size, with the bodies painted: a picture of it, once the words
// of the beginning are gone.
export async function atHome(page, place, name, size, hash = '') {
  await page.setViewportSize(size);
  const [guest, host] = HOMES[place], { errors } = await boot(page, `seed=1,cpu=off,p1=${guest},p2=${host}${hash}`); await page.waitForFunction(() => window.__sb.artReady);
  await toGuide(page); await expect.poll(() => where(page)).toBe(place); await goOn(page);
  expect(await where(page)).toBe(place); expect(await sb(page, () => window.__sb.solid?.on ?? false), 'painted').toBe(false);
  await page.waitForTimeout(1500); await shot(page, `game-${place}-${name}`); expect(errors).toEqual([]);
}
