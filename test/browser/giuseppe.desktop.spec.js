import { test, expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';

const ready = (page) => page.waitForFunction(() => window.__sb.artReady);
const hold = (page) => sb(page, () => { window.__sb.state.hitstop = 600; }); // the scene stands still

test('Giuseppe and Babbo, the computer on both sides, to the end of the match', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,seed=2,p1=giuseppe,p2=babbo,cpu1=parroco');
  await ready(page);
  const from = await sb(page, () => window.__sb.state.tick);
  await page.waitForFunction((t) => window.__sb.state.tick > t + 180, from);
  await shot(page, 'giuseppe-fight');
  await sb(page, () => {
    const s = window.__sb.state;
    s.phase = 'matchEnd'; s.phaseTicks = 119; s.result = { winner: 0, fatality: null, forgiven: false };
  });
  await page.waitForFunction(() => window.__sb.screen === 'result');
  expect(errors).toEqual([]);
});

test('his tools: the nail on the floor, the hammer in the air and in the hand, the plane, the saw', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=giuseppe,p2=gesu');
  await ready(page);
  const at = (x0, x1) => sb(page, ([a, b]) => { const s = window.__sb.state; s.fighters[0].x = a; s.fighters[1].x = b; }, [x0, x1]);
  await at(250, 760);
  await page.keyboard.down('KeyA'); await page.keyboard.press('KeyL'); await page.keyboard.up('KeyA');
  await page.waitForFunction(() => window.__sb.state.fighters[0].moveId === 'chiodo' && window.__sb.state.hazards.length === 1);
  await hold(page); await page.waitForTimeout(100); await shot(page, 'giuseppe-chiodo');
  await sb(page, () => { window.__sb.state.hitstop = 0; });
  await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'idle');
  await at(200, 760); // off his nail, or it is behind his foot
  await page.keyboard.press('KeyL');
  await page.waitForFunction(() => window.__sb.state.projectiles.length === 1 && window.__sb.state.projectiles[0].vy <= 1);
  await hold(page); await page.waitForTimeout(100); await shot(page, 'giuseppe-martello');

  // each of the others in its active ticks, on Gesù
  for (const [move, tick] of [['H', 14], ['cU', 10], ['pialla', 13], ['sega', 9]]) {
    await sb(page, ([id, actionTick]) => {
      const s = window.__sb.state, [f, o] = s.fighters;
      s.projectiles = []; s.hazards = [];
      Object.assign(f, { x: 400, y: 0, vx: 0, action: 'attack', moveId: id, actionTick });
      Object.assign(o, { x: 540, action: 'idle' });
      s.hitstop = 600;
    }, [move, tick]);
    await page.waitForTimeout(150);
    await shot(page, `giuseppe-${move}`);
  }
  expect(errors).toEqual([]);
});
