import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera } from '../../src/render/camera.js';
import { computeView } from '../../src/render/view.js';
import { createPlaces } from '../../src/render/arenas/door.js';
import { createLate, HOME, PICTURES } from '../../src/render/late.js';
import { loadAhead } from '../../src/render/picture.js';
import stable from '../../src/render/arenas/stable.js';
import { createStage } from '../../src/render/arenas/stage.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { newFight } from '../helpers/sim.js';

// The door of the places (render/arenas/door.js) as the renderer has it: with the stage of the first page, which says when it goes to a place and when it draws, the
// stable on it, canvases that paint nothing, and pictures that come, all but those that `lost` names.
function world() {
  const made = [], asked = [], said = [], nothing = () => {};
  const sheet = () => new Proxy({}, { get: (_, k) => (String(k).startsWith('create') ? () => ({ addColorStop: nothing }) : k === 'measureText' ? () => ({ width: 10 }) : nothing), set: () => true });
  globalThis.document = { createElement: (what) => { const cv = { width: 300, height: 150, getContext: sheet }; if (what === 'canvas') made.push(cv); return cv; }, documentElement: { dataset: {} } };
  const w = { lost: () => false };
  globalThis.Image = class {
    constructor() { this.on = {}; this.complete = false; this.naturalWidth = 0; }
    addEventListener(what, f) { (this.on[what] ??= []).push(f); }
    async decode() {}
    removeAttribute() {}
    set src(v) { asked.push(v.replace(/^.*\/assets\/arenas\//, '')); queueMicrotask(() => { if (w.lost(v)) { this.onerror?.(); this.on.error?.forEach((f) => f()); } else { this.complete = true; this.naturalWidth = 2880; this.on.load?.forEach((f) => f()); } }); }
  };
  const camera = createCamera(), view = computeView(844, 390); camera.resize(844, 390);
  const stage = createStage({ camera }), { enter, draw } = stage;
  stage.enter = (place) => { said.push(place.id); enter.call(stage, place); }; stage.draw = (...all) => { said.push('drawn'); draw.call(stage, ...all); };
  stage.enter(stable); stage.resize(844, 390, 2, view); said.length = 0; // as the renderer does, long before
  const door = createPlaces(stage, stable, createLate().ask), ctx = sheet();
  return Object.assign(w, {
    door, asked, stage,
    held: () => made.reduce((sum, cv) => sum + cv.width * cv.height * 4, 0),
    match: (ids) => Object.assign(newFight({ chars: ids }), { tick: 0 }), // as a match of the game begins
    // what the door has asked for is here, or is given up; `turns` of the timers go by meanwhile
    async settle() { for (let i = 0; i < 2000 && door.waits(); i++) await new Promise((r) => { setImmediate(r); }); assert.equal(door.waits(), false); },
    // a frame of this match: where it is fought, whose lamps light it, and what the stage did: the place it went to, and that it drew
    frame(state) {
      said.length = 0; camera.cut(); camera.tick(state); const view = camera.view();
      door.draw(ctx, view, state); door.front(ctx, view);
      return { where: document.documentElement.dataset.place ?? 'stable', of: door.lamps().of?.id ?? null, stage: [...said] };
    },
  });
}

test('at the title, and at the home of who lives in the stable, the stable is drawn as it stands, no picture is asked for, and the scene has no cause to be drawn again', async () => {
  const w = world(), title = w.match(['bue', 'asinello']);
  assert.deepEqual(w.frame(title), { where: 'stable', of: null, stage: ['drawn'] }); assert.equal(w.door.waits(), false);
  w.door.go([]); w.door.go(['giuseppe', 'bue']); assert.equal(w.door.waits(), false, 'known at once'); assert.equal(w.door.count(), 0);
  assert.deepEqual(w.frame(w.match(['giuseppe', 'bue'])), { where: 'stable', of: null, stage: ['drawn'] }); assert.deepEqual(w.asked, []);
});

test('a match is fought at the home of the second of the two, each of them: it is there from the first frame after its pictures, and nothing of the stable is held', async () => {
  for (const id of ROSTER_ORDER.filter((x) => HOME[x] !== 'stable')) {
    const w = world(), s = w.match(['bue', id]), whole = w.held();
    w.door.go(['bue', id]); assert.deepEqual(w.frame(s), { where: 'stable', of: null, stage: ['drawn'] }, 'until it comes, the stable');
    await w.settle(); assert.ok(w.asked.length >= 5 && w.asked.every((f) => f.startsWith(`${HOME[id]}/`)), `${w.asked}`); assert.equal(w.door.count(), 1, 'a cause to draw the scene again');
    assert.deepEqual(w.frame(s), { where: HOME[id], of: HOME[id], stage: [HOME[id], 'drawn'] }); assert.ok(w.held() > 1e6 && whole > 1e6);
    assert.equal(w.held(), w.stage.memory, 'all that is held is of the place that is drawn: nothing of the stable');
    s.tick = 9; assert.deepEqual(w.frame(s), { where: HOME[id], of: HOME[id], stage: ['drawn'] });
  }
});

test('a match is fought in the place that was chosen for it, and not at the home of the second: in another one, and in the stable; the next one, for which none was chosen, is at home', async () => {
  const w = world(); w.door.go(['bue', 'gesu'], 'grotto'); await w.settle(); assert.ok(w.asked.length >= 5 && w.asked.every((f) => f.startsWith('grotto/')), `${w.asked}`);
  const first = w.match(['bue', 'gesu']); assert.deepEqual(w.frame(first), { where: 'grotto', of: 'grotto', stage: ['grotto', 'drawn'] }); first.tick = 300; w.frame(first);
  w.door.go(['bue', 'gesu'], 'stable'); await w.settle(); assert.deepEqual(w.frame(w.match(['bue', 'gesu'])), { where: 'stable', of: null, stage: ['stable', 'drawn'] });
  w.door.go(['giuseppe', 'bue'], 'pole'); await w.settle(); assert.equal(w.frame(w.match(['giuseppe', 'bue'])).where, 'pole', 'who lives in the stable is fought away from it');
  w.door.go(['bue', 'gesu']); await w.settle(); assert.equal(w.frame(w.match(['bue', 'gesu'])).where, 'golgotha');
});

test('the next place is asked for while the last match is still shown where it was fought; the next match is there, and then in the stable again, which is painted anew', async () => {
  const w = world(), first = w.match(['bue', 'giuseppe']), whole = w.held();
  w.door.go(['bue', 'giuseppe']); await w.settle(); w.frame(first); first.tick = 300;
  w.door.go(['bue', 'gesu']); assert.equal(w.frame(first).where, 'workshop'); await w.settle(); assert.equal(w.frame(first).where, 'workshop', 'it came, and the match that is over stays where it was');
  const second = w.match(['bue', 'gesu']); assert.deepEqual(w.frame(second), { where: 'golgotha', of: 'golgotha', stage: ['golgotha', 'drawn'] }); second.tick = 300; w.frame(second);
  w.door.go(['bue', 'asinello']); await w.settle(); assert.equal(w.frame(second).where, 'golgotha');
  assert.deepEqual(w.frame(w.match(['bue', 'asinello'])), { where: 'stable', of: null, stage: ['stable', 'drawn'] }); assert.equal(w.held(), whole, 'the stable as it was, and nothing of a place still held');
});

test('a picture that does not come: the match is fought in the stable, and the place is asked for again with the next', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const w = world(), s = w.match(['bue', 'babbo']); w.lost = (v) => /pole\/wall/.test(v);
  const turn = async (ms) => { await new Promise((r) => { setImmediate(r); }); t.mock.timers.tick(ms); }, times = () => w.asked.filter((f) => f === 'pole/wall.webp').length;
  w.door.go(['bue', 'babbo']);
  for (let i = 0; i < 2000 && w.door.waits(); i++) await turn(100); // it is asked for again after one second, and after two more (picture.js)
  assert.equal(w.door.waits(), false); assert.equal(times(), 3);
  assert.deepEqual(w.frame(s), { where: 'stable', of: null, stage: ['drawn'] }); s.tick = 300; w.frame(s);
  for (let i = 0; i < 20; i++) await turn(60_000);
  assert.equal(times(), 4, 'given up: the asking that was on its way, and no other');
  w.lost = () => false; w.door.go(['bue', 'babbo']); await w.settle();
  assert.equal(w.frame(s).where, 'stable'); assert.deepEqual(w.frame(w.match(['bue', 'babbo'])), { where: 'pole', of: 'pole', stage: ['pole', 'drawn'] });
});

for (const before of [1, 2]) test(`a picture asked for ahead of the door, which fails ${before === 1 ? 'once' : 'twice'} before the door looks at it, is given up at the third time too: the next match asks for it anew, and does not wait for what was asked for the one before`, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const w = world(), wall = 'golgotha/wall.webp', times = () => w.asked.filter((f) => f === wall).length, breath = () => new Promise((r) => { setImmediate(r); });
  const until = async (done) => { for (let i = 0; i < 100 && !done(); i++) { await breath(); if (!done()) t.mock.timers.tick(100); } await breath(); }; // ten seconds at most
  w.lost = (v) => v.includes(wall); loadAhead(PICTURES.golgotha.map((name) => `assets/arenas/golgotha/${name}.webp`)); await breath(); // as the renderer does, when it is known who is fought
  if (before === 2) await until(() => times() === 2); // and the code of the place is here only now
  w.door.go(['bue', 'gesu']); await until(() => !w.door.waits());
  assert.deepEqual([w.door.waits(), times()], [false, 3]); const first = w.match(['bue', 'gesu']); assert.equal(w.frame(first).where, 'stable'); first.tick = 300;
  w.lost = () => false; w.door.go(['bue', 'gesu']); await w.settle(); assert.equal(w.frame(w.match(['bue', 'gesu'])).where, 'golgotha', 'the net is back, and so is the place, with no time gone by');
});

test('a match that begins before its place is here goes on in the stable to its end; the next one is there', async () => {
  const w = world(), s = w.match(['bue', 'madonna']);
  w.door.go(['bue', 'giuseppe']); await w.settle(); const old = w.match(['bue', 'giuseppe']); w.frame(old);
  w.door.go(['bue', 'madonna']); assert.equal(w.frame(s).where, 'workshop', 'behind the page of the commands, where one was');
  s.tick = 1; assert.deepEqual(w.frame(s), { where: 'stable', of: null, stage: ['stable', 'drawn'] });
  await w.settle(); s.tick = 50; assert.deepEqual(w.frame(s), { where: 'stable', of: null, stage: ['drawn'] });
  w.door.go(['bue', 'madonna']); await w.settle(); assert.equal(w.frame(s).where, 'stable'); assert.equal(w.frame(w.match(['bue', 'madonna'])).where, 'grotto');
});

test('one place is held at a time: the stable holds nothing while a match is fought elsewhere, and all of it again when one is back', async () => {
  const w = world(), whole = w.held(); assert.ok(whole > 1e7 && whole === w.stage.memory, `${whole} bytes`);
  w.door.go(['bue', 'giuseppe']); await w.settle(); const s = w.match(['bue', 'giuseppe']); assert.equal(w.frame(s).where, 'workshop');
  w.door.go(['bue', 'asinello']); await w.settle(); const mine = w.held(); assert.equal(mine, w.stage.memory, `the workshop alone: ${mine} bytes, the stable was ${whole}`);
  assert.equal(w.frame(w.match(['bue', 'asinello'])).where, 'stable'); assert.equal(w.held(), whole);
});
