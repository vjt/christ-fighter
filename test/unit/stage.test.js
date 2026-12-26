import test from 'node:test';
import assert from 'node:assert/strict';
import stable from '../../src/render/arenas/stable.js';
import { createStage } from '../../src/render/arenas/stage.js';
import { computeView } from '../../src/render/view.js';
import { STAGE } from '../../src/sim/constants.js';
import { createCamera } from '../../src/render/camera.js';
import { getChar } from '../../src/data/roster.js';
import { computeLayout, coveredBy } from '../../src/input/touch-layout.js';
import { topsOf } from '../../src/render/crown.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that paints nothing and says where on it each picture went, and which: its corners, clockwise from the top left.
function sheet() {
  let now = [1, 0, 0, 1, 0, 0]; const kept = [], put = [];
  const by = (a, b, c, d, e, f) => { const [A, B, C, D, E, F] = now; now = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; };
  const own = {
    save: () => kept.push(now), restore: () => { now = kept.pop(); }, translate: (x, y) => by(1, 0, 0, 1, x, y), scale: (x, y) => by(x, 0, 0, y, 0, 0), transform: by,
    drawImage: (cv, x, y, w, h) => put.push(Object.assign([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([X, Y]) => [now[0] * X + now[2] * Y + now[4], now[1] * X + now[3] * Y + now[5]]), { cv })),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }),
  };
  return { put, ctx: new Proxy({}, { get: (_, k) => own[k] ?? (() => {}), set: () => true }) };
}
const made = []; // every canvas, as it is made: a stage makes the light of a lamp first, then the dark
globalThis.document = { createElement: () => { const { ctx } = sheet(), cv = { getContext: () => ctx }; made.push(cv); return cv; } };
const SCREENS = [[568, 320], [844, 390], [932, 430], [1024, 768], [1280, 720]], NEAR = 0.01;
const [FROM, TO] = stable.planes[0].through, REACH = stable.lamp.reach; // the openings, from the first to the last; how far the light of a lantern goes

// The five planes, back to front, must fill what is seen through the openings, and the floor and the stable the whole screen, wherever the camera is.
function covers([w, h], { stage, view, state, light, dark }, name) {
  const { put, ctx } = sheet(); stage.draw(ctx, view, state);
  const [sky, hills, palms, floor, wall] = put;
  assert.ok(wall[0][0] <= NEAR && wall[1][0] >= w - NEAR && wall[0][1] <= NEAR, `${name}: the stable ${wall}`);
  for (const i of [0, 3]) assert.ok(floor[i][0] <= NEAR, `${name}: the floor ${floor}`);
  for (const i of [1, 2]) assert.ok(floor[i][0] >= w - NEAR, `${name}: the floor ${floor}`);
  assert.ok(floor[2][1] >= h - NEAR && floor[0][1] <= wall[2][1], `${name}: the floor ${floor}`);
  const lamps = stage.lamps(), shift = lamps[0].x - stable.lamps[0].hook[0], px = (x) => view.offX + (x + shift) * view.scale;
  const from = Math.max(0, px(FROM)), to = Math.min(w, px(TO));
  for (const [id, p] of Object.entries({ sky, hills, palms })) if (to > from) assert.ok(p[0][0] <= from + NEAR && p[1][0] >= to - NEAR, `${name}: ${id} ${p[0][0]}..${p[1][0]}, seen ${from}..${to}`);
  // the pool of a lantern is drawn about it, if any of it is on the screen
  const pools = put.filter((p) => p.cv === light).map((p) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[2][1]) / 2]), lit = lamps.filter(({ x }) => px(x - shift + REACH) >= 0 && px(x - shift - REACH) <= w);
  assert.deepEqual(pools.map(([x, y]) => [Math.round(x), Math.round(y)]), lit.map(({ x, y }) => [Math.round(view.offX + x * view.scale), Math.round(view.offY + y * view.scale)]), `${name}: the pools`);
  return { lamps, dark: put.find((p) => p.cv === dark), pools };
}

test('the stable fills every screen, from one wall to the other and at every size of the picture; it has a lantern in each opening, and the dark stays on the screen', () => {
  let lights = 0;
  for (const [w, h] of SCREENS) for (const calm of [false, true]) for (const thumbs of [false, true]) for (const high of [0, 1]) {
    const first = made.length, camera = createCamera({ calm: () => calm, tops: topsOf }), stage = createStage({ camera }), [light, shadow] = made.slice(first);
    stage.enter(stable); camera.resize(w, h, thumbs ? coveredBy(computeLayout({ w, h })) : undefined); stage.resize(w, h, 1, computeView(w, h));
    let dark = null;
    for (const [a, b] of [[715, 885], [50, 1200], [400, 1550], [50, 220], [1380, 1550], [50, 700], [900, 1550]]) {
      const state = place(newFight({ chars: ['asinello', 'babbo'] }), a, b); state.fighters[0].y = high * topsOf(getChar('asinello')).apex; for (let i = 0; i < 200; i++) camera.tick(state); // who jumps highest
      const seen = covers([w, h], { stage, view: camera.view(), state, light, dark: shadow }, `${w}x${h}${calm ? ' calm' : ''}${thumbs ? ' with controls' : ''}${high ? ' in a jump' : ''} at ${a} ${b}`);
      assert.ok(seen.pools.length >= 1 && seen.pools.length <= 2); lights += seen.pools.length;
      assert.equal(Math.round(seen.lamps[1].x - seen.lamps[0].x), 800); assert.deepEqual(seen.lamps.map(({ y, power }) => [y, power > 0.8 && power < 1.2]), [[196, true], [196, true]]);
      dark ??= seen.dark; seen.dark.flat().forEach((x, i) => assert.ok(Math.abs(x - dark.flat()[i]) < NEAR));
    }
  }
  assert.ok(lights > 5 * 8 * 7, 'where the camera shows both lanterns, both light the picture');
});
