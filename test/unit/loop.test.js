import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccumulator, startLoop } from '../../src/app/loop.js';

test('basic steps', () => {
  assert.equal(createAccumulator().advance(17), 1);
  assert.equal(createAccumulator().advance(34), 2);
  const a = createAccumulator();
  assert.equal(a.advance(8), 0); assert.equal(a.advance(9), 1);
});
test('60 Hz frames give 60 steps per second', () => {
  const a = createAccumulator(); let n = 0;
  for (let i = 0; i < 600; i++) n += a.advance(1000 / 60);
  assert.ok(n === 599 || n === 600, `${n}`);
});
test('a 120 Hz screen does not run the game twice as fast', () => {
  const a = createAccumulator(); let n = 0;
  for (let i = 0; i < 1000; i++) n += a.advance(1000 / 120);
  assert.ok(n === 499 || n === 500, `${n}`);
});
test('P7 a 30 second gap is clamped', () => {
  const a = createAccumulator();
  assert.ok(a.advance(30000) <= 15);
  assert.equal(a.clamped, 1);
});
test('reset drops the remainder', () => {
  const a = createAccumulator();
  a.advance(10); a.reset();
  assert.equal(a.advance(10), 0);
});
test('a tick that stops the game is the last of its frame, however long that is, and the rest of it is not played later', (t) => {
  const frames = [], had = globalThis.requestAnimationFrame; t.after(() => { globalThis.requestAnimationFrame = had; }); globalThis.requestAnimationFrame = (fn) => frames.push(fn);
  let now = 0, ticks = 0, drawn = 0; const frame = (ms) => { now += ms; frames.shift()(now); };
  const loop = startLoop({ acc: createAccumulator(), onTick() { ticks += 1; if (ticks === 2) loop.setPaused(true); }, onFrame() { drawn += 1; } });
  frame(0); frame(100); assert.deepEqual([ticks, drawn], [2, 2]);
  frame(100); loop.setPaused(false); frame(100); assert.deepEqual([ticks, drawn], [2, 4]); frame(90); assert.equal(ticks, 7);
});
