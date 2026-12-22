import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { createKeyboard } from '../../src/input/keyboard.js';

function fake() {
  const l = {};
  return {
    addEventListener: (t, fn) => { l[t] = fn; },
    key: (t, code, repeat = false) => l[t]({ code, repeat, preventDefault() {} }),
  };
}

test('direction is held until keyup', () => {
  const t = fake(); const k = createKeyboard(t);
  t.key('keydown', 'KeyD');
  assert.equal(k.poll().held, IN.RIGHT);
  assert.equal(k.poll().held, IN.RIGHT);
  t.key('keyup', 'KeyD');
  assert.equal(k.poll().held, 0);
});
test('a direction tapped between two polls is held for one of them', () => {
  const t = fake(); const k = createKeyboard(t);
  t.key('keydown', 'KeyW'); t.key('keyup', 'KeyW');
  assert.equal(k.poll().held, IN.UP);
  assert.equal(k.poll().held, 0);
  t.key('keydown', 'KeyW'); t.key('keyup', 'KeyW');
  k.releaseAll();
  assert.equal(k.poll().held, 0);
});
test('action keys pulse once', () => {
  const t = fake(); const k = createKeyboard(t);
  t.key('keydown', 'KeyJ');
  assert.equal(k.poll().pulses, IN.LIGHT);
  assert.equal(k.poll().pulses, 0);
});
test('repeated keydown adds nothing', () => {
  const t = fake(); const k = createKeyboard(t);
  t.key('keydown', 'KeyJ'); k.poll();
  t.key('keydown', 'KeyJ', true);
  assert.equal(k.poll().pulses, 0);
});
test('releaseAll clears', () => {
  const t = fake(); const k = createKeyboard(t);
  t.key('keydown', 'KeyD'); t.key('keydown', 'KeyK');
  k.releaseAll();
  const r = k.poll();
  assert.equal(r.held, 0); assert.equal(r.pulses, 0);
});
test('arrows and space call preventDefault', () => {
  const l = {};
  createKeyboard({ addEventListener: (t, fn) => { l[t] = fn; } });
  for (const code of ['ArrowLeft', 'Space']) {
    let p = false;
    l.keydown({ code, repeat: false, preventDefault() { p = true; } });
    assert.ok(p, code);
  }
});
test('the direction that is down when a button is pressed goes with it, even if it is up before the next poll', () => {
  const t = fake(); const k = createKeyboard(t);
  t.key('keydown', 'KeyA'); assert.equal(k.poll().held, IN.LEFT);
  t.key('keydown', 'KeyL'); t.key('keyup', 'KeyL'); t.key('keyup', 'KeyA');
  assert.deepEqual(k.poll(), { held: IN.LEFT, pulses: IN.SPECIAL });
  assert.deepEqual(k.poll(), { held: 0, pulses: 0 });
});
