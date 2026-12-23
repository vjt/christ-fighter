import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, press, sb, shot } from './helpers.js';

// The four sets of clothes of each of the six (src/render/dyes.js), to be looked at.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const IDS = ROSTER_ORDER, W = 1280, H = 720, CUT = { y: 215, h: 505 };

// All four of one of them side by side, by the light of a place: one picture for each fighter and place. Made as the game makes them, but for how many they are.
for (const place of ['stable', 'pole', 'golgotha', 'grotto', 'workshop']) test(`the twenty-four at the ${place}`, async ({ page }) => {
  test.setTimeout(240_000); const { errors } = await boot(page, 'seed=1');
  for (const id of IDS) {
    const url = await sb(page, async ({ id, place, W, H, CUT }) => {
      const at = (p) => import(new URL(`src/${p}.js`, document.baseURI).href);
      const [{ createScene, loadFile, loadModel, whereIn }, { MODELS, urlOf, whereOf }, { castOf }, { createMotion }, { createMatch }, { STAGE }, { getChar }, { createStage }, { createCamera }, { computeView }, { DYES }, { default: here }] = await Promise.all(
        ['render/figures/solid/scene', 'render/figures/solid/models/index', 'render/figures/cast', 'render/motion', 'sim/match', 'sim/constants', 'data/roster', 'render/arenas/stage', 'render/camera', 'render/view', 'render/dyes', `render/arenas/${place}`].map(at));
      const mine = window.mine ??= {}; // the stage and the scene are of all six
      if (!mine.scene) {
        const calm = () => true; mine.camera = createCamera({ calm }); mine.stage = createStage({ calm, camera: mine.camera }); mine.canvas = document.createElement('canvas'); mine.scene = createScene(mine.canvas); mine.stage.enter(here); while (!mine.stage.ready) await new Promise((go) => { setTimeout(go, 50); });
        mine.camera.resize(W, H); mine.view = computeView(W, H); mine.stage.resize(W, H, 1, mine.view); mine.scene.resize(W, H, 1);
      }
      const { scene, stage, camera } = mine, model = await loadModel(urlOf(id)), where = await whereIn(await loadFile(whereOf(id)), model), state = createMatch({ chars: [id, id], seed: 1 }), motion = createMotion(), char = getChar(id);
      const view = camera.follow(state), who = [0, 1, 2, 3].map((k) => ({ ...state.fighters[0], x: (W / 2 - view.offX) / view.scale + 210 * (k - 1.5) })), cast = castOf(state, who, who.map((f) => motion.pose(state, f, char, { win: false })));
      scene.stand(cast.map((one, k) => ({ model, look: MODELS[id], char, colours: DYES[id][k], where: k ? where : null }))); cast.forEach((one, i) => { for (let n = 0; n < 60; n++) scene.act(i, one, 1); });
      const out = document.createElement('canvas'), whole = document.createElement('canvas'); Object.assign(whole, { width: W, height: H }); Object.assign(out, { width: W, height: CUT.h });
      const g = whole.getContext('2d'); stage.draw(g, view, state); const lamps = stage.lamps(); scene.light(lamps.of);
      scene.draw({ view: { ...view, floor: STAGE.FLOOR_Y }, w: W, h: H, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: (W / 2 - view.offX) / view.scale, shown: 4 });
      g.drawImage(mine.canvas, 0, 0); stage.front?.(g, view);
      out.getContext('2d').drawImage(whole, 0, -CUT.y); return out.toDataURL('image/png');
    }, { id, place, W, H, CUT });
    fs.mkdirSync('test-results/screens', { recursive: true }); fs.writeFileSync(`test-results/screens/clothes-${place}-${id}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  expect(errors).toEqual([]);
});

// The same, painted, which is what a phone without WebGL 2 shows: his four, and under them the coils of la Madonna, which are pictures of her tail.
test('the twenty-four, painted', async ({ page }) => {
  test.setTimeout(120_000); const { errors } = await boot(page, 'seed=1,figures=painted');
  const url = await sb(page, async ({ IDS }) => {
    const at = (p) => import(new URL(`src/${p}.js`, document.baseURI).href), [{ createArt }, { createPainted }, { castOf }, { createMotion }, { createMatch }, { STAGE }, { getChar }, { tailOf }, { loadPicture, isHere }, { wear }] = await Promise.all(
      ['render/skin-cutout', 'render/figures/painted', 'render/figures/cast', 'render/motion', 'sim/match', 'sim/constants', 'data/roster', 'render/supers', 'render/picture', 'render/palette'].map(at));
    const out = document.createElement('canvas'), g = Object.assign(out, { width: 1280, height: 1000 }).getContext('2d'), until = async (is) => { while (!is()) await new Promise((go) => { setTimeout(go, 20); }); }; g.fillStyle = '#3a4664'; g.fillRect(0, 0, 1280, 1000);
    for (const [n, id] of IDS.entries()) {
      const art = createArt(), painted = createPainted({ calm: () => true, art }), motion = createMotion(), state = createMatch({ chars: [id, id], seed: 1 }), pose = motion.pose(state, state.fighters[0], getChar(id), { win: false }), pairs = [[id, id], [id, id]];
      art.draws(pairs, true, [[0, 1], [2, 3]]); await until(() => art.has([id, id], [0, 1]) && art.has([id, id], [2, 3]));
      for (let k = 0; k < 4; k++) {
        const view = { scale: 1.3, offX: 80 + (n % 2) * 640 + 150 * k - 1.3 * 400, offY: 300 + Math.floor(n / 2) * 270 - 1.3 * STAGE.FLOOR_Y };
        painted.draw(g, view, [{ ...castOf(state, [{ ...state.fighters[0], x: 400 }], [pose])[0], set: k }], [{ x: 500, y: 200 }], state);
      }
    }
    for (const [n, [file, wide]] of [['supers/coil'], ['supers/coil-3d'], ['finishers/conversione', 604], ['finishers/conversione-3d', 604]].entries()) {
      const img = loadPicture(`assets/${file}.webp`); await until(() => isHere(img));
      for (let set = 0; set < 4; set++) { const hers = createMatch({ chars: ['madonna', 'babbo'], seed: 1 }), tail = () => tailOf(img, hers, 0, wide); wear(hers, [set, 0]); await until(() => !set || tail() !== img); const cv = tail(), k = 0.45; g.drawImage(cv, [0, 330, 0, 640][n] + (n < 2 ? 80 * set : 155 * set), n < 2 ? 850 : 930, img.naturalWidth * (n < 2 ? k : 0.2), img.naturalHeight * (n < 2 ? k : 0.2)); }
    }
    return out.toDataURL('image/png');
  }, { IDS });
  fs.mkdirSync('test-results/screens', { recursive: true }); fs.writeFileSync('test-results/screens/clothes-painted.png', Buffer.from(url.split(',')[1], 'base64')); expect(errors).toEqual([]);
});

// What it costs, each fighter: bytes and time of his model and of the picture of his parts, what that is on the chip, and the time to paint one coat: all of it, the longest that the page stands still meanwhile, and the longest when nothing is painted.
test('what a set of clothes costs', async ({ page }) => {
  test.setTimeout(120_000); const { errors } = await boot(page, 'seed=1');
  const all = await sb(page, async ({ IDS }) => {
    const at = (p) => import(new URL(`src/${p}.js`, document.baseURI).href), [{ loadFile, modelIn, whereIn }, { urlOf, whereOf }, { coatOf }, { loadPicture, isHere }] = await Promise.all(['render/figures/solid/scene', 'render/figures/solid/models/index', 'render/dyed', 'render/picture'].map(at)), said = {};
    const timed = async (what) => { const t = performance.now(), made = await what(); return [made, Math.round((performance.now() - t) * 10) / 10]; }, longest = async (what) => { let last = performance.now(), held = 0, goes = true; const beat = () => { const now = performance.now(); held = Math.max(held, now - last); last = now; if (goes) setTimeout(beat); }; beat(); const [, all] = await timed(what); goes = false; return [all, Math.round(held * 10) / 10]; }, until = async (is) => { while (!is()) await new Promise((go) => { setTimeout(go, 20); }); };
    for (const id of IDS) {
      const file = await loadFile(urlOf(id)), bytes = file.byteLength, [model, read] = await timed(() => modelIn(file)), little = await loadFile(whereOf(id)), size = little.byteLength, [where, more] = await timed(() => whereIn(little, model));
      const img = loadPicture(`assets/${id}.webp`), parts = loadPicture(`assets/clothes/${id}-painted.webp`); await until(() => isHere(img) && isHere(parts)); const still = await longest(() => new Promise((go) => { setTimeout(go, 100); })), coat = [...await longest(() => coatOf(img, id, 1, parts)), still[1]];
      said[id] = { model: [bytes, read], parts: [size, more, Math.round((where.image.width * where.image.height * 4 * 4) / 3)], coat };
    }
    return said;
  }, { IDS });
  console.log('CLOTHES cost', JSON.stringify(all)); for (const [id, { model, parts }] of Object.entries(all)) expect(parts[0], `${id}: little beside his model`).toBeLessThan(model[0] / 20); expect(errors).toEqual([]);
});

// In a match as it is played: each in the set that is the farthest from his own, in a move of his, against another; and what of his clothes is not on him, as what he throws.
const WITH = {
  babbo: ['tormenta', 1, 'gesu', 13], gesu: ['ascensione', 1, 'giuseppe', 10], giuseppe: ['sega', 2, 'madonna', 12], asinello: ['impennata', 2, 'babbo', 9], bue: ['incornata', 1, 'asinello', 22], madonna: ['peccato', 1, 'bue', 15],
};
for (const [id, [move, set, foe, tick]] of Object.entries(WITH)) test(`a move in other clothes, ${id}`, async ({ page }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: 844, height: 390 });
  const asked = []; page.on('request', (r) => { if (/assets\/clothes\/\w+(-painted)?\.webp/.test(r.url())) asked.push(r.url().split('/').at(-1)); });
  const { errors } = await boot(page, `p1=${id},p2=${foe},clothes=${set},cpu=off,seed=1,touch,figures=3d`); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 40_000 });
  expect(await sb(page, () => window.__sb.solid.on)).toBe(true); expect(asked, 'who came as he is asks for nothing').toEqual([`${id}.webp`]);
  await shot(page, `clothes-stand-${id}`);
  await sb(page, ({ move, tick }) => {
    const { state } = window.__sb, [f, o] = state.fighters; o.x = f.x + 150; Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null, meter: 1000 });
    let at = 0; Object.defineProperty(f, 'actionTick', { configurable: true, enumerable: true, get: () => at, set(v) { at = v; if (f.moveId === move && v === tick) state.hitstop = 1000; } }); // in that tick the game stands still
  }, { move, tick });
  await page.waitForFunction(() => window.__sb.state.hitstop > 500, null, { timeout: 20_000 }); await page.waitForTimeout(400); await shot(page, `clothes-move-${id}`);
  expect(errors).toEqual([]);
});
