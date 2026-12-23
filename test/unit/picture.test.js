import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAhead, loadPicture } from '../../src/render/picture.js';
import { page } from '../helpers/net.js';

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

test('the net is back: the pictures that wait for their turn are asked for at once, and what fails then waits for a second again; one that nobody wants is not', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const net = page(), asked = [], after = (ms) => { asked.length = 0; t.mock.timers.tick(ms); return asked.join(); };
  globalThis.Image = class { removeAttribute() {} set src(v) { asked.push(v.match(/(\w+)\.webp$/)[1]); } };
  try {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((n) => loadPicture(`assets/${n}.webp`)); // the net is away for a minute: the next time would be after 64 seconds
    for (const img of [a, b, c, d]) for (let wait = 1000; wait < 64_000; wait *= 2) { img.onerror(); t.mock.timers.tick(wait); }
    for (const img of [a, b, c]) img.onerror(); c.stop(); assert.equal(after(5000), ''); // d is on its way
    net.back(); assert.equal(asked.join(), 'a,b'); a.onerror(); d.onerror(); assert.equal(after(999), ''); assert.equal(after(1), 'a,d', 'also the one that was on its way then');
    a.onerror(); assert.equal(after(1999), ''); a.now(); assert.equal(asked.join(), 'a', 'he has touched RIPROVA'); a.onerror(); assert.equal(after(1000), 'a');
    b.stop(); a.stop(); d.stop(); net.back(); assert.equal(after(1e6), '');
  } finally { net.close(); delete globalThis.Image; }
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
