import test from 'node:test';
import assert from 'node:assert/strict';
import { createFresh } from '../../src/app/fresh.js';

const page = (build) => `<head>\n<meta name="sb-build" content="${build}">\n</head>`;
function tab(version, served) {
  const kept = new Map(), asks = [];
  const store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  const open = (v) => createFresh({ version: v, store, getPage: async () => { asks.push(v); return served(); } });
  return { open, asks, fresh: open(version) };
}

test('a page of another build is the next one, the same build is not', async () => {
  const { fresh } = tab('aaa', () => page('bbb'));
  assert.equal(fresh.next, null); await fresh.check(); assert.equal(fresh.next, 'bbb');
  const same = tab('aaa', () => page('aaa')).fresh;
  await same.check(); assert.equal(same.next, null);
});
test('each build is asked for once, and a later one again', async () => {
  let build = 'bbb';
  const { fresh, open } = tab('aaa', () => page(build));
  await fresh.check(); fresh.asked();
  const again = open('aaa'); // reloaded, and still the old page
  await again.check(); assert.equal(again.next, null);
  build = 'ccc'; await again.check(); assert.equal(again.next, 'ccc');
});
test('no network, an odd page or a page of the working tree change nothing', async () => {
  for (const served of [() => { throw new Error('offline'); }, () => '', () => '<h1>502</h1>']) {
    const { fresh } = tab('aaa', served);
    await fresh.check(); assert.equal(fresh.next, null);
  }
  const { fresh, asks } = tab('dev', () => page('bbb'));
  await fresh.check(); assert.deepEqual(asks, []); assert.equal(fresh.next, null);
});
