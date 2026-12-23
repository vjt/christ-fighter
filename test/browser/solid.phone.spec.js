import { test, expect } from '@playwright/test';
import { boot, endMatch, press, sb, shot, touchDriver } from './helpers.js';

// The game with its bodies in 3D (#figures=3d), on three sheets: the stable, the two, and what is in front of them.
// The machine of the tests has no graphics card: this says that it works and how it looks, not how fast it is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZES = { phone: { width: 844, height: 390 }, desktop: { width: 1280, height: 720 } };
const BABBOS = 'p1=babbo,p2=babbo,cpu=off,seed=1,touch';

const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
const choose = (page) => press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!');
// From the title to the fight, by the buttons, and past the screen that waits for the models.
async function enter(page, flags) {
  const { errors } = await boot(page, flags); await page.waitForFunction(() => window.__sb.artReady);
  await choose(page); await inFight(page); return errors;
}
// Holds the two where they are told, each in what he does, long enough for beard and coat to hang still.
async function hold(page, x, poses = [{}, {}], more = {}) {
  const tick = await page.evaluate(([x, poses, more]) => {
    clearInterval(window.held); const { state } = window.__sb;
    const set = () => { Object.assign(state, { hitstop: 1000 }, more); state.fighters.forEach((f, i) => Object.assign(f, { x: x[i], y: 0, vx: 0, vy: 0, facing: i ? -1 : 1, action: 'idle', actionTick: 0, moveId: null, moveConnect: null, crouching: false, meter: 600 }, poses[i])); };
    set(); window.held = setInterval(set, 4); return state.tick;
  }, [x, poses, more]);
  await page.waitForFunction((t) => window.__sb.state.tick > t + 60, tick, { timeout: 30_000 }); await page.waitForTimeout(400);
}
// A match that has ended with this finisher, and stays there: its clock is put back with the rest.
const end = (fatality) => ({ phase: 'matchEnd', phaseTicks: 60, finish: { winner: 0, fatality, results: [true, true, true] }, result: { winner: 0, fatality, forgiven: false } });
const OVER = { // what a scene may ask: one in the air and turned over, and one before the other, whichever
  over: [[380, 560], [{}, { y: 60, turn: -2 }]], first: [[430, 480], [{ front: true }, { front: false }]], second: [[430, 480], [{ front: false }, { front: true }]],
};
const LOOKS = {
  near: [[395, 565]], walls: [[50, 910]], blow: [[400, 530], [{ action: 'attack', moveId: 'H', actionTick: 11 }, { action: 'hitstun', actionTick: 6 }]],
  block: [[400, 540], [{ action: 'attack', moveId: 'K2', actionTick: 12 }, { action: 'blockstun', actionTick: 4 }]], jump: [[400, 560], [{ action: 'jump', y: 150, vy: 1 }, { action: 'crouch', crouching: true }]],
  down: [[400, 560], [{}, { action: 'down', actionTick: 10 }]], won: [[400, 560], [{}, { action: 'ko', actionTick: 40 }], { phase: 'matchEnd', phaseTicks: 20, result: { winner: 0, fatality: null, forgiven: false } }],
};
for (const [name, size] of Object.entries(SIZES)) test(`two Babbos in 3D in the stable of today, ${name}`, async ({ page }) => {
  await page.setViewportSize(size); const errors = await enter(page, `${BABBOS},figures=3d`);
  expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  for (const [look, what] of Object.entries(LOOKS)) { if (name === 'desktop' && !['near', 'blow'].includes(look)) continue; await hold(page, ...what); await shot(page, `solid-${look}-${name}`); }
  expect(errors).toEqual([]);
});
// What is not in the file of the model: the flash of a hit, a halo, a tool, the cross. Babbo has them all here, because he is the one who is in 3D.
test('a halo, a hit, a hammer and the cross', async ({ page }) => {
  await page.route('**/characters/babbo.js', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace("hat: 'santa'", "hat: 'santa', halo: true") }); });
  await page.setViewportSize(SIZES.phone); const errors = await enter(page, `${BABBOS},figures=3d`);
  await hold(page, [400, 540], [{ holds: 'hammer' }, { action: 'hitstun', actionTick: 1 }]); await shot(page, 'solid-hammer-flash');
  await hold(page, [300, 560], [{}, { action: 'crucified' }], end('in_croce')); await shot(page, 'solid-cross');
  await hold(page, [400, 560], [{}, { action: 'finished', y: -150 }], end('seminatore')); await shot(page, 'solid-buried');
  for (const [name, look] of Object.entries(OVER)) { await hold(page, ...look, end('fuga_egitto')); await shot(page, `solid-${name}`); }
  expect(errors).toEqual([]);
});
test('the same two, painted: to put beside them', async ({ page }) => {
  await page.setViewportSize(SIZES.phone); const errors = await enter(page, BABBOS);
  expect(await page.locator('canvas').count()).toBe(1);
  for (const look of ['near', 'blow', 'jump']) { await hold(page, ...LOOKS[look]); await shot(page, `solid-painted-${look}`); }
  await hold(page, [400, 560], [{}, { action: 'finished', y: -150 }], end('seminatore')); await shot(page, 'solid-painted-buried');
  for (const [name, look] of Object.entries(OVER)) { await hold(page, ...look, end('fuga_egitto')); await shot(page, `solid-painted-${name}`); }
  expect(errors).toEqual([]);
});
test('GRAFICA, in the pause of a match in 3D: LEGGERA has flat shadows, and it is kept', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 }); const errors = await enter(page, `${BABBOS},figures=3d`); await hold(page, [400, 540]);
  const high = page.getByRole('button', { name: 'GRAFICA: ALTA' }), low = page.getByRole('button', { name: 'GRAFICA: LEGGERA' });
  await page.keyboard.press('Escape'); await expect(high).toBeVisible();
  for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= 568 && r.y + r.height <= 320, `${await b.textContent()}: ${JSON.stringify(r)}`).toBe(true); }
  await shot(page, 'solid-pause-568'); await high.tap(); await expect(low).toBeVisible(); expect(await sb(page, () => localStorage.getItem('sb-detail'))).toBe('no');
  await page.getByRole('button', { name: 'RIPRENDI' }).tap(); await page.waitForTimeout(500); await shot(page, 'solid-light'); expect(errors).toEqual([]);
});
test('three sheets of the same size: the stable at the bottom, and on top the one that takes the touches', async ({ page }) => {
  await page.setViewportSize(SIZES.phone); const errors = await enter(page, `${BABBOS},figures=3d`), td = touchDriver(page); await hold(page, [395, 565]);
  const sheets = () => sb(page, () => [...document.querySelectorAll('body > canvas')].map((c) => { const { left, top, width, height } = c.getBoundingClientRect(); return { id: c.id, at: [left, top, width, height], size: [c.width, c.height] }; }));
  const all = await sheets(); expect(all.map((c) => c.id)).toEqual(['', '', 'game']); for (const c of all) expect(c).toMatchObject({ at: [0, 0, 844, 390], size: [844, 390] });
  // over the sky, clear of everything: nothing on the front sheet, the stable on the one behind
  expect(await sb(page, () => [...document.querySelectorAll('body > canvas')].filter((_, i) => i !== 1).map((c) => c.getContext('2d').getImageData(422, 130, 1, 1).data[3]))).toEqual([255, 0]);
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await page.waitForFunction(() => !document.fullscreenElement); // where the game had it, and a window that is full screen has one size
  await page.setViewportSize(SIZES.desktop); await page.waitForTimeout(500); for (const c of await sheets()) expect(c).toMatchObject({ at: [0, 0, 1280, 720], size: [1280, 720] });
  const q = await sb(page, () => window.__sb.layout.pause); await td.tap(q.x + 22, q.y + 22); await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible();
  expect(errors).toEqual([]);
});
test('a model that does not come: both are painted, and the fight goes on', async ({ page }) => {
  await page.route('**/*.glb', (route) => route.abort()); await page.setViewportSize(SIZES.phone); await enter(page, `${BABBOS},figures=3d`);
  expect(await sb(page, () => window.__sb.solid)).toEqual({ count: 0, on: false });
  await hold(page, [395, 565]); await shot(page, 'solid-without');
  expect(await sb(page, () => [...document.querySelectorAll('body > .sheet')].map((c) => c.hidden))).toEqual([true, true]);
});
test('a slow network: a bar, and beside it the way to play now, painted; the rematch is in 3D', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/*.glb', async (route) => { await held; await route.continue(); });
  await page.setViewportSize({ width: 568, height: 320 }); const { errors } = await boot(page, `${BABBOS},figures=3d`), solid = () => sb(page, () => window.__sb.solid); await page.waitForFunction(() => window.__sb.artReady);
  await choose(page); await expect(page.getByRole('progressbar', { name: 'ARRIVANO…' })).toBeVisible(); expect(await sb(page, () => [window.__sb.screen, window.__sb.state.tick])).toEqual(['loading', 0]);
  await page.waitForTimeout(700); expect(await sb(page, () => window.__sb.screen), 'nobody goes on for him').toBe('loading'); await shot(page, 'solid-loading-568');
  await page.getByRole('button', { name: 'GIOCA SUBITO, DIPINTI' }).click(); await inFight(page); expect((await solid()).on).toBe(false);
  go(); await page.waitForFunction(() => window.__sb.solid.count === 1, null, { timeout: 30_000 }); await page.waitForTimeout(300); expect((await solid()).on, 'this match stays as it began').toBe(false);
  await endMatch(page, 0); await press(page, 'RIVINCITA', 'BOTTE!'); await inFight(page); expect((await solid()).on).toBe(true); expect(errors).toEqual([]);
});
test('the models that come while the player reads the commands: the fight begins from there, without the page that waits', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/*.glb', async (route) => { await held; await route.continue(); });
  const { errors } = await boot(page, `${BABBOS},figures=3d`); await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible();
  go(); await page.waitForFunction(() => window.__sb.solid.count === 1, null, { timeout: 30_000 }); expect(await sb(page, () => window.__sb.screen), 'nobody goes on for him').toBe('guide');
  await press(page, 'BOTTE!'); expect(await sb(page, () => window.__sb.screen)).toBe('fight'); await inFight(page); expect(await sb(page, () => window.__sb.solid.on)).toBe(true); expect(errors).toEqual([]);
});
// The file of a model is on the line after what the next match needs. Here the place of the match is slow: the file given up is not asked for again while it comes.
test('one of the two is in no file: both are painted and the match waits for no model; the file of the other, asked for when he was chosen, is given up, and asked for again for later matches when nothing of this one is on its way', async ({ page }) => {
  const gone = []; page.on('requestfailed', (r) => { if (r.url().endsWith('.glb')) gone.push(r.failure()?.errorText); });
  await page.route('**/solid/models/index.js', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace(/export const READY = \[[^\]]*\]/, "export const READY = ['babbo']") }); });
  let asked = 0, come; const slow = new Promise((free) => { come = free; }); await page.route('**/*.glb', () => { asked += 1; }); // it never comes
  await page.route('**/assets/arenas/golgotha/wall.webp', async (route) => { await slow; await route.continue(); });
  const frames = (n) => sb(page, (n) => new Promise((done) => { const next = (left) => (left ? requestAnimationFrame(() => next(left - 1)) : done()); next(n); }), n);
  await page.setViewportSize(SIZES.phone); const { errors } = await boot(page, 'p1=babbo,p2=gesu,cpu=off,seed=1,touch,figures=3d'); await page.waitForFunction(() => window.__sb.artReady && window.__sb.solid);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA'); await expect.poll(() => asked, 'his file, when he is chosen').toBe(1); expect(gone).toEqual([]);
  await press(page, 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => gone).toEqual(['net::ERR_ABORTED']);
  await frames(30); expect(asked, 'the place of the match is on its way').toBe(1);
  come(); await expect.poll(() => asked, 'for later matches').toBe(2);
  await press(page, 'BOTTE!'); expect(await sb(page, () => window.__sb.screen), 'no page that waits').toBe('fight'); await inFight(page);
  expect(await sb(page, () => window.__sb.solid)).toEqual({ count: 0, on: false }); expect(gone).toEqual(['net::ERR_ABORTED']); expect(errors).toEqual([]);
});
test('a browser without WebGL: painted, and nobody waits', async ({ page }) => {
  await page.addInitScript(() => { const { getContext } = HTMLCanvasElement.prototype; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : getContext.call(this, type, ...rest); }; });
  const models = []; page.on('request', (r) => { if (r.url().endsWith('.glb')) models.push(r.url()); });
  await enter(page, `${BABBOS},figures=3d`); expect(await sb(page, () => [window.__sb.solid, document.querySelectorAll('canvas').length])).toEqual([null, 1]); expect(models).toEqual([]);
});
test('the phone takes the graphics chip away: the fight stands still, painted, and with it back he is in 3D again; without it, it goes on after three seconds', async ({ page }) => {
  await page.setViewportSize(SIZES.phone); const errors = await enter(page, `${BABBOS},figures=3d`); await hold(page, [400, 560]); await page.evaluate(() => clearInterval(window.held));
  const now = () => sb(page, () => ({ on: window.__sb.solid.on, paused: window.__sb.paused, tick: window.__sb.state.tick })), of = (what) => page.evaluate((w) => {
    window.chip ??= document.querySelectorAll('body > .sheet')[1].getContext('webgl2').getExtension('WEBGL_lose_context'); window.chip[w]();
  }, what);
  const red = async () => { // how much of him is on the screen: his coat, where he stands
    const png = (await page.screenshot({ clip: { x: 300, y: 150, width: 140, height: 180 } })).toString('base64');
    return page.evaluate(async (b) => { const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob()), g = new OffscreenCanvas(im.width, im.height).getContext('2d'); g.drawImage(im, 0, 0); const { data } = g.getImageData(0, 0, im.width, im.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 90 && data[i] > 3 * data[i + 2] && data[i] > 3 * data[i + 1]) n += 1; return n; }, png);
  };
  const see = (on) => page.evaluate((v) => { document.querySelectorAll('body > .sheet')[1].style.visibility = v ? '' : 'hidden'; }, on);
  const before = await red(); await see(false); const none = await red(); await see(true); expect(none, 'the red is his').toBeLessThan(before / 10);
  await of('loseContext'); await page.waitForFunction(() => window.__sb.paused); const { tick } = await now(); await page.waitForTimeout(400); expect(await now()).toEqual({ on: false, paused: true, tick }); await shot(page, 'solid-chip-gone');
  expect(none, 'he is there, painted: the sheet without a chip is white').toBeLessThan((await red()) / 10);
  await of('restoreContext'); await page.waitForFunction((t) => !window.__sb.paused && window.__sb.state.tick > t + 20, tick, { timeout: 30_000 }); expect((await now()).on).toBe(true);
  await hold(page, [400, 560]); await shot(page, 'solid-chip-back'); expect(Math.abs((await red()) / before - 1)).toBeLessThan(0.1);
  await page.evaluate(() => clearInterval(window.held)); await of('loseContext'); await page.waitForTimeout(1500); expect((await now()).paused, 'it has three seconds').toBe(true);
  await page.waitForFunction(() => !window.__sb.solid.on && !window.__sb.paused, null, { timeout: 10_000 }); await hold(page, [400, 560]); await shot(page, 'solid-chip-painted'); expect(none).toBeLessThan((await red()) / 10);
  expect(errors.filter((e) => !/context/i.test(e))).toEqual([]);
});
