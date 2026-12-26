import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { forceOf } from '../../src/sim/moves.js';
import { createAccumulator } from '../../src/app/loop.js';
import { createCamera } from '../../src/render/camera.js';
import { topsOf } from '../../src/render/crown.js';
import { createLook } from '../../src/render/look.js';
import { KO_SLOW, paceOf } from '../../src/render/pace.js';
import { bannerAge, bannerText, createComboTracker, drawHud } from '../../src/render/hud.js';
import { T } from '../../src/data/strings.js';
import { computeView } from '../../src/render/view.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that writes down what it is asked: the calls, and what is set.
globalThis.Image ??= class { set src(url) {} }; // the look asks for the pictures of the scenes of the two when their match begins: who draws a match has pictures
function paper() {
  const said = [], grad = { addColorStop() {} };
  const ctx = new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? grad : k === 'measureText' ? { width: 10 * a[0].length } : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said, all: (k) => said.filter(([name]) => name === k).map(([, ...a]) => a) };
}
globalThis.document ??= { createElement: () => ({ getContext: () => paper().ctx }) };

const PHONE = [844, 390], view = computeView(...PHONE);
// Babbo, at 420, ends the round with a strong blow on who is at 510 with a breath of life left. Gives what is seen at each tick of the phase `ko`.
// `both`: he too has a breath left, and takes the same blow in the same tick.
function watch({ calm = false, both = false, press = IN.HEAVY } = {}) {
  const s = place(newFight({ chars: ['babbo', both ? 'babbo' : 'gesu'] }), 420, 510), look = createLook({ calm: () => calm }), camera = createCamera({ tops: topsOf }); camera.resize(...PHONE);
  s.fighters[1].hp = 5; if (both) s.fighters[0].hp = 5; else s.fighters[1].carisma.used = true;
  step(s, [0, 0]); camera.follow(s);
  const seen = []; let stop = 0;
  for (let i = 0; i < 200 && s.phase !== 'intro'; i++) {
    step(s, [i ? 0 : press, i || !both ? 0 : press]); for (const e of s.events) { look.note(e, s); if (e.type === 'hit') stop = forceOf(e, s); }
    const own = { zoom: camera.zoom, x: camera.x }, shot = look.shot(s, camera), over = paper(); camera.hold(shot); const sight = { ...camera.follow(s) }; look.behind(over.ctx, sight, s);
    if (s.phase === 'ko') seen.push({ t: s.phaseTicks, stop, still: s.hitstop, down: s.fighters[1].x, own, shot: shot && { ...shot }, sight, over, // `over`: what is drawn behind the bodies
      word: bannerText(s), big: look.slam(s, bannerAge(s), true), pace: paceOf(s) });
  }
  return seen;
}

test('the K.O. is seen at half speed for its first 40 ticks: the stop of the blow and the fall', () => {
  const seen = watch(); assert.equal(seen[0].t, 0); assert.equal(seen.length, RULES.KO_TICKS);
  assert.deepEqual(seen.map((x) => x.pace), seen.map((x) => (x.t < 40 ? 0.5 : 1))); assert.equal(KO_SLOW, 40);
  const landed = seen.findIndex((x, i) => i > seen[0].stop + 2 && x.down === seen.at(-1).down); assert.ok(landed > 20 && landed < KO_SLOW, `he is down at tick ${landed}`);
  const s = newFight(); assert.equal(paceOf(s), 1); s.phase = 'timeup'; s.phaseTicks = 3; assert.equal(paceOf(s), 1, 'not when the time is up');
  const acc = createAccumulator({ rate: () => 0.5 }); let ticks = 0; for (let i = 0; i < 80; i++) ticks += acc.advance(1000 / 60 + 1e-7); assert.equal(ticks, 40, 'a tick every two pictures');
});

test('the camera goes in on who goes down in 4 ticks, follows him, and goes back to where the two are', () => {
  const seen = watch();
  assert.deepEqual(seen[0].shot, { zoom: seen[0].own.zoom, x: seen[0].own.x, rise: 0 }, 'from where it is');
  assert.ok(seen[1].sight.zoom > 1 && seen[2].sight.zoom > seen[1].sight.zoom && seen[3].sight.zoom > seen[2].sight.zoom);
  for (const x of seen.slice(4, KO_SLOW + 1)) assert.deepEqual(x.shot, { zoom: 1.2, x: x.down, rise: 0 }, `tick ${x.t}`);
  assert.ok(seen[30].down > seen[4].down + 50, 'he is thrown back, and it goes with him');
  const back = seen.slice(KO_SLOW, KO_SLOW + 14).map((x) => x.sight.zoom); assert.ok(back.every((z, i) => !i || z < back[i - 1]), `${back}`);
  for (const x of seen.slice(KO_SLOW + 14)) { assert.equal(x.shot, null); assert.equal(x.sight.zoom, x.own.zoom); }
  const most = Math.max(...seen.slice(1).map((x, i) => Math.abs(x.sight.offX - seen[i].sight.offX))); assert.ok(most < 40, `no cut: ${most} px in a tick at most`);
});

test('long rays behind the two, from where the blow landed, as long as the game stands still for it; they go in 12 ticks more', () => {
  const seen = watch(), stop = seen[0].stop, drawn = seen.filter((x) => x.over.said.length);
  assert.ok(stop >= 8, 'a strong blow'); assert.deepEqual(drawn.map((x) => x.t), Array.from({ length: stop + 12 }, (_, i) => i));
  const wide = (x) => x.over.all('drawImage')[0][3] / x.sight.scale, alpha = (x) => x.over.all('globalAlpha')[0][0];
  assert.equal(Math.round(wide(seen[0])), 600); assert.ok(wide(seen[5]) > wide(seen[4]));
  assert.ok(seen.slice(0, stop + 1).every((x) => alpha(x) === 1)); assert.ok(alpha(seen[stop + 6]) < 0.6 && alpha(seen[stop + 11]) < 0.1);
  const [x, y] = seen[2].over.all('translate')[0], { sight } = seen[2]; assert.ok(x > sight.offX + 420 * sight.scale && x < sight.offX + 560 * sight.scale && y < sight.offY + STAGE.FLOOR_Y * sight.scale, 'between the two, over the floor');
  assert.deepEqual(seen[2].over.all('globalCompositeOperation'), [['lighter']]); assert.equal(seen[2].over.said.length, 7);
});

test('K.O. is said when the game moves again, three times its size, and is its size in 6 ticks', () => {
  const seen = watch(), stop = seen[0].stop;
  assert.ok(seen.every((x) => x.word === T.ko)); assert.ok(seen.slice(0, stop + 1).every((x) => x.big === 0 && x.down === seen[0].down), 'not as long as he stands there');
  assert.deepEqual(seen.slice(stop + 1, stop + 8).map((x) => Math.round(100 * x.big) / 100), [3, 2.39, 1.89, 1.5, 1.22, 1.06, 1]); assert.ok(seen.slice(stop + 7).every((x) => x.big === 1));
  assert.ok(seen[stop + 1].down !== seen[0].down, 'he goes down with it');
});

test('every big word of the screen comes in so, each from the tick it is said first', () => {
  const look = createLook({ calm: () => false }), s = newFight(), size = (st) => { const p = paper(); drawHud(p.ctx, view, st, createComboTracker(), Infinity, look.slam); return p.all('font').map(([f]) => parseFloat(f.split(' ')[1])).filter((px) => px >= 72 * view.scale - 1e-6); };
  assert.equal(bannerText(s), T.fightGo); assert.equal(bannerAge(s), RULES.INTRO_TICKS - 61, 'BOTTE! is said from tick 61 of the intro'); assert.deepEqual(size(s), [72 * view.scale]);
  const intro = { ...s, phase: 'intro', phaseTicks: 0 }; assert.deepEqual(size(intro), [3 * 72 * view.scale], 'ROUND 1');
  intro.phaseTicks = 6; assert.deepEqual(size(intro), [72 * view.scale]); intro.phaseTicks = 61; assert.equal(bannerText(intro), T.fightGo); assert.deepEqual(size(intro), [3 * 72 * view.scale]);
  const end = { ...s, phase: 'matchEnd', phaseTicks: 2, result: { winner: 0, fatality: null, forgiven: false } }; assert.ok(size(end)[0] > 72 * view.scale && size(end)[0] < 3 * 72 * view.scale);
  const plain = paper(); drawHud(plain.ctx, view, intro, createComboTracker()); assert.ok(plain.all('font').some(([f]) => parseFloat(f.split(' ')[1]) === 72 * view.scale), 'without the look: at its size');
});

test('less motion: half speed and the rays, which do not turn; no camera, and the word is there at its size', () => {
  const seen = watch({ calm: true }), stop = seen[0].stop;
  assert.ok(seen.every((x) => x.shot === null && x.sight.zoom === seen[0].own.zoom)); assert.equal(seen[3].pace, 0.5);
  assert.equal(seen[2].over.all('rotate').length, 0); assert.equal(seen[2].over.all('drawImage').length, 1);
  assert.deepEqual(seen.slice(stop, stop + 3).map((x) => x.big), [0, 1, 1]);
});

test('two who go down at once: the camera stays on both', () => {
  const seen = watch({ both: true }); assert.equal(seen[0].word, T.doubleKo); assert.ok(seen.every((x) => x.shot === null)); assert.equal(seen[0].pace, 0.5);
});
