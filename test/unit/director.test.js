import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createCamera } from '../../src/render/camera.js';
import { createDirector } from '../../src/render/director.js';
import { getChar } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { computeView } from '../../src/render/view.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that writes down what it is asked: the calls, and what is set.
function paper() {
  const said = [], grad = { addColorStop() {} };
  const ctx = new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? grad : k === 'measureText' ? { width: 10 * a[0].length } : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said, all: (k) => said.filter(([name]) => name === k).map(([, ...a]) => a) };
}
globalThis.document ??= { createElement: () => ({ getContext: () => paper().ctx }) };

const PHONE = [844, 390], view = computeView(...PHONE);
// Babbo does his super at 380, the other is at 580. Gives what is seen at each tick the game stands still for it, and at the two after.
function watch(calm = false, chars = ['babbo', 'gesu'], at = [380, 580]) {
  const s = place(newFight({ chars }), ...at), d = createDirector({ calm: () => calm }), camera = createCamera(); camera.resize(...PHONE); s.fighters[0].meter = RULES.METER_MAX;
  step(s, [0, 0]); // they turn to each other
  return Array.from({ length: RULES.FLASH_TICKS + 2 }, (_, i) => {
    step(s, [i ? 0 : IN.SUPER, 0]);
    const shot = d.shot(s), back = paper(), front = paper(); camera.hold(shot); const sight = { ...camera.follow(s) };
    d.behind(back.ctx, sight, s); d.front(front.ctx, view, s);
    return { freeze: s.freeze, shot: shot && { ...shot }, sight, look: camera.look(), back, front };
  });
}

test('a super: the camera cuts to who does it for the first 24 ticks, and back before the game moves again', () => {
  const seen = watch(), still = seen.filter((x) => x.freeze > 0);
  assert.equal(still.length, RULES.FLASH_TICKS); assert.deepEqual(seen.map((x) => !!x.shot), [...Array(24).fill(true), ...Array(18).fill(false)]);
  assert.deepEqual(seen[0].shot, { zoom: 1.5, x: 420, rise: 17 }, 'with room before him');
  const near = seen[0].sight, far = seen[24].sight, chest = (v) => v.offY + (STAGE.FLOOR_Y - 0.6 * getChar('babbo').stats.h) * v.scale;
  assert.equal(near.zoom, 1.5); assert.equal(near.scale, 1.5 * far.scale); assert.equal(far.zoom, 1);
  assert.ok(Math.abs(chest(near) - 390 / 2) < 30, `his chest is in the middle: ${chest(near)}`);
  assert.equal(seen[0].look, 420 - STAGE.W / 2, 'the stable is seen from there'); assert.deepEqual(seen[23].sight, near); assert.deepEqual(seen[41].sight, far, 'it comes back to where the two are');
  assert.equal(watch(false, ['babbo', 'gesu'], [900, 700])[0].shot.x, 860, 'turned the other way');
});
test('the stable goes dark behind the two and rays turn behind him, as long as the game stands still', () => {
  const seen = watch(), dark = seen.map((x) => x.back.all('fillRect').length), alpha = (x) => x.back.all('globalAlpha').map(([a]) => Math.round(a * 100) / 100);
  assert.deepEqual(dark, [...Array(40).fill(1), 0, 0]); assert.deepEqual(seen.map((x) => x.back.all('drawImage').length), dark);
  assert.deepEqual([0, 1, 2, 20, 36, 39].map((i) => alpha(seen[i])), [[0.24, 0.33], [0.48, 0.67], [0.72, 1], [0.72, 1], [0.48, 0.67], [0.12, 0.17]], 'it comes in three ticks and goes in six');
  assert.deepEqual(seen[5].back.all('fillRect')[0], [0, 0, 844, 390]); assert.equal(seen[5].back.said.length, 10);
  const turn = seen.slice(0, 40).map((x) => x.back.all('rotate')[0][0]); assert.ok(turn.every((a, i) => !i || a > turn[i - 1]));
  const [x, y] = seen[30].back.all('translate')[0], { sight } = seen[30]; assert.equal(x, sight.offX + 380 * sight.scale); assert.ok(y < sight.offY + STAGE.FLOOR_Y * sight.scale);
  assert.equal(seen[41].back.said.length, 0);
});
test('his move has its name on a band of his colour, which comes in from his side; a letter a tick', () => {
  const seen = watch(), name = T.moves.tormenta, text = (x) => x.front.all('fillText')[0]?.[0], from = (x) => x.front.all('transform')[0][4];
  assert.deepEqual(seen.slice(0, 6).map(text), ['', '', '', '', 'T', 'TO']); assert.equal(text(seen[3 + name.length]), name); assert.equal(text(seen[39]), name); assert.equal(text(seen[40]), undefined);
  assert.ok(from(seen[0]) < from(seen[1]) && from(seen[1]) < from(seen[3]), 'from the left, where he is'); assert.equal(from(seen[3]), from(seen[30])); assert.equal(from(seen[3]), view.offX + 480 * view.scale);
  const right = watch(false, ['babbo', 'gesu'], [900, 700]); assert.ok(from(right[0]) > from(right[3]));
  assert.equal(getChar('babbo').skin.color, '#c0392b'); assert.equal(seen[10].front.all('fillStyle')[0][0], 'rgb(134, 40, 30)', 'his colour, darker'); assert.equal(watch(false, ['babbo', 'babbo'])[10].front.all('fillStyle')[0][0], 'rgb(134, 40, 30)');
  const places = new Set(seen.slice(4, 40).map((x) => x.front.all('fillText')[0][1])); assert.equal(places.size, 1, 'a letter stays where it was written');
  assert.equal(seen[10].front.said.length, 16); assert.equal(seen[10].front.all('fillText')[0][1], -5 * name.length, 'in the middle of the band');
});
test('less motion: no cut, nothing turns or comes in; the dark and the name are there', () => {
  const seen = watch(true);
  assert.ok(seen.every((x) => x.shot === null && x.sight.zoom === 1)); assert.equal(seen[5].back.all('rotate').length, 0); assert.equal(seen[5].back.all('fillRect').length, 1);
  assert.equal(seen[0].front.all('fillText')[0][0], T.moves.tormenta); assert.equal(seen[0].front.all('transform')[0][4], view.offX + 480 * view.scale);
});
test('no super, no shot and nothing drawn; the camera that held a shot is where it would have been', () => {
  const s = place(newFight(), 380, 580), d = createDirector(), { ctx, said } = paper();
  assert.equal(d.shot(s), null); d.behind(ctx, view, s); d.front(ctx, view, s); assert.equal(said.length, 0);
  const one = createCamera(), other = createCamera(); one.resize(...PHONE); other.resize(...PHONE);
  one.follow(s); other.follow(s); other.hold({ zoom: 1.5, x: 1500, rise: 17 });
  for (let i = 0; i < 30; i++) { step(s, [IN.RIGHT, 0]); one.follow(s); other.follow(s); }
  assert.notDeepEqual(other.view(), one.view()); assert.ok(other.look() < 1500 - STAGE.W / 2, 'the end of the stage wins');
  other.hold(null); assert.deepEqual(other.view(), one.view()); assert.equal(other.look(), one.look());
});
