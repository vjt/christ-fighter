import { expect, test } from '@playwright/test';
import { boot, sb } from './helpers.js';
import { FILES, HOMES, again, atHome, goOn, inFight, theNet, toGuide, where } from './places.shared.js';
import { PICTURES } from '../../src/render/late.js';

const PHONES = { 'phone-568': { width: 568, height: 320 }, 'phone-844': { width: 844, height: 390 } };

for (const place of Object.keys(HOMES)) for (const [name, size] of Object.entries(PHONES)) test(`a match at the ${place}, in the game, ${name}`, async ({ page }) => { await atHome(page, place, name, size, ',touch'); });

for (const file of FILES) test(`${file} of a place does not come once: the match is in the stable, and the next one in its place`, async ({ page }) => {
  const n = await theNet(page, file); if (!file.endsWith('.js')) expect(n, 'asked for again by itself, twice, before it was given up').toBeGreaterThanOrEqual(4);
});

test('the first page has what draws a place, and the stable; when the title stands the door of the places comes, and no place; who lives in the stable is fought there, and nothing more is asked for', async ({ page }) => {
  const asked = [], CODE = ['src/render/arenas/brushes.js', 'src/render/arenas/door.js', 'src/render/arenas/stable.js', 'src/render/arenas/stage.js']; page.on('request', (r) => { if (/arenas/.test(r.url())) asked.push(r.url().replace(/^.*\/(src|assets)\//, '$1/')); });
  const { errors } = await boot(page, 'seed=1,cpu=off,p1=babbo,p2=bue'); await page.waitForFunction(() => window.__sb.artReady);
  await expect.poll(() => asked.length).toBe(CODE.length); expect([...asked].sort()).toEqual(CODE);
  await toGuide(page); await goOn(page); expect(await where(page)).toBe('stable'); expect([...asked].sort()).toEqual(CODE); expect(errors).toEqual([]);
});

test('a slow line: no match waits for its place. It begins in the stable and stays there to its end; the next one is at Golgotha', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/assets/arenas/golgotha/*.webp', async (route) => { await held; await route.continue(); });
  const { errors } = await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await page.waitForFunction(() => window.__sb.artReady);
  await toGuide(page); expect(await sb(page, () => window.__sb.things), 'what no match begins without is here').toBe(true);
  await page.keyboard.press('Enter'); expect(await sb(page, () => window.__sb.screen), 'no page that waits').toBe('fight'); await inFight(page); expect(await where(page)).toBe('stable');
  go(); await page.waitForTimeout(1500); expect(await where(page), 'this match stays where it began').toBe('stable');
  await again(page); await expect.poll(() => where(page)).toBe('golgotha'); await goOn(page); expect(await where(page)).toBe('golgotha'); expect(errors).toEqual([]);
});

test('a place that comes while the player reads the commands is behind them at once, and the fight begins there', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/assets/arenas/golgotha/*.webp', async (route) => { await held; await route.continue(); });
  const { errors } = await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await page.waitForFunction(() => window.__sb.artReady);
  await toGuide(page); await page.waitForTimeout(300); expect(await where(page)).toBe('stable');
  go(); await expect.poll(() => where(page)).toBe('golgotha'); expect(await sb(page, () => window.__sb.screen), 'nobody goes on for him').toBe('guide');
  await goOn(page); expect(await where(page)).toBe('golgotha'); expect(errors).toEqual([]);
});

// A picture of one of the two is held back: the title is not whole, and what comes when it is has not been asked for. The code of the place is held back too, and
// the things of a fight: so it is seen what is asked for while they are away, and the match, which waits for its things and for the two, has its place.
test('who goes on before the title is whole: the door of the places is asked for at his presses, the pictures of the place beside its code and as urgent, each once, and the match is fought there', async ({ page }) => {
  const hold = async (what) => { let free; const held = new Promise((r) => { free = r; }); await page.route(what, async (route) => { await held; await route.continue(); }); return free; };
  const whole = await hold(/assets\/(title|gesu-light)\.webp/), code = await hold('**/src/render/arenas/golgotha.js'), things = await hold('**/src/render/fight.js');
  const asked = [], urgent = {}, cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', (e) => { const m = e.request.url.match(/(?:src\/render|assets)\/arenas\/(.*)$/); if (m) { asked.push(m[1]); urgent[m[1]] = e.request.initialPriority; } });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(() => localStorage.setItem('sb-film', 'seen'));
  await page.goto('./#seed=1,cpu=off,p1=babbo,p2=gesu,figures=painted', { waitUntil: 'commit' }); await page.waitForFunction(() => window.__sb); // not its `load`: a picture is on its way
  await toGuide(page); expect(await sb(page, () => window.__sb.artReady)).toBe(false);
  const pictures = PICTURES.golgotha.map((name) => `golgotha/${name}.webp`);
  await expect.poll(() => pictures.filter((p) => !asked.includes(p))).toEqual([]);
  await expect.poll(() => asked.filter((a) => a.endsWith('.js')).sort(), 'the code that names them is asked for, and is not here').toEqual(['boards.js', 'brushes.js', 'door.js', 'golgotha.js', 'stable.js', 'stage.js']);
  for (const p of pictures) expect(urgent[p], p).toBe('High');
  code(); await expect.poll(() => where(page)).toBe('golgotha'); expect(await sb(page, () => window.__sb.screen), 'behind the commands').toBe('guide');
  await page.keyboard.press('Enter'); expect(await sb(page, () => window.__sb.screen), 'the match waits for its things and for who fights, not for its place').toBe('loading');
  things(); await page.waitForFunction(() => window.__sb.things); await page.waitForTimeout(300); expect(await sb(page, () => [window.__sb.screen, window.__sb.artReady]), 'one of the two is not here').toEqual(['loading', false]);
  whole(); await inFight(page); expect(await where(page)).toBe('golgotha');
  expect(asked.filter((a) => a.endsWith('.webp')).sort(), 'each picture once').toEqual([...pictures].sort()); expect(await sb(page, () => window.__sb.artReady)).toBe(true); expect(errors).toEqual([]);
});
