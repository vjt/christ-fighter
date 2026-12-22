import { test, expect } from '@playwright/test';
import { boot, sb, shot, touchDriver } from './helpers.js';

// The throw as it is played: a thumb on the spot between the two quick buttons, and the game held still on the tick that is to be seen. Painted and in 3D, on both sides.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const PAIRS = [['babbo', 'gesu'], ['gesu', 'babbo'], ['asinello', 'giuseppe'], ['madonna', 'bue']];

// The game stops on the first frame that `when` (an expression on the state `s`) is true on, and stays there.
const stopAt = (page, when) => page.waitForFunction(`(({ state: s }) => (${when}) && (s.hitstop += 1000))(window.__sb)`, null, { timeout: 30_000 });
async function near(page, sides) {
  await page.evaluate((sides) => { const { state: s } = window.__sb; s.hitstop = 0; s.timer = 3600; s.fighters.forEach((f, i) => Object.assign(f, { x: 480 + (i ? 48 : -48) * sides, y: 0, vx: 0, vy: 0, facing: (i ? -1 : 1) * sides, action: 'idle', actionTick: 0, moveId: null, moveConnect: null, hp: 700, invuln: 0 })); }, sides);
  await page.waitForTimeout(300);
}
for (const [kind, pairs] of [['painted', PAIRS], ['3d', [['babbo', 'babbo']]]]) for (const [a, b] of pairs) test(`the throw, ${kind}: ${a} on ${b}`, async ({ page }) => {
  test.setTimeout(180_000); await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${kind === '3d' ? ',figures=3d' : ''}`);
  await page.waitForFunction(() => window.__sb.artReady); for (const name of ['TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!']) await page.getByRole('button', { name }).click();
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  const spot = await sb(page, () => window.__sb.layout.buttons.both), finger = touchDriver(page), name = `throw-${kind}-${a}`;
  for (const [side, sides] of [['left', 1], ['right', -1]]) {
    const start = async (when) => { await near(page, sides); const stopped = stopAt(page, when); await finger.tap(spot.cx, spot.cy); await stopped; await page.waitForTimeout(400); };
    await start("s.fighters[1].action === 'held' && (s.fighters[1].actionTick = 8)"); // a slow machine plays many ticks in a frame, and the hold has ten
    await shot(page, `${name}-taken-${side}`);
    if (side === 'left') { // he gets free
      await sb(page, () => { const { state: s } = window.__sb, { buf } = s.fighters[1]; Object.assign(buf, { light: 8, lowLight: 8, lightAt: s.tick, lowLightAt: s.tick }); s.hitstop = 0; });
      await stopAt(page, "s.fighters[1].action === 'idle' && Math.abs(s.fighters[0].x - s.fighters[1].x) > 140"); await page.waitForTimeout(200); await shot(page, `${name}-free`); expect(await sb(page, () => window.__sb.state.fighters[1].hp)).toBe(700);
    }
    await start("s.fighters[1].action === 'knockdown' && s.fighters[1].y > 25"); await shot(page, `${name}-landed-${side}`); expect(await sb(page, () => window.__sb.state.fighters[1].hp)).toBeLessThan(700);
  }
  expect(errors).toEqual([]);
});
