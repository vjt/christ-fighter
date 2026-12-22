import { test, expect } from '@playwright/test';
import asinello from '../../src/data/characters/asinello.js';
import { boot, endMatch, sb, shot } from './helpers.js';

const ready = (page) => page.waitForFunction(() => window.__sb.artReady);

test('L’Asinello and Babbo, the computer on both sides, to the end of the match', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,seed=2,p1=asinello,p2=babbo,cpu1=parroco');
  await ready(page);
  const from = await sb(page, () => window.__sb.state.tick);
  await page.waitForFunction((t) => window.__sb.state.tick > t + 180, from);
  await shot(page, 'asinello-fight');
  await endMatch(page, 0);
  await page.waitForFunction(() => window.__sb.screen === 'result');
  await shot(page, 'asinello-result');
  expect(errors).toEqual([]);
});

test('his moves, each held where it is seen best, with the boxes', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=asinello,p2=gesu,debug');
  await ready(page);
  // [move, tick, where Gesù stands]
  for (const [move, tick, x] of [['L4', 6, 500], ['K2', 8, 520], ['doppio', 5, 520], ['doppio', 9, 520], ['rotolata', 8, 470], ['rotolata', 12, 420],
    ['impennata', 5, 470], ['ihoh', 14, 540], ['raglio', 8, 560]]) {
    const { startup } = asinello.moves[move];
    // the first active tick first, for what a move sets off then: the bray
    for (const actionTick of tick === startup ? [tick] : [startup, tick]) {
      await sb(page, ([moveId, at, stand]) => {
        const s = window.__sb.state, [f, o] = s.fighters;
        Object.assign(f, { x: 400, y: 0, vx: 0, action: 'attack', moveId, actionTick: at });
        Object.assign(o, { x: stand, action: 'idle' });
        s.hitstop = 600; // the scene stands still
      }, [move, actionTick, x]);
      await page.waitForTimeout(100);
    }
    await shot(page, `asinello-${move}-${tick}`);
  }
  expect(errors).toEqual([]);
});
