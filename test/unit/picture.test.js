import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPicture } from '../../src/render/picture.js';

test('a picture that fails is asked for again, later and later, until it is there', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const asked = [];
  globalThis.Image = class { set src(v) { asked.push(v); } };
  try {
    const img = loadPicture('assets/x.webp');
    assert.equal(asked.length, 1); assert.match(asked[0], /\/assets\/x\.webp$/);
    img.onerror(); t.mock.timers.tick(999); assert.equal(asked.length, 1); t.mock.timers.tick(1); assert.equal(asked.length, 2);
    img.onerror(); t.mock.timers.tick(1999); assert.equal(asked.length, 2); t.mock.timers.tick(1); assert.equal(asked.length, 3);
    t.mock.timers.tick(60_000); assert.equal(asked.length, 3); // it came
    assert.equal(new Set(asked).size, 1);
  } finally { delete globalThis.Image; }
});
