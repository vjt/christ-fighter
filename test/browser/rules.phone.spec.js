import { test, expect } from '@playwright/test';
import { boot, press, sb, shot } from './helpers.js';

// What the rules of 2026-12 look like: La Trasfigurazione and Stordimento, painted and in 3D. The page is not left to its own clock: the game goes on as many ticks as it is told, and stands still to be looked at.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const PAIRS = { painted: 'p1=babbo,p2=gesu', '3d': 'p1=babbo,p2=babbo,figures=3d' }, MOST = 12; // ticks in one step: the game takes no more than a quarter of a second at a time

function install() { // in the page, before anything else: the frames come when they are asked for
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); return window.__sb.state.tick; } };
}
async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
const keys = async (page, ...all) => { for (const k of all) await page.keyboard.down(k); for (const k of all) await page.keyboard.up(k); };
const look = (page) => sb(page, () => { const [f, o] = window.__sb.state.fighters; return { move: f.moveId, at: f.actionTick, charged: f.status.charged, other: o.action, hp: o.hp }; });

for (const [kind, flags] of Object.entries(PAIRS)) test(`the new rules, ${kind}`, async ({ page }) => {
  test.setTimeout(240_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install); const { errors } = await boot(page, `${flags},cpu=off,seed=1,touch`);
  await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  await sb(page, () => window.__clock.hold()); await sb(page, () => { window.__sb.state.fighters[1].carisma.used = true; });
  const stand = async (a, b) => { await sb(page, ([x, y]) => { const { fighters, timer } = window.__sb.state; fighters[0].x = x; fighters[1].x = y; window.__sb.state.timer = Math.max(timer, 2400); }, [a, b]); await go(page, 48); };
  const see = async (name) => shot(page, `rule-${name}-${kind}`);
  // the Trasfigurazione: at its beginning, half way, about to be done, done; the blow it is spent on; and another, lost
  await stand(400, 620); await keys(page, 'KeyK', 'KeyM'); await go(page, 12); expect((await look(page)).move).toBe('glory'); await see('glory-1-start'); await go(page, 78); await see('glory-2-half'); await go(page, 84); expect((await look(page)).move).toBe('glory'); await see('glory-3-end');
  await go(page, 8); expect((await look(page)).charged).toBe(1); await see('glory-4-done'); await go(page, 60); await see('glory-5-gold'); await stand(480, 570); const { hp } = await look(page);
  await keys(page, 'KeyK'); for (let i = 0; i < 40 && (await look(page)).hp === hp; i++) await go(page, 1); expect((await look(page)).charged).toBe(0); await go(page, 5); await see('glory-6-spent'); await go(page, 120);
  await stand(400, 620); await keys(page, 'KeyK', 'KeyM'); await go(page, 150); await keys(page, 'KeyJ'); await go(page, 8); expect((await look(page)).charged).toBe(0); await see('glory-7-lost'); await go(page, 60);
  // dizzy: at the beginning, near the end, and who presses
  await stand(480, 570); await sb(page, () => { window.__sb.state.fighters[1].shock = 5000; }); await keys(page, 'KeyJ'); for (let i = 0; i < 120 && (await look(page)).other !== 'dizzy'; i++) await go(page, 1);
  expect((await look(page)).other).toBe('dizzy'); await go(page, 12); await see('dizzy-1-start'); await sb(page, () => { window.__sb.state.fighters[1].buf.light = 9; }); await go(page, 8); await see('dizzy-2-pressed'); await go(page, 70); await see('dizzy-3-end');
  // the chimney: going down, gone, about to come up, up, and out of the soot; in 3D the other one is a Babbo too
  await stand(380, 620); await go(page, 200); await keys(page, 'KeyA', 'KeyL'); for (let i = 0; i < 20 && (await look(page)).move !== 'comignolo'; i++) await go(page, 1); expect((await look(page)).move).toBe('comignolo');
  for (const [name, at] of [['1-down', 4], ['2-gone', 9], ['3-under', 18], ['4-embers', 27], ['5-up', 31], ['6-out', 44]]) { await go(page, at - (await look(page)).at); expect((await look(page)).at).toBe(at); await see(`chimney-${name}`); }
  expect(await sb(page, () => { const [f, o] = window.__sb.state.fighters; return f.x > o.x; })).toBe(true);
  expect(errors).toEqual([]);
});
