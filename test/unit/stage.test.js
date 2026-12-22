import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage, WIDE_STABLE } from '../../src/render/stage.js';
import { computeView } from '../../src/render/view.js';
import { STAGE, WIDE } from '../../src/sim/constants.js';
import { createCamera } from '../../src/render/camera.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that paints nothing and says where on it each picture went: its corners, clockwise from the top left.
function sheet() {
  let now = [1, 0, 0, 1, 0, 0]; const kept = [], put = [];
  const by = (a, b, c, d, e, f) => { const [A, B, C, D, E, F] = now; now = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; };
  const own = {
    save: () => kept.push(now), restore: () => { now = kept.pop(); }, translate: (x, y) => by(1, 0, 0, 1, x, y), scale: (x, y) => by(x, 0, 0, y, 0, 0), transform: by,
    drawImage: (cv, x, y, w, h) => put.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([X, Y]) => [now[0] * X + now[2] * Y + now[4], now[1] * X + now[3] * Y + now[5]])),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }),
  };
  return { put, ctx: new Proxy({}, { get: (_, k) => own[k] ?? (() => {}), set: () => true }) };
}
globalThis.document ??= { createElement: () => { const { ctx } = sheet(); return { getContext: () => ctx }; } };
const SCREENS = [[568, 320], [844, 390], [932, 430], [1024, 768], [1280, 720]], NEAR = 0.01;

// The five planes, back to front, must fill what is seen through the openings, and the floor and the stable the whole screen, wherever the camera is.
function covers([w, h], { stage, view, state, plan }, name) {
  const { put, ctx } = sheet(); stage.draw(ctx, view, state);
  const [sky, hills, palms, floor, stable] = put;
  assert.ok(stable[0][0] <= NEAR && stable[1][0] >= w - NEAR && stable[0][1] <= NEAR, `${name}: the stable ${stable}`);
  for (const i of [0, 3]) assert.ok(floor[i][0] <= NEAR, `${name}: the floor ${floor}`);
  for (const i of [1, 2]) assert.ok(floor[i][0] >= w - NEAR, `${name}: the floor ${floor}`);
  assert.ok(floor[2][1] >= h - NEAR && floor[0][1] <= stable[2][1], `${name}: the floor ${floor}`);
  const lamps = stage.lamps(), shift = lamps[0].x - plan.lamps[0], px = (x) => view.offX + (x + shift) * view.scale;
  const from = Math.max(0, px(plan.openings[0][0])), to = Math.min(w, px(plan.openings.at(-1)[1]));
  for (const [id, p] of Object.entries({ sky, hills, palms })) if (to > from) assert.ok(p[0][0] <= from + NEAR && p[1][0] >= to - NEAR, `${name}: ${id} ${p[0][0]}..${p[1][0]}, seen ${from}..${to}`);
  return { lamps, dark: put[5], lights: put.slice(6) };
}

test('the stable of the game fills every screen, from one wall to the other', () => {
  const plan = { openings: [[196, 764]], lamps: [480] };
  for (const [w, h] of SCREENS) {
    const stage = createStage(), view = computeView(w, h); stage.resize(w, h, 1, view);
    for (const [a, b] of [[420, 540], [STAGE.WALL_L, STAGE.WALL_L + 120], [STAGE.WALL_R - 120, STAGE.WALL_R]]) {
      const state = place(newFight(), a, b); covers([w, h], { stage, view, state, plan }, `${w}x${h} at ${a}`);
    }
  }
});
test('the wide one too, at every size of the picture; it has a lantern in each opening, and the dark stays on the screen', () => {
  Object.assign(STAGE, WIDE);
  for (const [w, h] of SCREENS) for (const calm of [false, true]) {
    const camera = createCamera({ calm: () => calm }), stage = createStage({ plan: WIDE_STABLE, camera }); camera.resize(w, h); stage.resize(w, h, 1, computeView(w, h));
    let dark = null;
    for (const [a, b] of [[715, 885], [50, 1200], [400, 1550], [50, 220], [1380, 1550], [50, 700], [900, 1550]]) {
      const state = place(newFight(), a, b); for (let i = 0; i < 200; i++) camera.tick(state);
      const seen = covers([w, h], { stage, view: camera.view(), state, plan: WIDE_STABLE }, `${w}x${h}${calm ? ' calm' : ''} at ${a} ${b}`);
      assert.equal(seen.lights.length, 2); assert.equal(Math.round(seen.lamps[1].x - seen.lamps[0].x), 800);
      dark ??= seen.dark; seen.dark.flat().forEach((x, i) => assert.ok(Math.abs(x - dark.flat()[i]) < NEAR));
    }
  }
});
