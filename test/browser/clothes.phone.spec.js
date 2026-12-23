import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { CLOTHES } from '../../src/data/clothes.js';
import { boot, press, sb, shot } from './helpers.js';

// The four sets of clothes of each of the six (src/data/dyes.js), to be looked at.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const IDS = Object.keys(CLOTHES), W = 1280, H = 720, CUT = { y: 215, h: 505 };

// All four of one of them side by side, by the light of a place: one picture for each fighter and place. Made as the game makes them, but for how many they are.
for (const place of ['stable', 'pole', 'golgotha', 'grotto', 'workshop']) test(`the twenty-four at the ${place}`, async ({ page }) => {
  test.setTimeout(240_000); const { errors } = await boot(page, 'seed=1');
  for (const id of IDS) {
    const url = await sb(page, async ({ id, place, W, H, CUT }) => {
      for (const P of [Number, Object]) Object.defineProperty(P.prototype, 'toArray', { configurable: true, value() { throw new Error(`GUILTY ${P.name} ${String(this)} ${JSON.stringify(this)?.slice(0, 300)} ${Object.keys(this)}`); } });
      const at = (p) => import(new URL(`src/${p}.js`, document.baseURI).href);
      const [{ createScene, loadFile, loadModel, whereIn }, { MODELS, urlOf, whereOf }, { castOf }, { createMotion }, { createMatch }, { STAGE }, { getChar }, { createStage }, { createCamera }, { computeView }, { DYES }, { default: here }] = await Promise.all(
        ['render/figures/solid/scene', 'render/figures/solid/models/index', 'render/figures/cast', 'render/motion', 'sim/match', 'sim/constants', 'data/roster', 'render/arenas/stage', 'render/camera', 'render/view', 'data/dyes', `render/arenas/${place}`].map(at));
      const mine = window.mine ??= {}; // the stage and the scene are of all six
      if (!mine.scene) {
        const calm = () => true; mine.camera = createCamera({ calm }); mine.stage = createStage({ calm, camera: mine.camera }); mine.canvas = document.createElement('canvas'); mine.scene = createScene(mine.canvas); mine.stage.enter(here); while (!mine.stage.ready) await new Promise((go) => { setTimeout(go, 50); });
        mine.camera.resize(W, H, 0); mine.view = computeView(W, H); mine.stage.resize(W, H, 1, mine.view); mine.scene.resize(W, H, 1);
      }
      const { scene, stage, camera } = mine, model = await loadModel(urlOf(id)), where = await whereIn(await loadFile(whereOf(id)), model), state = createMatch({ chars: [id, id], seed: 1 }), motion = createMotion(), char = getChar(id);
      const who = [0, 1, 2, 3].map((k) => ({ ...state.fighters[0], x: 165 + 210 * k })), cast = castOf(state, who, who.map((f) => motion.pose(state, f, char, { win: false })));
      scene.stand(cast.map((one, k) => ({ model, look: MODELS[id], char, colours: DYES[id][k], where: k ? where : null }))); cast.forEach((one, i) => { for (let n = 0; n < 60; n++) scene.act(i, one, 1); });
      const view = camera.follow(state, state.fighters), out = document.createElement('canvas'), whole = document.createElement('canvas'); Object.assign(whole, { width: W, height: H }); Object.assign(out, { width: W, height: CUT.h });
      const g = whole.getContext('2d'); stage.draw(g, view, state); const lamps = stage.lamps(); scene.light(lamps.of);
      scene.draw({ view: { ...view, floor: STAGE.FLOOR_Y }, w: W, h: H, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: (W / 2 - view.offX) / view.scale, shown: 4 });
      g.drawImage(mine.canvas, 0, 0); stage.front?.(g, view);
      out.getContext('2d').drawImage(whole, 0, -CUT.y); return out.toDataURL('image/png');
    }, { id, place, W, H, CUT });
    fs.mkdirSync('test-results/screens', { recursive: true }); fs.writeFileSync(`test-results/screens/clothes-${place}-${id}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  expect(errors).toEqual([]);
});

// In a match as it is played: each in the set that is the farthest from his own, in a move of his, against another; and what of his clothes is not on him, as what he throws.
const WITH = {
  babbo: ['tormenta', 1, 'gesu', 14], gesu: ['ascensione', 1, 'giuseppe', 10], giuseppe: ['sega', 2, 'madonna', 12], asinello: ['impennata', 2, 'babbo', 9], bue: ['incornata', 1, 'asinello', 22], madonna: ['peccato', 1, 'bue', 40],
};
for (const [id, [move, set, foe, tick]] of Object.entries(WITH)) test(`a move in other clothes, ${id}`, async ({ page }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: 844, height: 390 });
  const asked = []; page.on('request', (r) => { if (r.url().includes('assets/clothes/')) asked.push(r.url().split('/').at(-1)); });
  const { errors } = await boot(page, `p1=${id},p2=${foe},clothes=${set},cpu=off,seed=1,touch,figures=3d`); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 40_000 });
  expect(await sb(page, () => window.__sb.solid.on)).toBe(true); expect(asked, 'who came as he is asks for nothing').toEqual([`${id}.webp`]);
  await shot(page, `clothes-stand-${id}`);
  await sb(page, ({ move, tick }) => {
    const { state } = window.__sb, [f, o] = state.fighters; o.x = f.x + 150; Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null, meter: 1000 });
    window.held = setInterval(() => { if (f.actionTick >= tick || (f.moveId !== move && state.tick > 0)) { state.hitstop = 1000; } }, 1);
  }, { move, tick });
  await page.waitForFunction(() => window.__sb.state.hitstop > 500, null, { timeout: 20_000 }); await page.waitForTimeout(400); await shot(page, `clothes-move-${id}`);
  expect(errors).toEqual([]);
});
