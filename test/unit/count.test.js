import test from 'node:test';
import assert from 'node:assert/strict';
import { createCount } from '../../src/app/count.js';
import { boot } from '../helpers/dom.js';

const PAGE = { hash: 'seed=7,cpu=parroco,p1=babbo,p2=bue', coarse: false, canonical: 'http://x/', build: '0123456789ab' };
async function played(opts, how = async () => ({ ok: true, status: 204, text: async () => '', json: async () => ({}) })) {
  const asked = [], e = await boot({ ...PAGE, ...opts, fetch: async (url, more) => { if (String(url).startsWith('/conta/')) asked.push([url, more]); return how(url); } }); return Object.assign(e, { asked, urls: () => asked.map(([url]) => url) });
}
const fight = async (e, ...buttons) => { for (const b of buttons) e.button(b).click(); e.until(() => e.sb.state.phase === 'fight'); for (let i = 0; i < 5; i++) await e.settle(); };

test('a page that has started is counted once, and each match when it begins: which it is, and nothing of who plays', async () => {
  const { T } = await import('../../src/data/strings.js'), e = await played(); await e.settle(); assert.deepEqual(e.urls(), ['/conta/apre']);
  for (const b of [T.pressAny, T.duel, T.go]) e.button(b).click(); await e.settle(); assert.equal(e.urls().length, 1, 'it has not begun yet'); await fight(e, T.go); assert.deepEqual(e.urls().slice(1), ['/conta/sfida/parroco/babbo-bue']); e.ticks(300); await e.settle(); assert.equal(e.urls().length, 2, 'once');
  for (const [, more] of e.asked) assert.deepEqual(more, { method: 'GET', cache: 'no-store', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' });
});
test('what is not published is not counted; nor two people, the computer alone, or a lesson', async () => {
  for (const opts of [{ build: undefined }, { build: 'dev' }, { canonical: 'http://y/' }, { release: 'v1' }]) { const e = await played(opts), { T } = await import('../../src/data/strings.js'); await fight(e, T.pressAny, T.duel, T.go, T.go); assert.deepEqual(e.urls(), []); }
  const asked = [], c = createCount({ on: true, ask: async (url) => { asked.push(url); } }), one = (cpu, tick = 1) => ({ tick, config: { chars: ['bue', 'gesu'], cpu } }); for (const cpu of [[null, null], ['parroco', null], ['parroco', 'parroco']]) c.match(one(cpu)); c.match(one([null, 'parroco'], 2)); await null; await null; assert.deepEqual(asked, []);
  c.match(one([null, 'inquisitore']), {}); await null; await null; assert.deepEqual(asked, ['/conta/scala/inquisitore/bue-gesu']);
});
test('it does not go: nothing is said and nothing breaks', async () => {
  const lost = []; const seen = (e) => lost.push(e); process.on('unhandledRejection', seen);
  try { for (const ask of [() => { throw new TypeError('no'); }, async () => { throw new TypeError('no network'); }]) createCount({ on: true, ask }).opened(); await new Promise((r) => { setTimeout(r, 20); }); assert.deepEqual(lost, []); } finally { process.off('unhandledRejection', seen); }
});
