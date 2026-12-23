import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAhead, loadPicture } from '../../src/render/picture.js';

test('a picture that fails is asked for again, later and later, until it is there', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const asked = [];
  globalThis.Image = class { removeAttribute(what) { this.emptied = what; } set src(v) { assert.equal(this.emptied, asked.length ? 'src' : undefined, 'WebKit asks for nothing if it is told the same address again'); this.emptied = undefined; asked.push(v); } };
  try {
    const img = loadPicture('assets/x.webp');
    assert.equal(asked.length, 1); assert.match(asked[0], /\/assets\/x\.webp$/);
    img.onerror(); t.mock.timers.tick(999); assert.equal(asked.length, 1); t.mock.timers.tick(1); assert.equal(asked.length, 2);
    img.onerror(); t.mock.timers.tick(1999); assert.equal(asked.length, 2); t.mock.timers.tick(1); assert.equal(asked.length, 3); assert.equal(img.fails, 2, 'who asks counts them');
    t.mock.timers.tick(60_000); assert.equal(asked.length, 3); // it came
    assert.equal(new Set(asked).size, 1);
  } finally { delete globalThis.Image; }
});

test('pictures asked for ahead are urgent, and the browser is told before it is asked; each is given to the first who asks for it, once; those that nobody took are given up when others are asked for ahead', () => {
  const asked = [], made = [];
  globalThis.Image = class { constructor() { made.push(this); } set src(v) { asked.push([v.replace(/^.*\/assets\//, ''), this.fetchPriority ?? 'as ever']); } };
  try {
    loadAhead(['assets/a.webp', 'assets/b.webp']); assert.deepEqual(asked, [['a.webp', 'high'], ['b.webp', 'high']]);
    const a = loadPicture('assets/a.webp'); assert.equal(a, made[0]); assert.equal(asked.length, 2, 'it is the one that was asked for'); assert.equal(typeof a.onerror, 'function', 'and it is asked for again if it fails');
    assert.notEqual(loadPicture('assets/a.webp'), a); assert.deepEqual(asked.at(-1), ['a.webp', 'as ever'], 'the next who asks has one of his own');
    loadAhead(['assets/c.webp']); assert.equal(made[1].onerror, null, 'b: nobody took it'); assert.equal(typeof a.onerror, 'function', 'a: it is of who took it');
    assert.notEqual(loadPicture('assets/b.webp'), made[1]); assert.deepEqual(asked.at(-1), ['b.webp', 'as ever']);
    assert.equal(loadPicture('assets/c.webp'), made.find((img) => img.fetchPriority === 'high' && img !== made[0] && img !== made[1]));
  } finally { loadAhead([]); delete globalThis.Image; }
});
