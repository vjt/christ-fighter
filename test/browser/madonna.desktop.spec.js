import { test, expect } from '@playwright/test';
import madonna from '../../src/data/characters/madonna.js';
import { boot, endMatch, sb, shot } from './helpers.js';

const ready = (page) => page.waitForFunction(() => window.__sb.artReady);
// Puts a scene on the stage and keeps it still: `hitstop` stays as it is given.
const hold = async (page, scene) => {
  await sb(page, ({ me = {}, foe = {}, hitstop = 10, projectiles = [] }) => {
    const s = window.__sb.state, [f, o] = s.fighters;
    Object.assign(f, { x: 400, y: 0, vx: 0, action: 'idle', moveId: null, moveConnect: null, crouching: false }, me);
    Object.assign(o, { x: 700, y: 0, vx: 0, action: 'idle', moveId: null }, foe);
    Object.assign(s, { projectiles });
    clearInterval(window.held); s.hitstop = hitstop; window.held = setInterval(() => { s.hitstop = hitstop; }, 4);
  }, scene);
  await page.waitForTimeout(150);
};
const attack = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const key = (id) => madonna.moves[id].startup;
const coils = (since) => ({ me: attack('spire', key('spire'), { moveConnect: 'hit' }), foe: { x: 520, action: 'knockdown', actionTick: 0 }, hitstop: madonna.moves.spire.hitstop - since });

test('La Madonna and Babbo, the computer on both sides, to the end of the match', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,seed=2,p1=madonna,p2=babbo,cpu1=parroco');
  await ready(page);
  const from = await sb(page, () => window.__sb.state.tick);
  await page.waitForFunction((t) => window.__sb.state.tick > t + 180, from);
  await shot(page, 'madonna-fight');
  await endMatch(page, 0);
  await page.waitForFunction(() => window.__sb.screen === 'result');
  await shot(page, 'madonna-result');
  expect(errors).toEqual([]);
});

test('her moves, each held where it is seen best, with the boxes', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=madonna,p2=gesu,debug');
  await ready(page);
  for (const [move, x] of [['L3', 510], ['H', 510], ['K1', 540], ['K2', 580], ['cH', 580], ['cK', 540], ['cU', 490], ['sputo', 700], ['strisciata', 500], ['coda', 520], ['peccato', 600]]) {
    await hold(page, { me: attack(move, key(move)), foe: { x } });
    await shot(page, `madonna-${move}`);
  }
  for (const [move, y] of [['jL', 60], ['jH', 60]]) {
    await hold(page, { me: attack(move, key(move), { y }), foe: { x: 500 } });
    await shot(page, `madonna-${move}`);
  }
  for (const [name, since] of [['taken', 1], ['held', 9]]) { await hold(page, coils(since)); await shot(page, `madonna-spire-${name}`); }
  expect(errors).toEqual([]);
});

test('the three poses of the serpent that went wrong at first, enlarged', async ({ page }) => {
  await page.setViewportSize({ width: 2400, height: 1350 });
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=madonna,p2=babbo');
  await ready(page);
  for (const [name, scene] of [['crouch', { me: { action: 'crouch', crouching: true, x: 480 }, foe: { x: 760 } }], ['squeeze', coils(9)], ['tailWhip', { me: attack('K2', key('K2')), foe: { x: 600 } }], ['idle', { me: { x: 480 } }]]) {
    await hold(page, scene);
    await shot(page, `madonna-large-${name}`);
  }
  expect(errors).toEqual([]);
});

test('venom: the drop that flies, and Babbo poisoned, on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=madonna,p2=babbo');
  await ready(page);
  await hold(page, { me: attack('sputo', key('sputo') + 6, { x: 250 }), projectiles: [{ owner: 0, move: 'sputo', x: 480, y: 148, vx: 9, vy: 0, g: 0, w: 28, h: 18, life: 60 }] });
  await shot(page, 'madonna-spit-568');
  await sb(page, () => { clearInterval(window.held); const s = window.__sb.state; s.hitstop = 0; s.projectiles = []; Object.assign(s.fighters[0], { action: 'idle', moveId: null }); s.fighters[1].status.poison = 300; });
  await page.waitForFunction(() => window.__sb.state.fighters[1].status.poison < 230);
  await shot(page, 'madonna-poison-568');
  expect(errors).toEqual([]);
});
