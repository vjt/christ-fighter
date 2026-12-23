import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { TITLE } from '../../src/render/figures/still.js';
import { boot, sb } from './helpers.js';

// Not a test but a tool, which needs a browser: the faces of the menus, each in his four sets of clothes, and the two of the title, made of the models, with the light, the bones and the camera of the game.
//   gh workflow run one.yml --ref <branch> -f test=portraits        then tools/ci-shots.sh <run-id> portrait        and tools/art/portraits.py makes of them what is in assets/
// It is asked for by its name, and the suite passes it over.
test.skip(!/^portraits/.test(process.env.TEST ?? ''), 'by hand');
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const FACE = 576; // twice what is kept
// For a face he stands up with his arms at his sides, turned to us by `turn` degrees more than in his guard. The heads of all six are as high and as tall in their squares, so that they sit well in a row:
// `top`: where the head begins, `tall`: how much of the square it takes, and of the ears of a donkey more. The light is of its own, so that a white beard is white, and the same for all: `BY` says where it
// comes from, in units from the middle of the head.
const PLAIN = { tall: 0.72, top: 0.06, turn: 22 }, FRAMES = { asinello: { tall: 0.89, top: 0.04 } }, BY = [[170, -150], [-200, -160]];
const ARMS = { torso: 90, head: 88, armF_u: -84, armF_l: -80, armB_u: -96, armB_l: -90 }, LIGHT = { lamp: { color: 0xfff0e0 }, night: { sky: 0x858c9c, bounce: 0.387 } };
const DENSE = 2.5; // points a unit of the game, in the picture of the title

test('portraits', async ({ page }) => {
  test.setTimeout(300_000); const { errors } = await boot(page, 'seed=1');
  const shots = await sb(page, async ({ FACE, FRAMES, PLAIN, ARMS, LIGHT, BY, TITLE }) => {
    const at = (p) => import(new URL(`src/${p}.js`, document.baseURI).href);
    const [{ createScene, loadFile, loadModel, whereIn }, { MODELS, urlOf, whereOf }, { DYES }, { castOf }, { createMotion }, { createMatch }, { step }, { STAGE }, { getChar }, { createStage }, { createCamera }, { default: stable }] = await Promise.all(
      ['render/figures/solid/scene', 'render/figures/solid/models/index', 'render/dyes', 'render/figures/cast', 'render/motion', 'sim/match', 'sim/step', 'sim/constants', 'data/roster', 'render/arenas/stage', 'render/camera', 'render/arenas/stable'].map(at));
    const calm = () => true, camera = createCamera({ calm }), stage = createStage({ calm, camera }); stage.enter(stable);
    const M = 100, canvas = document.createElement('canvas'), scene = createScene(canvas), models = {}, masks = {}, out = {}, lamps = stage.lamps(), said = { lamps };
    // These two on the stage as they stand before a match, long enough for hair and cloth to hang still.
    async function stand(ids, turn = null, set = 0) { // `turn`: he is alone, for his face
      for (const id of ids) { models[id] ??= await loadModel(urlOf(id)); if (set) masks[id] ??= await whereIn(await loadFile(whereOf(id)), models[id]); }
      const state = createMatch({ chars: ids.length > 1 ? ids : [ids[0], ids[0]], cpu: [null, null], seed: 1 }), motion = createMotion(), who = state.fighters.slice(0, ids.length);
      const cast = castOf(state, who, who.map((f) => motion.pose(state, f, getChar(f.charId), { win: false })));
      if (turn !== null) { const pose = { ...cast[0].pose, angles: { ...cast[0].pose.angles, ...ARMS } }; Object.assign(cast[0], { halo: false, wins: true, pose }); } // `wins`: his hands are where the pose has them
      scene.stand(cast.map(({ char }) => ({ model: models[char.id], look: MODELS[char.id], char, colours: DYES[char.id][set], where: set ? masks[char.id] : null }))); scene.cast.forEach(({ puppet }) => { puppet.root.rotation.y = -((turn ?? 0) * Math.PI) / 180; }); cast.forEach((one, i) => { for (let n = 0; n < 90; n++) scene.act(i, one, 1); }); return cast;
    }
    // The part of the stage from `left` and `top`, `w` x `h` units, `k` points each, by the light of `by`.
    function take(name, { left, top, w, h, k }, by) {
      scene.resize(Math.round(w * k), Math.round(h * k), 1);
      scene.draw({ view: { scale: k, offX: -left * k, offY: -top * k, floor: STAGE.FLOOR_Y }, w: w * k, h: h * k, lamps: by.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: left + w / 2, shown: scene.cast.length });
      out[name] = canvas.toDataURL('image/png');
    }
    // The box of all that goes with the head, in units of the game, y down: what the camera makes nearer is left out of it, a few hundredths.
    function headOf({ puppet }) {
      const box = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }; puppet.root.updateMatrixWorld(true);
      puppet.root.traverse((m) => {
        if (!m.isSkinnedMesh) return;
        const { attributes: { position, skinIndex, skinWeight } } = m.geometry, up = (b) => { while (b) { if (b.name === 'head') return true; b = b.parent; } return false; }, of = m.skeleton.bones.map(up), v = m.position.clone(); m.skeleton.update();
        for (let i = 0; i < position.count; i++) {
          let all = 0; for (let j = 0; j < 4; j++) if (of[skinIndex.getComponent(i, j)]) all += skinWeight.getComponent(i, j); if (all < 0.6) continue;
          v.fromBufferAttribute(position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); const x = v.x * M, y = STAGE.FLOOR_Y - v.y * M;
          box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
        }
      });
      return box;
    }
    for (const id of Object.keys(MODELS)) for (const set of DYES[id].keys()) {
      const how = { ...PLAIN, ...FRAMES[id] }; await stand([id], how.turn, set); const box = headOf(scene.cast[0]), side = (box.b - box.t) / how.tall, x = (box.l + box.r) / 2, y = (box.t + box.b) / 2; said[id] = { box, side };
      const frame = { left: x - side / 2, top: box.t - side * how.top, w: side, h: side, k: FACE / side };
      scene.light(LIGHT); take(`face-${id}${set ? `-${set}` : ''}`, frame, BY.map(([dx, dy]) => ({ x: x + dx, y: y + dy })));
    }
    scene.light(); await stand(['babbo', 'gesu']); take('title', TITLE, lamps);
    return { out, said };
  }, { FACE, FRAMES, PLAIN, ARMS, LIGHT, BY, TITLE: { ...TITLE, k: DENSE } });
  console.log('PORTRAITS', JSON.stringify(shots.said)); fs.mkdirSync('test-results/screens', { recursive: true });
  for (const [name, url] of Object.entries(shots.out)) fs.writeFileSync(`test-results/screens/portrait-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  expect(errors).toEqual([]);
});
