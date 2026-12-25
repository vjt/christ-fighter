import { expect, test } from '@playwright/test';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, climb, endMatch, press, sb, shot } from './helpers.js';

// The painted pictures: only of who is drawn painted, and no match begins or goes on without them.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const WAITS = 'STANNO MONTANDO LA STALLA', AGAIN = 'NON ARRIVA. TOCCA PER RIPROVARE.', NOW = 'GIOCA SUBITO, DIPINTI';
const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
const whole = (page) => page.waitForFunction(() => window.__sb.artReady), at = (page) => sb(page, () => [window.__sb.screen, window.__sb.state.tick]);
// Every picture of a saint that is asked for, by its name, as it is asked for.
const SAINT = new RegExp(`assets/((?:title|${Object.keys(ROSTER).join('|')})[a-z-]*)\\.webp`), asks = (page) => { const all = []; page.on('request', (r) => { const m = r.url().match(SAINT); if (m) all.push(m[1]); }); return all; };
const FACES = ROSTER_ORDER.map((id) => `${id}-face`).sort();
// Counts what is not to be seen or not to be made: `mannequins`, how many were drawn, and `copies`, how many tinted sheets were made.
async function counted(page) {
  for (const [file, what, name] of [['skin-dummy.js', 'const { P, k, facing } = frame, bulk', 'mannequins'], ['skin-cutout.js', "cv = document.createElement('canvas');", 'copies']]) await page.route(`**/src/render/${file}`, async (route) => {
    const r = await route.fetch(), body = await r.text(); expect(body, file).toContain(what); await route.fulfill({ response: r, body: `globalThis.${name} = 0;\n${body.replaceAll(what, `globalThis.${name} += 1; ${what}`)}` });
  });
}
// What the two have on, and whether their plates are of one colour.
const worn = (page) => sb(page, async () => { const { colorOf, setsOf } = await import(new URL('src/render/palette.js', document.baseURI).href), { state } = window.__sb; return [...setsOf(state), colorOf(state, 0) === colorOf(state, 1)]; });
const held = async (page, what) => { let free; const until = new Promise((r) => { free = r; }); await page.route(what, async (route) => { await until; await route.continue(); }); return free; };

test('the title asks for the one picture of the two who stand there, then for the faces, and for no body', async ({ page }) => {
  const asked = asks(page), free = await held(page, '**/assets/title.webp'), { errors } = await boot(page, 'seed=1', { until: 'commit' });
  await expect.poll(() => [...asked]).toEqual(['title']); await page.waitForTimeout(300); expect(asked.length, 'the title first').toBe(1);
  free(); await whole(page); await sb(page, () => window.__sb.look); await expect.poll(() => asked.slice(1).sort()).toEqual(FACES); await page.waitForTimeout(500); expect(asked.length).toBe(1 + FACES.length);
  const ends = () => sb(page, () => { const g = document.getElementById('game').getContext('2d'); return [g.lineCap, g.lineJoin]; });
  expect(await ends(), 'how a line ends is not left to who drew before').toEqual(['round', 'round']); await page.setViewportSize({ width: 800, height: 380 }); await expect.poll(ends).toEqual(['round', 'round']); expect(errors).toEqual([]);
});
test('a face that is not here yet: his name on his colour, and it is there when it comes', async ({ page }) => {
  const free = await held(page, '**/assets/bue-face.webp'), { errors } = await boot(page, 'seed=1', { until: 'commit' }); await whole(page); await press(page, 'TOCCA PER INIZIARE');
  const tile = page.getByRole('button', { name: 'IL BUE' }).locator('canvas'), corner = () => tile.evaluate((c) => [...c.getContext('2d').getImageData(4, 4, 1, 1).data]), size = () => tile.boundingBox();
  expect(await corner()).toEqual([0x6b, 0x4a, 0x3a, 255]); const was = await size(); await shot(page, 'painted-tile-name');
  free(); await expect.poll(corner).not.toEqual([0x6b, 0x4a, 0x3a, 255]); expect(await size(), 'nothing jumps').toEqual(was); expect(errors).toEqual([]);
});
test('a painted match waits for the two who fight, on the page that waits, and begins by itself; the others are let go, and nobody is a mannequin', async ({ page }) => {
  await counted(page); const asked = asks(page), free = await held(page, '**/assets/bue.webp'), { errors } = await boot(page, 'seed=1,cpu=off'); await whole(page);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'IL BUE'); await sb(page, () => { window.mannequins = 0; }); await press(page, 'BOTTE!');
  await expect.poll(() => asked.filter((a) => !a.endsWith('-face')).slice(1).sort(), 'the two, once each').toEqual(['babbo', 'babbo-light', 'bue', 'bue-light']);
  await press(page, 'BOTTE!'); await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible(); await page.waitForTimeout(500); expect(await at(page)).toEqual(['loading', 0]); await expect(page.locator('#ui button:visible')).toHaveText(['INDIETRO']);
  free(); await inFight(page); await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page);
  expect(asked.filter((a) => !a.endsWith('-face')).length, 'nothing more for a rematch').toBe(5); expect(await sb(page, () => window.mannequins)).toBe(0); expect(errors).toEqual([]);
});
test('a picture of who fights does not come: the page says so, a touch asks for it at once, and the match begins', async ({ page }) => {
  let away = true; await page.route('**/assets/bue-light.webp', (route) => (away ? route.abort() : route.continue())); await boot(page, 'seed=1,cpu=off'); await whole(page);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'IL BUE', 'BOTTE!', 'BOTTE!'); const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible(); expect(await at(page)).toEqual(['loading', 0]);
  away = false; await again.click(); await inFight(page);
});
for (const [what, file] of [['the picture that says where they are', '**/assets/clothes/*'], ['the file that makes them', '**/src/render/dyed.js'], ['their colours', '**/src/render/dyes.js']]) for (const figures of ['painted', '3d']) test(`the clothes do not come, ${figures}: ${what}. The match begins and goes on, in the first ones`, async ({ page }) => {
  let away = 0; await counted(page); await page.route(file, (route) => { away += 1; return route.abort(); }); await boot(page, `seed=1,p1=babbo,p2=babbo,cpu=off,clothes=2-3,figures=${figures}`); await whole(page); if (figures === '3d') await page.waitForFunction(() => window.__sb.solid);
  await sb(page, () => { window.mannequins = 0; }); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await inFight(page); const [, tick] = await at(page); await page.waitForFunction((t) => window.__sb.screen === 'fight' && window.__sb.state.tick > t + 60, tick, { timeout: 30_000 });
  expect(await sb(page, () => [!!window.__sb.solid?.on, window.mannequins])).toEqual([figures === '3d', 0]); expect(await worn(page)).toEqual([0, 0, true]); expect(away).toBeGreaterThan(0); await shot(page, `painted-no-clothes-${figures}`);
});
const PARTS = '**/assets/clothes/*', DYED = '**/src/render/dyed.js', DYES = '**/src/render/dyes.js';
for (const [what, file] of [['the picture that says where they are', PARTS], ['the file that makes them', DYED], ['their colours', DYES]]) for (const figures of ['painted', '3d']) test(`the clothes never answer, ${figures}: ${what}. He may go on without, and the match begins in the first ones`, async ({ page }) => {
  let asked = 0; await counted(page); await page.route(file, () => { asked += 1; }); await boot(page, `seed=1,p1=babbo,p2=babbo,cpu=off,clothes=2-3,figures=${figures}`); await whole(page); if (figures === '3d') await page.waitForFunction(() => window.__sb.solid);
  await sb(page, () => { window.mannequins = 0; }); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); if (figures === '3d') await page.waitForFunction(() => window.__sb.solid.count === 1, null, { timeout: 30_000 }); // only his clothes are missing
  const now = page.getByRole('button', { name: NOW }); await expect(now).toBeVisible(); await page.waitForTimeout(500); expect(await at(page)).toEqual(['loading', 0]); expect(asked).toBeGreaterThan(0); await shot(page, `painted-clothes-away-${figures}`);
  await now.click(); await inFight(page); expect(await sb(page, () => [!!window.__sb.solid?.on, window.mannequins, window.copies]), 'two copies, of one coat').toEqual([false, 0, 2]); expect(await worn(page)).toEqual([0, 0, true]);
});
test('in 3D, who goes on without the models wears his clothes, if they come before his pictures: two of the same are not one', async ({ page }) => {
  await counted(page); await held(page, '**/*.glb'); const body = await held(page, /assets\/babbo(-light)?\.webp/), come = (file) => page.waitForResponse(file).then((r) => r.finished()), here = Promise.all([come('**/babbo-painted.webp'), come(DYED)]);
  await boot(page, 'seed=1,p1=babbo,p2=babbo,cpu=off,clothes=2-3,figures=3d'); await whole(page); await page.waitForFunction(() => window.__sb.solid); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!', NOW);
  await here; await page.waitForTimeout(300); body(); await inFight(page); expect(await sb(page, () => [window.__sb.solid.on, window.copies]), 'two copies of each coat').toEqual([false, 4]); expect(await worn(page)).toEqual([2, 3, false]);
});
test('in 3D the clothes of the rival never answer: whom one meets on the ladder is as he came, and the match does not wait for them', async ({ page }) => {
  await page.route(DYES, () => {}); await boot(page, 'seed=1,p1=babbo,p2=asinello,cpu=off,clothes=0-2,figures=3d'); await whole(page); await page.waitForFunction(() => window.__sb.solid);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.solid.count === 2, null, { timeout: 30_000 }); await expect(page.getByRole('button', { name: NOW })).toBeVisible();
  await page.keyboard.press('Escape'); await climb(page); await inFight(page); expect(await sb(page, () => [window.__sb.solid.on, window.__sb.state.fighters[1].charId])).toEqual([true, 'asinello']);
});
test('no copy of a sheet is made after the first tick: nor by a hit, nor by the doubles', async ({ page }) => {
  await counted(page); const { errors } = await boot(page, 'seed=1,p1=gesu,p2=gesu,cpu=off'); await whole(page); await sb(page, () => { window.mannequins = 0; }); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await inFight(page);
  const made = await sb(page, () => window.copies), does = (moveId) => sb(page, (moveId) => { const [a, b] = window.__sb.state.fighters; Object.assign(a, { x: 600, action: 'attack', moveId, moveConnect: null, actionTick: 0 }); b.x = 680; }, moveId);
  expect(made, 'two coats: the limbs behind, the colour of his hits, the doubles').toBe(6); await does('moltiplica'); await page.waitForFunction(() => window.__sb.state.doubles.length > 0);
  const { hp } = await sb(page, () => window.__sb.state.fighters[1]); await does('H'); await page.waitForFunction((was) => window.__sb.state.fighters[1].hp < was, hp); await page.waitForTimeout(500);
  expect(await sb(page, () => [window.copies, window.mannequins > 0])).toEqual([made, false]); expect(errors).toEqual([]);
});
test('in 3D nothing painted is asked for after the title; who goes on without the models waits for the pictures of the two', async ({ page }) => {
  await counted(page); await page.route('**/solid/models/index.js', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: `${await r.text()}\nMODELS.bue = babbo; if (!READY.includes('bue')) READY.push('bue');\n` }); });
  const asked = asks(page), models = await held(page, '**/*.glb'), bue = await held(page, '**/assets/bue.webp'), bodies = () => asked.filter((a) => !a.endsWith('-face')).slice(1).sort(), { errors } = await boot(page, 'seed=1,cpu=off,figures=3d'); await whole(page); await page.waitForFunction(() => window.__sb.solid);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'IL BUE'); await sb(page, () => { window.mannequins = 0; }); await press(page, 'BOTTE!', 'BOTTE!'); await expect(page.getByRole('progressbar', { name: 'ARRIVANO…' })).toBeVisible(); await page.waitForTimeout(300); expect(bodies()).toEqual([]);
  await press(page, NOW); await expect.poll(bodies).toEqual(['babbo', 'babbo-light', 'bue', 'bue-light']); await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible(); await page.waitForTimeout(300); expect(await at(page)).toEqual(['loading', 0]);
  bue(); await inFight(page); expect(await sb(page, () => [window.__sb.solid.on, window.mannequins])).toEqual([false, 0]);
  models(); await endMatch(page, 0); await page.waitForFunction(() => window.__sb.solid.count > 0, null, { timeout: 30_000 }); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); expect(await sb(page, () => window.__sb.solid.on)).toBe(true); expect(bodies().length).toBe(4); expect(errors).toEqual([]);
});
for (const [figures, skin] of [['3d', '-3d'], ['painted', '']]) test(`the coils of la Madonna, ${figures}: those of the skin she has are asked for, when the match has begun, and the others never`, async ({ page }) => {
  const asked = []; page.on('request', (r) => { const m = r.url().match(/assets\/(?:supers|finishers)\/((?:coil|conversione)[a-z0-9-]*)\.webp/); if (m) asked.push(m[1]); });
  const free = await held(page, figures === '3d' ? '**/*.glb' : '**/assets/madonna.webp'), { errors } = await boot(page, `seed=1,p1=madonna,p2=babbo,cpu=off,figures=${figures}`); await whole(page);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'loading'); await sb(page, () => window.__sb.look); await page.waitForTimeout(500); expect(asked, 'behind the page that waits').toEqual([]);
  free(); await inFight(page); expect(await sb(page, () => !!window.__sb.solid?.on)).toBe(figures === '3d'); await expect.poll(() => [...asked].sort()).toEqual([`coil${skin}`, `conversione${skin}`]);
  await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); await page.waitForTimeout(300); expect(asked.length, 'once').toBe(2); expect(errors).toEqual([]);
});
test('the graphics chip is taken away in a match, and the pictures of the two are slow: it stands still until they are here, and nobody is a mannequin', async ({ page }) => {
  await counted(page); await boot(page, 'seed=1,p1=babbo,p2=babbo,cpu=off,figures=3d'); await whole(page); await page.waitForFunction(() => window.__sb.solid); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await inFight(page);
  expect(await sb(page, () => window.__sb.solid.on)).toBe(true); let away = true; await page.route('**/assets/babbo-light.webp*', (route) => (away ? route.abort() : route.continue())); await sb(page, () => { window.mannequins = 0; });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.evaluate(() => document.querySelectorAll('body > .sheet')[1].getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await page.waitForFunction(() => window.__sb.paused); const { tick } = await sb(page, () => ({ tick: window.__sb.state.tick }));
  const again = page.getByRole('button', { name: AGAIN }); await expect(again, 'three seconds, and then the page that waits').toBeVisible({ timeout: 10_000 }); expect(await at(page)).toEqual(['loading', tick]);
  away = false; await again.click(); await page.waitForFunction((t) => window.__sb.screen === 'fight' && window.__sb.state.tick > t + 20, tick, { timeout: 30_000 }); expect(await sb(page, () => [window.__sb.solid.on, window.mannequins])).toEqual([false, 0]);
});
test('every finisher, by each on each and by the one on the right too, is drawn with the pictures of the two and with nobody else\'s', async ({ page }) => {
  test.setTimeout(240_000); await counted(page); const { errors } = await boot(page, 'seed=1'); await whole(page);
  const seen = await page.evaluate(async () => {
    const at = (p) => import(new URL(p, document.baseURI).href), stage = document.createElement('canvas'); stage.style.cssText = 'position:fixed;left:0;top:0;width:568px;height:320px;visibility:hidden'; document.body.append(stage);
    const [{ createRenderer }, { createMatch }, { step }, { IN, RULES }, { findFatality, startFinish }, { ROSTER_ORDER }] = await Promise.all(['render/renderer', 'sim/match', 'sim/step', 'sim/constants', 'sim/finish', 'data/roster'].map((f) => at(`src/${f}.js`)));
    const renderer = createRenderer(stage), all = []; renderer.resize();
    for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (const winner of [0, 1]) {
      const s = createMatch({ chars: [a, b], cpu: [null, null], seed: 1 }), pair = winner ? [b, a] : [a, b]; while (s.phase !== 'fight') step(s, [0, 0]);
      await renderer.things([a, b]); renderer.draw(s); while (!renderer.artReady()) await new Promise((r) => { setTimeout(r, 20); }); renderer.draw(s); startFinish(s, winner, findFatality(...pair)); window.mannequins = 0; const made = window.copies; let n = 0;
      for (let i = 0; i < 2000 && s.phase !== 'matchEnd'; i++) { const press = s.phase === 'finish' && s.phaseTicks + 1 === RULES.FINISH_BEATS[s.finish.beat] ? IN.LIGHT : 0; step(s, winner ? [0, press] : [press, 0]); if (i % 6 === 0) { renderer.draw(s); n += 1; } }
      all.push([pair.join(' on '), s.result?.fatality ?? 'none', n > 20, window.mannequins, window.copies - made]);
    }
    return all;
  });
  expect(seen.length).toBe(2 * ROSTER_ORDER.length ** 2); expect(seen.filter(([, what, drawn, dummies]) => what === 'none' || !drawn || dummies)).toEqual([]); console.log('COPIES made in a finisher', JSON.stringify(seen.filter(([, , , , made]) => made).map(([who, what, , , made]) => `${who}: ${what} ${made}`))); expect(errors).toEqual([]);
});
