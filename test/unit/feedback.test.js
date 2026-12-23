import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createFeedback, LIMITS } from '../../src/app/feedback.js';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';

const page = (e) => e.ui.children[0], area = (e) => e.ui.querySelector('textarea'), nick = (e) => e.ui.querySelector('input');
const says = (e) => page(e).all().map((x) => x.textContent), type = (field, text) => { field.value = text; field.fire('input'); };
// The game at its own address, before a server that answers `status` and keeps what comes.
async function at(status, hash = 'seed=1,cpu=off') {
  const got = [], server = { status };
  const e = await boot({ hash, coarse: false, build: 'abc', canonical: 'http://x/', fetch: async (url, how) => {
    if (!how?.method) return { ok: true, text: async () => '' };
    got.push([url, how]); if (server.status === null) throw new TypeError('no network'); return { status: server.status };
  } });
  return { e, got, server };
}

test('FEEDBACK is on the title, the pause and the result, only at the address of the game', async () => {
  for (const canonical of [null, 'http://y/']) assert.ok(!(await boot({ canonical })).buttons().includes('FEEDBACK'));
  const { e } = await at(204); assert.ok(e.buttons().includes('FEEDBACK'));
  e.button('PREMI UN TASTO').click(); assert.ok(!e.buttons().includes('FEEDBACK'), 'not on the choice');
  await e.map(); e.button('SCALA SANTA').click(); e.button('AVANTI').click(); e.button('BOTTE!').click(); e.frame(2); assert.deepEqual(e.buttons(), [], 'not in the fight');
  e.until(() => e.sb.state.phase === 'fight'); e.key('Escape'); assert.ok(e.buttons().includes('FEEDBACK'));
  e.key('Escape'); Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 1 } }); e.until(() => e.sb.screen === 'result'); assert.ok(e.buttons().includes('FEEDBACK'));
});

test('what is sent is the contract and nothing else, and T.feedbackWhat says all of it', async () => {
  const { e, got } = await at(204);
  e.button('FEEDBACK').click(); assert.ok(says(e).includes(T.feedbackWhat)); assert.equal(e.doc.activeElement, area(e));
  type(area(e), '  Manca il Papa \n'); e.button('INVIA').click(); await e.settle();
  const [url, how] = got[0]; assert.equal(url, '/feedback'); assert.equal(how.method, 'POST'); assert.deepEqual(how.headers, { 'Content-Type': 'application/json' }); assert.equal(how.credentials, 'omit');
  assert.deepEqual(JSON.parse(how.body), { text: 'Manca il Papa', ctx: { build: 'abc', screen: 'title', size: '844x390' } });
  assert.ok(e.buttons().includes('PREMI UN TASTO'), 'back where one was'); assert.ok(says(e).includes(T.sent));
  e.button('FEEDBACK').click(); assert.equal(area(e).value, ''); e.button('INDIETRO').click(); assert.ok(!says(e).includes(T.sent), 'said once');

  e.button('PREMI UN TASTO').click(); await e.map(); e.button('SCALA SANTA').click(); e.button('AVANTI').click(); e.button('BOTTE!').click(); e.until(() => e.sb.fps.fight); e.key('Escape');
  e.button('FEEDBACK').click(); type(area(e), 'Il bue è forte'); type(nick(e), 'gino'); e.button('INVIA').click(); await e.settle();
  const { ctx, ...rest } = JSON.parse(got[1][1].body); assert.deepEqual(rest, { text: 'Il bue è forte', nick: 'gino' });
  assert.deepEqual(Object.keys(ctx).sort(), ['build', 'chars', 'fps', 'screen', 'size']); assert.equal(ctx.screen, 'pause'); assert.equal(ctx.chars, e.sb.state.config.chars.join('-')); assert.match(ctx.fps, /^\d+\/\d+$/);
  assert.ok(e.buttons().includes('RIPRENDI')); assert.equal(e.sb.paused, true);
  // the names and the sizes are those that the server takes
  const py = fs.readFileSync('server/feedback.py', 'utf8'), names = py.match(/^CTX = \((.*)\)$/m)[1].match(/\w+/g);
  for (const k of [...Object.keys(ctx), 'level']) assert.ok(names.includes(k), k);
  assert.deepEqual([LIMITS.least, LIMITS.text, LIMITS.nick], [...py.match(/^TEXT = \((\d+), (\d+)\)$/m).slice(1), py.match(/^NICK_MAX = (\d+)$/m)[1]].map(Number));
});

test('what has not gone stays in the field, also when one goes away and comes back, and no new build takes it', async () => {
  const { e, got, server } = await at(429);
  e.button('FEEDBACK').click(); type(area(e), 'ab'); e.button('INVIA').click(); await e.settle(); assert.equal(got.length, 0, 'too short: nothing goes'); assert.equal(e.doc.activeElement, area(e));
  type(area(e), 'Più botte');
  for (const [status, words] of [[429, T.tooMany], [500, T.notSent], [400, T.notSent], [null, T.notSent]]) {
    server.status = status; e.button('INVIA').click(); await e.settle(); assert.ok(says(e).includes(words), String(status)); assert.equal(area(e).value, 'Più botte');
  }
  e.button('INDIETRO').click(); e.button('FEEDBACK').click(); assert.equal(area(e).value, 'Più botte');
  server.status = 204; e.button('INVIA').click(); await e.settle(); assert.ok(says(e).includes(T.sent));
});

test('one at a time, and a server that never answers is a failure', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0; const f = createFeedback({ can: true, post: (url, { signal }) => { calls += 1; return new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('late')))); } });
  f.text = 'ciao'; const first = f.send({}); assert.equal(await f.send({}), null); assert.equal(calls, 1);
  t.mock.timers.tick(10_000); assert.equal(await first, 'failed'); assert.equal(f.text, 'ciao');
});
