import { test, expect } from '@playwright/test';
import { RULES } from '../../src/sim/constants.js';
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

// A fight that goes on only when it is told: `stand` puts the two somewhere and lets them settle, `see` takes a picture.
async function begin(page, flags, kind) {
  test.setTimeout(240_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install); const { errors } = await boot(page, `${flags},cpu=off,seed=1,touch`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  await sb(page, () => window.__clock.hold()); await sb(page, () => { for (const f of window.__sb.state.fighters) if ('used' in f.carisma) f.carisma.used = true; });
  const stand = async (a, b) => { await sb(page, ([x, y]) => { const { fighters, timer } = window.__sb.state; fighters[0].x = x; fighters[1].x = y; window.__sb.state.timer = Math.max(timer, 2400); }, [a, b]); await go(page, 48); };
  return { errors, stand, see: (name) => shot(page, `rule-${name}-${kind}`) };
}
for (const [kind, flags] of Object.entries(PAIRS)) test(`the new rules, ${kind}`, async ({ page }) => {
  const { errors, stand, see } = await begin(page, flags, kind);
  // the Trasfigurazione: at its beginning, half way, about to be done, done; the blow it is spent on; and another, lost
  await stand(400, 620); await keys(page, 'KeyK', 'KeyM'); await go(page, 12); expect((await look(page)).move).toBe('glory'); await see('glory-1-start'); await go(page, 78); await see('glory-2-half'); await go(page, 84); expect((await look(page)).move).toBe('glory'); await see('glory-3-end');
  await go(page, 8); expect((await look(page)).charged).toBe(1); await see('glory-4-done'); await go(page, 60); await see('glory-5-gold'); await stand(480, 570); const { hp } = await look(page);
  await keys(page, 'KeyK'); for (let i = 0; i < 40 && (await look(page)).hp === hp; i++) await go(page, 1); expect((await look(page)).charged).toBe(0); await go(page, 5); await see('glory-6-spent'); await go(page, 120);
  await stand(400, 620); await keys(page, 'KeyK', 'KeyM'); await go(page, 150); await keys(page, 'KeyJ'); await go(page, 8); expect((await look(page)).charged).toBe(0); await see('glory-7-lost'); await go(page, 60);
  // dizzy: at the beginning, near the end, and who presses
  await stand(480, 570); await sb(page, () => { window.__sb.state.fighters[1].shock = 5000; }); await keys(page, 'KeyJ'); for (let i = 0; i < 120 && (await look(page)).other !== 'dizzy'; i++) await go(page, 1);
  expect((await look(page)).other).toBe('dizzy'); await go(page, 12); await see('dizzy-1-start'); await sb(page, (press) => { window.__sb.state.fighters[1].stun -= press; }, RULES.DIZZY_PRESS); await go(page, 8); await see('dizzy-2-pressed'); await go(page, 70); await see('dizzy-3-end');
  // the chimney: going down, gone, about to come up, up, and out of the soot; in 3D the other one is a Babbo too
  await stand(380, 620); await go(page, 200); await keys(page, 'KeyA', 'KeyL'); for (let i = 0; i < 20 && (await look(page)).move !== 'comignolo'; i++) await go(page, 1); expect((await look(page)).move).toBe('comignolo');
  for (const [name, at] of [['1-down', 4], ['2-gone', 9], ['3-under', 18], ['4-embers', 27], ['5-up', 31], ['6-out', 44]]) { await go(page, at - (await look(page)).at); expect((await look(page)).at).toBe(at); await see(`chimney-${name}`); }
  expect(await sb(page, () => { const [f, o] = window.__sb.state.fighters; return f.x > o.x; })).toBe(true);
  // doubles, here of who has none by himself: the same body on the same bones
  await go(page, 60); await stand(620, 900); await sb(page, () => { window.__sb.state.doubles.push({ owner: 0, dx: -130, life: 250 }, { owner: 0, dx: 130, life: 250 }); }); await go(page, 2); await see('doubles-0-of-babbo');
  await sb(page, () => { window.__sb.state.fighters[0].status.charged = 1; }); await go(page, 20); await see('doubles-0-one-of-gold'); // the gold is on the true one alone
  expect(errors).toEqual([]);
});

for (const [who, key, last] of [['gesu', 'KeyJ', 'L7'], ['asinello', 'KeyN', 'K1h']]) test(`the new rules, the Raffica of ${who}`, async ({ page }) => {
  const { errors, stand, see } = await begin(page, `p1=${who},p2=babbo`, 'painted'), seen = [];
  await stand(480, 570); for (let i = 0; i < 160 && seen.at(-1) !== last; i++) {
    if (i % 8 === 0) await keys(page, key); await go(page, 1);
    const { move, connect } = await sb(page, () => { const [f] = window.__sb.state.fighters; return { move: f.moveId, connect: f.moveConnect }; }); if (move && connect === 'hit' && seen.at(-1) !== move) { seen.push(move); await see(`raffica-${who}-${seen.length}`); }
  }
  expect(seen.at(-1)).toBe(last); await go(page, 14); await see(`raffica-${who}-end`); expect(errors).toEqual([]);
});
test('the new rules, the Moltiplicazione', async ({ page }) => {
  const { errors, stand, see } = await begin(page, 'p1=gesu,p2=babbo', 'painted'), doubles = () => sb(page, () => window.__sb.state.doubles.length);
  await stand(480, 1000); await keys(page, 'KeyA', 'KeyL'); for (let i = 0; i < 30 && !(await doubles()); i++) await go(page, 1); expect(await doubles()).toBe(2); await see('doubles-1-flash'); await go(page, 5); await see('doubles-2-out'); await go(page, 24); await see('doubles-3-three');
  await keys(page, 'KeyK'); await go(page, 8); await see('doubles-4-strike'); await go(page, 40);
  // the other one strikes the nearest of them, which is a double: he is put before it
  await sb(page, () => { const { fighters: [f, o], doubles: all } = window.__sb.state, x = Math.max(...all.map((d) => f.x + d.dx)); o.x = Math.max(x, f.x) + 95; }); await go(page, 2); await sb(page, () => { window.__sb.state.fighters[1].buf.light = 8; }); for (let i = 0; i < 20 && (await doubles()) === 2; i++) await go(page, 1);
  await go(page, 8); await see('doubles-5-loaves'); await go(page, 22); await see('doubles-6-fallen');
  // the moment of a super, of who has the gold and his doubles beside him
  await stand(480, 760); await sb(page, (all) => { const { fighters: [f], doubles } = window.__sb.state; f.status.charged = 1; f.meter = all; doubles.splice(0, 9, { owner: 0, dx: -105, life: 200 }, { owner: 0, dx: 105, life: 200 }); }, RULES.METER_MAX); await go(page, 2);
  await keys(page, 'KeyB'); await go(page, 12); expect((await look(page)).move).toBe('cacciata'); await see('doubles-7-super'); await go(page, 36); await see('doubles-8-super-goes'); expect(errors).toEqual([]);
});
