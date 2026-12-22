import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ARENAS, HOME } from '../../src/data/arenas.js';
import { MUSIC } from '../../src/data/music.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { VIEWPORTS, computeLayout, coveredBy } from '../../src/input/touch-layout.js';
import { BACK, createStage, FAR } from '../../src/render/arenas/stage.js';
import { createCamera } from '../../src/render/camera.js';
import { computeView } from '../../src/render/view.js';
import { STAGE } from '../../src/sim/constants.js';
import { newFight, place as put } from '../helpers/sim.js';

// What every place of the fights must be (src/render/arenas/stage.js says what its data mean), without a screen: canvases that paint nothing and count.
const KB = 400;   // what a place may ask of the line, pictures and all
const SCREENS = [...VIEWPORTS.flatMap(({ w, h }) => [[w, h, 2, true], [w, h, 1, false]]), [1920, 1080, 1, false], [1920, 1080, 2, false], [2560, 1080, 1, false]];
const places = Object.fromEntries(await Promise.all(Object.entries(ARENAS).map(async ([id, get]) => [id, (await get()).default])));

// How wide and high a picture is, from the head of its file.
function sizeOf(file) {
  const b = fs.readFileSync(file), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  const bits = b.readUInt32LE(21); return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) }; // VP8L
}
const fileOf = (id, name) => `assets/arenas/${id}/${name}.webp`;
const picturesOf = (p) => [...p.planes, p.lamp].filter((x) => x.picture).map((x) => x.picture);

// A stage on canvases that only count: `made` are all of them, `log` what is asked of the one it is drawn on.
function onPaper(place, [w, h, dpr, thumbs], { calm = false, get = (file) => ({ ...sizeOf(file), get naturalWidth() { return this.w; }, complete: true, decode: async () => {} }) } = {}) {
  const made = [], log = [], nothing = () => {};
  const sheet = (into) => new Proxy({}, { get: (_, k) => (String(k).startsWith('create') ? () => ({ addColorStop: nothing }) : k === 'measureText' ? () => ({ width: 10 }) : (...a) => { into?.push([k, ...a]); }), set: (_, k) => { into?.push([`=${String(k)}`]); return true; } });
  globalThis.document = { createElement: () => { const cv = { width: 300, height: 150, getContext: () => sheet(null) }; made.push(cv); return cv; } };
  const camera = createCamera({ calm: () => calm });
  const stage = createStage({ camera, calm: () => calm, get }); stage.enter(place);
  camera.resize(w, h, thumbs ? coveredBy(computeLayout({ w, h })) : undefined);
  return { stage, camera, made, log, ctx: sheet(log), fit: () => stage.resize(w, h, dpr, computeView(w, h)) };
}
const settle = () => new Promise((r) => { setTimeout(r, 0); });

for (const [id, p] of Object.entries(places)) {
  test(`${id}: what it is called, its piece, its two lamps, the light of its night`, () => {
    assert.equal(p.id, id); assert.ok(p.music === null || MUSIC[p.music], 'its piece is in data/music.js, or it is silent');
    assert.equal(p.lamps.length, 2, 'two lamps: the bodies are lit by two, everywhere');
    for (const lamp of p.lamps) {
      const [x, y] = lamp.hook ? [lamp.hook[0], lamp.hook[1] + lamp.cord] : [lamp.x, lamp.y];
      assert.ok(x > STAGE.WALL_L && x < STAGE.WALL_R && y > 100 && y < FAR - 100, `a lamp at ${x}, ${y}`);
      if (lamp.hook) assert.ok(lamp.cord > 0 && p.lamp.box?.length === 4 && (typeof p.lamp.paint === 'function') !== !!p.lamp.picture, 'one that hangs has a cord and a picture of its own');
    }
    const { color, glow, reach, steady, waves } = p.lamp;
    assert.ok(Number.isInteger(color) && glow.length > 1 && reach > 0 && steady > 0 && steady + waves.reduce((s, [much]) => s + Math.abs(much), 0) <= 1, 'the light of a lamp is never more than all of it');
    assert.ok(Number.isInteger(p.night.sky) && p.night.bounce >= 0 && p.night.bounce <= 1);
  });

  test(`${id}: its planes, from the farthest to the nearest, and its pictures within ${KB} kB`, () => {
    const behind = p.planes.filter((x) => !x.front), floor = behind.findIndex((x) => x.far === null);
    assert.equal(behind.filter((x) => x.far === null).length, 1, 'one floor');
    assert.deepEqual(p.planes.map((x) => !!x.front), p.planes.map((_, i) => i >= behind.length), 'what is before the bodies comes last');
    behind.forEach((x, i) => { if (x.far !== null) assert.ok(i < floor ? x.far > BACK : x.far <= BACK && x.far >= 0, `${x.id}: ${x.far}, ${i < floor ? 'behind where the floor begins' : 'standing on the floor'}`); });
    const far = p.planes.map((x) => x.far ?? BACK); assert.deepEqual(far, [...far].sort((a, b) => b - a), 'from the farthest');
    for (const x of p.planes.filter((y) => y.front)) assert.ok(x.far < 0, `${x.id} is nearer than they are`);
    assert.equal(new Set(p.planes.map((x) => x.id)).size, p.planes.length);
    let bytes = 0;
    for (const x of p.planes) {
      assert.ok((typeof x.paint === 'function') !== !!x.picture, `${x.id} is painted or is a picture`);
      if (x.paint) assert.ok(Number.isInteger(x.seed), `${x.id} has its dice`);
      if (!x.picture) continue;
      assert.equal(x.box?.filter(Number.isFinite).length, 4, `${x.id}: where the picture is`);
      const { w, h } = sizeOf(fileOf(id, x.picture)), [l, t, r, b] = x.box;
      assert.ok(Math.abs(w / h / ((r - l) / (b - t)) - 1) < 0.01, `${x.id}: the picture is ${w}x${h}, its place ${r - l}x${b - t}`);
    }
    for (const name of new Set(picturesOf(p))) bytes += fs.statSync(fileOf(id, name)).size;
    assert.ok(bytes <= KB * 1024, `${bytes} bytes of pictures`);
    assert.deepEqual(fs.existsSync(`assets/arenas/${id}`) ? fs.readdirSync(`assets/arenas/${id}`).sort() : [], [...new Set(picturesOf(p))].map((n) => `${n}.webp`).sort(), 'no picture that nothing shows');
  });

  test(`${id}: it takes no more memory than the stable on any screen, and a frame asks no more of the canvas`, async () => {
    for (const screen of SCREENS) {
      const [mine, stable] = [p, places.stable].map((x) => onPaper(x, screen));
      await settle(); mine.fit(); stable.fit();
      assert.ok(mine.stage.ready && mine.stage.memory > 0 && mine.stage.memory <= stable.stage.memory, `${screen}: ${mine.stage.memory} against ${stable.stage.memory}`);
      const state = put(newFight({ chars: ['babbo', 'babbo'] }), 600, 1000);
      for (const one of [mine, stable]) { one.camera.tick(state); const view = one.camera.view(); one.stage.draw(one.ctx, view, state); one.stage.front(one.ctx, view); }
      assert.ok(mine.log.length <= stable.log.length, `${screen}: ${mine.log.length} calls and settings against ${stable.log.length}`);
    }
  });
}

test('everybody has a home, and it is a place', () => {
  for (const id of ROSTER_ORDER) assert.ok(places[HOME[id]], `${id} lives in ${HOME[id]}`);
});

test('a place that is left lets go of what it held, and nothing is drawn of the next one until its pictures are here', () => {
  const never = () => ({ complete: false, naturalWidth: 0, addEventListener() {}, decode: async () => {} }), held = (one) => one.made.reduce((sum, cv) => sum + cv.width * cv.height * 4, 0);
  const one = onPaper(places.stable, [844, 390, 2, true], { get: never }); one.fit();
  const before = held(one); assert.ok(before > 1e7 && one.stage.memory === before);
  const late = { ...places.stable, id: 'late', planes: [{ id: 'all', far: 1, clear: false, picture: 'all', box: [-400, -300, 2000, 400] }, { id: 'floor', far: null, clear: false, seed: 1, paint() {} }], lamps: [{ x: 400, y: 196 }, { x: 1200, y: 196 }] };
  const state = put(newFight({ chars: ['babbo', 'babbo'] }), 600, 1000);
  one.stage.enter(late); one.fit();
  assert.equal(one.stage.ready, false); assert.ok(held(one) < before / 10, `${held(one)} bytes still held, of ${before}`);
  one.stage.draw(one.ctx, one.camera.view(), state); one.stage.front(one.ctx, one.camera.view()); assert.equal(one.log.length, 0);
  assert.deepEqual(one.stage.lamps().map(({ x, y }) => [x, y]), [[400, 196], [1200, 196]], 'but its lamps are known');
});
