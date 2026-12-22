import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';

// The stage and its camera, painted and in 3D, on a phone and on a large sharp screen. It says how it looks, not how fast it is: there is no graphics card here.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 2 });
const SIZES = { 844: { width: 844, height: 390 }, 1920: { width: 1920, height: 1080 } };
const LOOKS = { limit: [[225, 1375]], jump: [[620, 960], [{ action: 'jump', y: 153, vy: 0 }, {}]], near: [[715, 885]], 'corner-left': [[50, 190]], 'corner-right': [[1410, 1550]] };

for (const [size, viewport] of Object.entries(SIZES)) for (const [kind, flags] of [['painted', 'p1=babbo,p2=gesu'], ['3d', 'p1=babbo,p2=babbo,figures=3d']]) {
  test(`the stage, ${size}, ${kind}`, async ({ page }) => {
    test.setTimeout(240_000); await page.setViewportSize(viewport); const { errors } = await boot(page, `${flags},cpu=off,seed=1${size === '844' ? ',touch' : ''}`);
    await page.waitForFunction(() => window.__sb.artReady); for (const name of ['TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!']) await page.getByRole('button', { name }).click();
    await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 90_000 });
    if (kind === '3d') expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
    for (const [look, [x, poses = [{}, {}]]] of Object.entries(LOOKS)) {
      if (size === '1920' && !['limit', 'jump'].includes(look)) continue;
      await page.evaluate(([x, poses]) => {
        clearInterval(window.held); const { state } = window.__sb;
        const set = () => { state.hitstop = 1000; state.fighters.forEach((f, i) => Object.assign(f, { x: x[i], y: 0, vx: 0, vy: 0, facing: i ? -1 : 1, action: 'idle', actionTick: 0, moveId: null }, poses[i])); };
        set(); window.held = setInterval(set, 4);
      }, [x, poses]);
      const tick = await sb(page, () => window.__sb.state.tick); await page.waitForFunction((t) => window.__sb.state.tick > t + 60, tick, { timeout: 90_000 }); // the camera gets there, beard and coat hang still
      const { sight, view } = await sb(page, () => ({ sight: window.__sb.sight, view: window.__sb.hudMetrics }));
      for (const at of x) { const on = sight.offX + at * sight.scale; expect(on).toBeGreaterThan(20); expect(on).toBeLessThan(viewport.width - 20); }
      expect(sight.zoom).toBeCloseTo(look === 'limit' ? 0.75 : 1, 1); expect(view.barHeightPx).toBeGreaterThan(5);
      await shot(page, `stage-${look}-${size}-${kind}`);
    }
    expect(errors).toEqual([]);
  });
}

// The top of the real jump of each of the six: under the bars.
test('the jumps', async ({ page }) => {
  test.setTimeout(180_000); await page.setViewportSize(SIZES[844]);
  for (const [id, y] of Object.entries({ babbo: 153, gesu: 171, giuseppe: 153, asinello: 190, bue: 136, madonna: 105 })) {
    await page.goto('about:blank'); const { errors } = await boot(page, `autostart,p1=${id},p2=babbo,cpu=off,seed=1,touch`); await page.waitForFunction(() => window.__sb.artReady);
    await page.evaluate((y) => { const { state } = window.__sb, [f, o] = state.fighters; clearInterval(window.held); const set = () => { state.hitstop = 1000; Object.assign(f, { x: 700, y, vy: 0, vx: 0, action: 'jump' }); Object.assign(o, { x: 900, y: 0, action: 'idle' }); }; set(); window.held = setInterval(set, 4); }, y);
    await page.waitForTimeout(700); await shot(page, `stage-top-${id}`); expect(errors).toEqual([]);
  }
});
