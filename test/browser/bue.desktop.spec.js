import { test, expect } from '@playwright/test';
import bue from '../../src/data/characters/bue.js';
import { boot, endMatch, sb, shot } from './helpers.js';

const ready = (page) => page.waitForFunction(() => window.__sb.artReady);
// Puts a scene on the stage and keeps it still: `hitstop` stays as it is given.
const hold = (page, scene) => sb(page, ({ me = {}, foe = {}, hitstop = 10, hazards = [], projectiles = [] }) => {
  const s = window.__sb.state, [f, o] = s.fighters;
  Object.assign(f, { x: 400, y: 0, vx: 0, action: 'idle', moveId: null, moveConnect: null }, me);
  Object.assign(o, { x: 700, y: 0, vx: 0, action: 'idle', moveId: null }, foe);
  Object.assign(s, { hazards, projectiles });
  clearInterval(window.held); s.hitstop = hitstop; window.held = setInterval(() => { s.hitstop = hitstop; }, 4);
}, scene);
const attack = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });

test('Il Bue and Babbo, the computer on both sides, to the end of the match', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,seed=2,p1=bue,p2=babbo,cpu1=parroco');
  await ready(page);
  const from = await sb(page, () => window.__sb.state.tick);
  await page.waitForFunction((t) => window.__sb.state.tick > t + 180, from);
  await shot(page, 'bue-fight');
  await endMatch(page, 0);
  await page.waitForFunction(() => window.__sb.screen === 'result');
  await shot(page, 'bue-result');
  expect(errors).toEqual([]);
});

test('his moves, each held where it is seen best, with the boxes', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=bue,p2=gesu,debug');
  await ready(page);
  for (const [move, tick, x] of [['L2', 9, 500], ['H', 13, 510], ['K2', 14, 510], ['zoccolata', 12, 640], ['incornata', 14, 510], ['incornata', 22, 510], ['aratura', 20, 500], ['fiato', 12, 640]]) {
    await hold(page, { me: attack(move, tick), foe: { x } });
    await page.waitForTimeout(120);
    await shot(page, `bue-${move}-${tick}`);
  }
  // the grab: taken, in his hands, thrown
  const { hitstop } = bue.moves.scornata;
  for (const [name, since] of [['taken', 1], ['held', 8]]) {
    await hold(page, { me: attack('scornata', 7, { moveConnect: 'hit' }), foe: { x: 500, action: 'knockdown', actionTick: 0 }, hitstop: hitstop - since });
    await page.waitForTimeout(120);
    await shot(page, `bue-scornata-${name}`);
  }
  await hold(page, { me: attack('scornata', 15, { moveConnect: 'hit' }), foe: { x: 520, y: 110, action: 'knockdown', actionTick: 8 } });
  await page.waitForTimeout(120);
  await shot(page, 'bue-scornata-thrown');
  expect(errors).toEqual([]);
});

test('the wave and the steam: who stands in a cloud is not seen, the HUD is', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=bue,p2=gesu');
  await ready(page);
  const cloud = (x, life) => ({ owner: 0, move: 'fiato', x, y: 50, w: 130, h: 130, life });
  await hold(page, { me: attack('zoccolata', 24, { x: 250 }), projectiles: [{ owner: 0, move: 'zoccolata', x: 460, y: 0, vx: 9, vy: 0, g: 0, w: 60, h: 26, life: 14 }] });
  await page.waitForTimeout(120);
  await shot(page, 'bue-wave');
  await hold(page, { me: attack('fiato', 20, { x: 250 }), hazards: [cloud(370, 175)] });
  await page.waitForTimeout(120);
  await shot(page, 'bue-steam-blown');
  await hold(page, { me: { x: 300 }, foe: { x: 620 }, hazards: [cloud(300, 100), cloud(620, 100)] });
  await page.waitForTimeout(120);
  await shot(page, 'bue-steam');
  await hold(page, { me: { x: 300 }, foe: { x: 620 }, hazards: [cloud(620, 12)] });
  await page.waitForTimeout(120);
  await shot(page, 'bue-steam-thin');
  expect(errors).toEqual([]);
});

test('a cloud that a blow clears is seen to go', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,p1=gesu,p2=bue');
  await ready(page);
  await sb(page, () => { const { state: s } = window.__sb; s.fighters[0].x = 420; s.fighters[1].x = 800; s.hazards.push({ owner: 1, move: 'fiato', x: 580, y: 50, w: 130, h: 130, life: 160 }); });
  await page.waitForTimeout(120);
  await shot(page, 'bue-steam-whole');
  await page.keyboard.press('KeyK');
  await page.waitForFunction(() => { // five ticks later time stands still for the picture
    const { state: s, log } = window.__sb, e = log.find(({ type }) => type === 'cleared'); if (!e) return false;
    window.goneAt ??= s.tick; if (s.tick < window.goneAt + 5) return false;
    const at = s.tick; Object.defineProperty(s, 'tick', { get: () => at, set() {}, configurable: true, enumerable: true }); s.hitstop = 1e6; return true;
  });
  await page.waitForTimeout(120);
  await shot(page, 'bue-steam-cleared');
  expect(await sb(page, () => window.__sb.state.hazards.length)).toBe(0);
  expect(errors).toEqual([]);
});
