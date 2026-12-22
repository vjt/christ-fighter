import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { padToInput, createGamepad } from '../../src/input/gamepad.js';

const pad = (buttons = {}, axes = [0, 0]) => ({
  axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!buttons[i], value: buttons[i] ? 1 : 0 })),
});

test('axes and the D-pad give the directions', () => {
  assert.equal(padToInput(pad({}, [-0.5, 0])).held, IN.LEFT);
  assert.equal(padToInput(pad({}, [0.5, 0])).held, IN.RIGHT);
  assert.equal(padToInput(pad({}, [0, -0.6])).held, IN.UP);
  assert.equal(padToInput(pad({}, [0, 0.6])).held, IN.DOWN);
  assert.equal(padToInput(pad({ 14: 1 })).held, IN.LEFT);
  assert.equal(padToInput(pad({ 15: 1 })).held, IN.RIGHT);
  assert.equal(padToInput(pad({ 12: 1 })).held, IN.UP);
  assert.equal(padToInput(pad({ 13: 1, 15: 1 })).held, IN.DOWN | IN.RIGHT);
});
test('the dead zone', () => {
  assert.equal(padToInput(pad({}, [0.3, 0.4])).held, 0);
  assert.equal(padToInput(pad({}, [-0.34, -0.49])).held, 0);
});
test('the four face buttons are the four attacks', () => {
  assert.equal(padToInput(pad({ 2: 1 })).pulses, IN.LIGHT);
  assert.equal(padToInput(pad({ 3: 1 })).pulses, IN.HEAVY);
  assert.equal(padToInput(pad({ 1: 1 })).pulses, IN.LOW_LIGHT);
  assert.equal(padToInput(pad({ 0: 1 })).pulses, IN.LOW_HEAVY);
  assert.equal(padToInput(pad({ 4: 1 })).pulses, IN.SPECIAL);
  assert.equal(padToInput(pad({ 6: 1 })).pulses, IN.LIGHT | IN.LOW_LIGHT, 'LT: the throw');
  assert.equal(padToInput(pad({ 5: 1 })).pulses, IN.SUPER);
  assert.equal(padToInput(pad({ 7: 1 })).pulses, IN.HEAVY | IN.LOW_HEAVY, 'RT: the Trasfigurazione');
});
test('a button held over three polls pulses once', () => {
  const g = createGamepad(() => [pad({ 2: 1 })]);
  assert.equal(g.poll().pulses, IN.LIGHT);
  assert.equal(g.poll().pulses, 0);
  assert.equal(g.poll().pulses, 0);
});
test('no pad, null entries, an empty list give zeros', () => {
  for (const list of [[], [null, null], null]) {
    const g = createGamepad(() => list);
    assert.deepEqual(g.poll(), { held: 0, pulses: 0, any: false, back: false }); assert.equal(g.here, false);
  }
});
test('the pad that plays is the one of which a button went down last, wherever it is in the list', () => {
  const thing = pad({}, [-1, -1]), one = pad(), two = pad(), list = [thing, null, one, two], used = [], press = (p, i, on = true) => { p.buttons[i] = { pressed: on, value: +on }; };
  [one.id, two.id] = ['one', 'two']; const g = createGamepad(() => list, { used: (id) => used.push(id) });
  one.axes[0] = 1; assert.equal(g.poll().held, 0, 'nobody has pressed anything: what is in front may be no pad'); assert.equal(g.here, false);
  press(one, 10); assert.deepEqual(g.poll(), { held: IN.RIGHT, pulses: 0, any: true, back: false }, 'also with a button that does nothing in a fight'); press(one, 10, false);
  two.axes[1] = 1; assert.equal(g.poll().held, IN.RIGHT); press(two, 0); assert.deepEqual(g.poll(), { held: IN.DOWN, pulses: IN.LOW_HEAVY, any: true, back: false });
  press(one, 13); assert.deepEqual(g.poll(), { held: IN.RIGHT | IN.DOWN, pulses: 0, any: false, back: false }, 'a direction is a button too, but no "any button"'); assert.deepEqual([...new Set(used)], ['one', 'two']);
});
test('a pad that falls asleep is not here any more, and is again with its next button, also in another place', () => {
  const one = pad({ 2: 1 }), other = pad({}, [1, 0]); let list = [one, other]; const g = createGamepad(() => list);
  assert.equal(g.poll().pulses, IN.LIGHT); assert.equal(g.here, true);
  list = [null, other]; assert.deepEqual(g.poll(), { held: 0, pulses: 0, any: false, back: false }, 'the other one does not take its place by itself'); assert.equal(g.here, false);
  list = [null, other, one]; assert.equal(g.poll().pulses, IN.LIGHT); assert.equal(g.here, true);
  one.connected = false; g.poll(); assert.equal(g.here, false);
});
test('a button still down after a release is not a new press', () => {
  const g = createGamepad(() => [pad({ 2: 1, 9: 1 })]);
  assert.equal(g.poll().pulses, IN.LIGHT);
  g.releaseAll(); // the phone was turned, the page was hidden
  assert.equal(g.poll().pulses, 0); assert.equal(g.takePause(), false);
});
test('Start pauses once', () => {
  const g = createGamepad(() => [pad({ 9: 1 })]);
  g.poll(); assert.equal(g.takePause(), true);
  g.poll(); assert.equal(g.takePause(), false);
});
