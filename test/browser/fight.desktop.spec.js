import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';

const f = (page, i, key) => sb(page, ([i, key]) => window.__sb.state.fighters[i][key], [i, key]);
const ticks = (page) => sb(page, () => window.__sb.stats.ticks);

async function waitTicks(page, n) {
  const t0 = await ticks(page);
  await page.waitForFunction((t) => window.__sb.stats.ticks >= t, t0 + n);
}

async function walkUntilGap(page, gap) {
  await page.keyboard.down('KeyD');
  await page.waitForFunction((g) => {
    const [a, b] = window.__sb.state.fighters;
    return b.x - a.x <= g;
  }, gap);
  await page.keyboard.up('KeyD');
}

test('walk, hit, KO', async ({ page }) => {
  const { errors } = await boot(page);

  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => window.__sb.state.fighters[0].x > 380);
  await page.keyboard.up('KeyD');
  await waitTicks(page, 3);
  const x1 = await f(page, 0, 'x');
  await waitTicks(page, 20);
  expect(await f(page, 0, 'x')).toBe(x1);

  await walkUntilGap(page, 100);
  const full = await sb(page, () => window.__sb.state.fighters[1].hp);
  await page.keyboard.press('KeyJ');
  await page.waitForFunction((hp) => window.__sb.state.fighters[1].hp < hp, full);
  await shot(page, 'fight');

  await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'idle');
  await sb(page, () => { window.__sb.state.fighters[1].hp = 20; window.__sb.state.fighters[1].carisma.used = true; }); // no Resurrezione here
  await walkUntilGap(page, 100);
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(() => window.__sb.state.phase === 'ko');
  await shot(page, 'ko');
  await page.waitForFunction(() => window.__sb.state.fighters[1].action === 'down');
  await waitTicks(page, 10);
  await shot(page, 'ko-down');
  await page.waitForFunction(() => window.__sb.state.round === 2);
  await shot(page, 'round2');

  expect(errors).toEqual([]);
});

test('the flash of a hit on Babbo Natale, bare belly and all', async ({ page }) => {
  const { errors } = await boot(page);
  await page.waitForFunction(() => window.__sb.artReady);
  await sb(page, () => { // held in the first tick of the blow
    const { state } = window.__sb;
    Object.assign(state.fighters[0], { action: 'hitstun', actionTick: 0, stun: 16 });
    state.hitstop = 600;
  });
  await waitTicks(page, 10);
  await shot(page, 'hit-babbo');
  expect(errors).toEqual([]);
});

test('depth: the planes, the light and the shadows at both ends of the stage', async ({ page }) => {
  const { errors } = await boot(page);
  await page.waitForFunction(() => window.__sb.artReady);
  for (const [name, a, b] of [['left', 90, 230], ['right', 730, 870]]) {
    await sb(page, ([a, b]) => { const [p, q] = window.__sb.state.fighters; p.x = a; q.x = b; }, [a, b]);
    await waitTicks(page, 60);
    await shot(page, `depth-${name}`);
  }
  await page.keyboard.press('KeyW');
  await page.waitForFunction(() => window.__sb.state.fighters[0].y > 60);
  await shot(page, 'depth-jump');
  expect(errors).toEqual([]);
});
