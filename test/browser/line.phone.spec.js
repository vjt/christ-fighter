import { test, expect } from '@playwright/test';
import { ladderOf } from '../../src/data/roster.js';
import { boot, climb, endMatch, mapHere, press, sb } from './helpers.js';

// What goes first on the line, from when it is known who fights whom: the code of the fight, the models of the two, then what is only heard.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const NOW = 'GIOCA SUBITO, DIPINTI', BABBOS = 'p1=babbo,p2=babbo,cpu=off,seed=1,figures=3d';
const held = async (page, what) => { let free; const until = new Promise((r) => { free = r; }); await page.route(what, async (route) => { await until; await route.continue().catch(() => { /* it was given up */ }); }); return free; };
// What of these is asked for, in order, and what of it is given up: by the end of its address.
function watch(page) {
  const asked = [], left = [], name = (r) => new URL(r.url()).pathname.match(/(models\/\w+\.glb|assets\/voices|music\/\w+|render\/fight\.js)/)?.[1];
  page.on('request', (r) => { const n = name(r); if (n) asked.push(n); }); page.on('requestfailed', (r) => { const n = name(r); if (n) left.push(n); });
  return { asked, left, times: (n) => asked.filter((a) => a === n).length };
}
// He pays for what comes and has chosen 3D: nothing comes ahead for him.
const spares = () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); if (!localStorage.getItem('sb-detail')) localStorage.setItem('sb-detail', 'yes'); };
test('the code of the fight, then the models, then the voices and the music: the music of the pages is given up when a match is made, and in the fight nobody asks for it', async ({ page }) => {
  const { asked, left, times } = watch(page), menu = await held(page, '**/music/menu.m4a'), fight = await held(page, '**/src/render/fight.js'), model = await held(page, '**/babbo.glb'); await page.addInitScript(spares); const { errors } = await boot(page, BABBOS);
  await page.waitForFunction(() => window.__sb.artReady); await expect.poll(() => times('music/menu'), 'who stays on the title hears it as ever').toBe(1); expect(left).toEqual([]);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => left).toEqual(['music/menu']);
  await page.waitForTimeout(700); expect([times('models/babbo.glb'), times('assets/voices'), times('music/menu')], 'nothing but the code').toEqual([0, 0, 1]);
  fight(); await expect.poll(() => times('models/babbo.glb')).toBe(1); await press(page, 'BOTTE!'); await expect(page.getByRole('button', { name: NOW }), 'he may go on without them').toBeVisible();
  await page.waitForTimeout(700); expect([times('assets/voices'), asked.filter((a) => a.startsWith('music')).length]).toEqual([0, 1]);
  model(); await page.waitForFunction(() => window.__sb.state.tick > 1); expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  await expect.poll(() => asked.filter((a) => a.startsWith('music')).length).toBe(2); expect(asked.at(-1)).not.toBe('music/menu'); expect(asked.indexOf('assets/voices')).toBeLessThan(asked.findLastIndex((a) => a.startsWith('music')));
  menu(); expect(errors).toEqual([]);
});
// All of them in 3D, each with a file of his own name (what is in it is Babbo).
test('the file of who comes after this match comes after the voices and the music of it, in the fight too, and not on the road, where nobody has asked for them yet; if the line breaks off nothing is seen of it, and he is asked for again when his match is made', async ({ page }) => {
  test.setTimeout(90_000); const asked = [], who = (r) => /\.glb\?(\w+)|(golgota)\.m4a/.exec(r.url())?.slice(1).find(Boolean); page.on('request', (r) => { if (who(r)) asked.push(who(r)); });
  await page.route('**/solid/models/index.js', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: `${await r.text()}\nfor (const id of ['asinello', 'gesu']) { MODELS[id] = { ...babbo, file: \`babbo.glb?\${id}\` }; if (!READY.includes(id)) READY.push(id); }\nMODELS.babbo = { ...babbo, file: 'babbo.glb?babbo' };\n` }); });
  let breaks; const broken = new Promise((r) => { breaks = r; }); let first = true;
  await page.route(/\.glb\?gesu/, async (route) => { if (!first) { await route.continue(); return; } first = false; await broken; await route.abort(); });
  const menu = await held(page, '**/music/menu.m4a'); // while it comes, after the first two, nobody else does
  const voices = await held(page, '**/assets/voices/**'), music = await held(page, '**/music/stalla.m4a'), { errors } = await boot(page, 'p1=babbo,cpu=off,seed=1,figures=3d'); await page.waitForFunction(() => window.__sb.artReady); await mapHere(page);
  await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA'); const stays = await page.evaluateHandle(() => setInterval(() => document.dispatchEvent(new Event('visibilitychange')), 300)); // as if the page came in sight again and again: the road does not go on by itself
  await page.waitForFunction(() => window.__sb.solid?.count === 2); await page.waitForTimeout(1500); expect([await sb(page, () => window.__sb.screen), ...asked]).toEqual(['rung', 'babbo', 'asinello']); await page.evaluate((id) => clearInterval(id), stays);
  await press(page, 'AVANTI', 'BOTTE!'); menu();
  const ticks = (n) => page.waitForFunction((t) => window.__sb.screen === 'fight' && window.__sb.solid.on && window.__sb.state.tick >= t, n, { timeout: 30_000 }), now = () => sb(page, () => window.__sb.state.tick);
  await ticks(60); expect(asked, 'the voices of this match are still on their way').toEqual(['babbo', 'asinello']); voices(); await page.waitForTimeout(1500); expect(asked, 'and now its music').toEqual(['babbo', 'asinello']);
  music(); await expect.poll(() => asked).toEqual(['babbo', 'asinello', 'gesu']); expect(await sb(page, () => window.__sb.screen)).toBe('fight');
  breaks(); await ticks((await now()) + 60); expect(asked.length, 'not in this fight any more').toBe(3); expect(await sb(page, () => window.__sb.solid.count)).toBe(2);
  await endMatch(page, 0); await press(page, 'AVANTI'); await expect.poll(() => asked[3]).toBe('gesu'); await press(page, 'BOTTE!'); await ticks(1);
  await expect.poll(() => asked.slice(3), { message: 'the music of the new place comes after his model', timeout: 20_000 }).toEqual(['gesu', 'golgota']);
  expect(errors.filter((e) => !e.startsWith('Failed to load resource'))).toEqual([]);
});

const TITLE = 'cpu=off,seed=1,figures=3d', bodies = (page) => { const asked = []; page.on('request', (r) => { const id = /models\/(\w+)\.glb/.exec(r.url())?.[1]; if (id) asked.push(id); }); return asked; };
test('in the menus the models come ahead, one at a time and the likeliest first: two, then the music of the pages, which goes on whoever is lit, then the others; he who is chosen is asked for at once, beside the one that is coming, and nobody twice', async ({ page }) => {
  test.setTimeout(120_000); const asked = bodies(page), gone = []; page.on('request', (r) => { if (r.url().endsWith('/menu.m4a')) asked.push('the music'); }); page.on('requestfailed', (r) => { if (/m4a|glb/.test(r.url())) gone.push(r.url()); });
  const babbo = await held(page, '**/babbo.glb'), menu = await held(page, '**/music/menu.m4a'), ladder = await held(page, '**/gesu.glb'), { errors } = await boot(page, TITLE), still = async (n, why) => { await page.waitForTimeout(700); expect(asked, why).toHaveLength(n); };
  await expect.poll(() => asked, 'on the title: he who is lit').toEqual(['babbo']); await still(1, 'one at a time'); babbo(); await expect.poll(() => asked, 'the first of his ladder, and then the music').toEqual(['babbo', 'asinello', 'the music']); await still(3, 'the others come after it');
  await press(page, 'TOCCA PER INIZIARE'); await page.getByRole('button', { name: 'SAN GIUSEPPE', exact: true }).click(); await still(3, 'another one is lit: the music goes on'); expect(gone).toEqual([]);
  menu(); await expect.poll(() => asked.slice(3), 'he who is lit').toEqual(['giuseppe', 'gesu']); await page.getByRole('button', { name: 'LA MADONNA SERPENTE', exact: true }).click(); await still(5);
  await press(page, 'SFIDA'); await expect.poll(() => asked.slice(5), 'she is chosen').toEqual(['madonna']);
  await press(page, 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 1, undefined, { timeout: 60_000 }); expect(await sb(page, () => [window.__sb.solid.on, window.__sb.solid.count])).toEqual([true, 2]); expect(asked).toHaveLength(6);
  ladder(); await expect.poll(() => asked.slice(6), { message: 'and in the fight the others', timeout: 60_000 }).toEqual(ladderOf('babbo').filter((id) => !asked.slice(0, 6).includes(id))); expect(await sb(page, () => window.__sb.solid.count), 'they are not read').toBe(2); expect([gone, errors]).toEqual([[], []]);
});
test('nobody comes ahead for who pays for what comes, though he has chosen 3D, nor for who has chosen to be painted; the two of his match do for the first', async ({ page }) => {
  test.setTimeout(90_000); const asked = bodies(page); await page.addInitScript(spares);
  await boot(page, TITLE); await page.waitForFunction(() => window.__sb.artReady && window.__sb.solid); await page.waitForTimeout(3000); expect(asked).toEqual([]);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect.poll(() => [...asked].sort()).toEqual(['babbo', 'gesu']);
  await page.evaluate(() => localStorage.setItem('sb-detail', 'painted')); await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: undefined, configurable: true })); asked.length = 0;
  await page.reload(); await page.waitForFunction(() => window.__sb?.artReady); await page.waitForTimeout(3000); expect(asked).toEqual([]);
});
test('the map is asked for as the first, and the models that come ahead as the last: who goes to the Scala Santa sees its parchment and every drawing', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page), as = {}; await cdp.send('Network.enable'); cdp.on('Network.requestWillBeSent', ({ request: { url, initialPriority } }) => { const name = /((?:sheet|[a-z]+-small)\.webp|\w+\.glb)$/.exec(url)?.[1]; if (name) as[name] = initialPriority; });
  const { errors } = await boot(page, TITLE); await mapHere(page); await expect.poll(() => Object.keys(as).length).toBeGreaterThan(9); expect(as).toMatchObject({ 'sheet.webp': 'High', 'stable-small.webp': 'High', 'grotto-small.webp': 'High', 'babbo.glb': 'Low' }); expect(errors).toEqual([]);
});
for (const less of [false, true]) test(`the large drawings of the map come after the models of the match that is next, and until then the small ones are there: ${less ? 'only that of its place, for who pays for what comes' : 'one at a time, that of its place, then the one after it'}`, async ({ page }) => {
  const models = bodies(page), larges = [], model = await held(page, '**/asinello.glb'), first = await held(page, '**/assets/map/stable.webp'); page.on('request', (r) => { const id = /assets\/map\/([a-z]+)\.webp/.exec(r.url())?.[1]; if (id && id !== 'sheet') larges.push(id); });
  if (less) await page.addInitScript(spares); await boot(page, 'p1=babbo,cpu=off,seed=1,figures=3d'); await page.waitForFunction(() => window.__sb.artReady); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SCALA SANTA'); await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); // it stays
  const ink = () => page.evaluate(() => [...document.querySelectorAll('.next .ink')].map((c) => c.className)); await expect.poll(() => models).toContain('asinello'); await page.waitForTimeout(1000); expect(larges, 'he is still on his way').toEqual([]); expect(await ink()).toEqual(['ink']);
  model(); await expect.poll(() => larges).toEqual(['stable']); await page.waitForTimeout(500); expect(larges, 'one at a time').toEqual(['stable']); expect(await ink()).toEqual(['ink']); first(); await expect.poll(ink).toEqual(['ink large', 'ink']); await page.waitForTimeout(500); expect(larges).toEqual(less ? ['stable'] : ['stable', 'golgotha']);
});
test('the film of the end is the last of all: at the last rung but one it waits for the model that is still to come', async ({ page }) => {
  test.setTimeout(180_000); const asked = []; page.on('request', (r) => { const id = /(endings\/\w+|models\/\w+)\.(?:mp4|glb)/.exec(r.url())?.[1]; if (id && r.resourceType() === 'fetch') asked.push(id); });
  const last = await held(page, `**/models/${ladderOf('babbo').at(-1)}.glb`); await boot(page, 'touch,cpu=off,seed=1,p1=babbo,figures=3d'); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'TOCCA PER INIZIARE'); await climb(page); const rungs = await sb(page, () => window.__sb.game.ladder.rungs), fights = () => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.solid.on && window.__sb.state.tick > 30, null, { timeout: 60_000 }); expect(rungs).toEqual(ladderOf('babbo'));
  for (let i = 0; i < rungs.length - 2; i++) { await fights(); await endMatch(page, 0); await press(page, 'AVANTI', 'BOTTE!'); }
  await fights(); await page.waitForTimeout(1500); expect(asked.at(-1), 'that of the last one is on its way, and nothing after it').toBe(`models/${rungs.at(-1)}`); last(); await expect.poll(() => asked.at(-1), { timeout: 20_000 }).toBe('endings/babbo');
  expect(asked.length, 'nobody twice').toBe(new Set(asked).size);
});
