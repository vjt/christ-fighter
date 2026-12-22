import { test, expect } from '@playwright/test';
import { boot, sb, shot, touchDriver } from './helpers.js';

// The game with its bodies in 3D (#figures=3d), on three sheets: the stable, the two, and what is in front of them.
// The machine of the tests has no graphics card: this says that it works and how it looks, not how fast it is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZES = { phone: { width: 844, height: 390 }, desktop: { width: 1280, height: 720 } };
const BABBOS = 'p1=babbo,p2=babbo,cpu=off,seed=1,touch';

// From the title to the fight, by the buttons.
async function enter(page, flags, solid = true) {
  const { errors } = await boot(page, flags);
  if (solid) await page.waitForFunction(() => window.__sb.solid?.ready && window.__sb.solid.on, null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__sb.artReady);
  if (solid) await shot(page, `solid-title-${page.viewportSize().width}`);
  for (const name of ['TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!']) await page.getByRole('button', { name }).click();
  await page.waitForFunction(() => window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
  return errors;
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
// What is not in the file of the model: the flash of a hit, a halo, a tool, the parcel, the cross. Babbo has them all here, because he is the one who is in 3D.
test('a halo, a hit, a hammer, the parcel and the cross', async ({ page }) => {
  await page.route('**/characters/babbo.js', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace("hat: 'santa'", "hat: 'santa', halo: true") }); });
  await page.setViewportSize(SIZES.phone); const errors = await enter(page, `${BABBOS},figures=3d`), end = (fatality) => ({ phase: 'matchEnd', phaseTicks: 60, finish: { winner: 0, fatality, results: [true, true, true] }, result: { winner: 0, fatality, forgiven: false } });
  await hold(page, [400, 540], [{ holds: 'hammer' }, { action: 'hitstun', actionTick: 1 }]); await shot(page, 'solid-hammer-flash');
  await hold(page, [400, 560], [{}, { action: 'boxed' }], end('pacco_regalo')); await shot(page, 'solid-parcel');
  await hold(page, [300, 560], [{}, { action: 'crucified' }], end('in_croce')); await shot(page, 'solid-cross');
  expect(errors).toEqual([]);
});
test('the same two, painted: to put beside them', async ({ page }) => {
  await page.setViewportSize(SIZES.phone); const errors = await enter(page, BABBOS, false);
  expect(await page.locator('canvas').count()).toBe(1);
  for (const look of ['near', 'blow', 'jump']) { await hold(page, ...LOOKS[look]); await shot(page, `solid-painted-${look}`); }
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
  await page.route('**/*.glb', (route) => route.abort()); await page.setViewportSize(SIZES.phone); await enter(page, `${BABBOS},figures=3d`, false);
  expect(await sb(page, () => window.__sb.solid)).toEqual({ ready: false, on: false });
  await hold(page, [395, 565]); await shot(page, 'solid-without');
  expect(await sb(page, () => [...document.querySelectorAll('body > .sheet')].map((c) => c.hidden))).toEqual([true, true]);
});
