import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fit, NAME } from '../../src/app/board.js';
import { Board, cleanName, createServer, LIMITS } from '../../server/scores.mjs';
import { climb, first, fought } from '../helpers/climb.js';

const BUILD = '0123456789ab', won = (one) => one.state.result.winner === 0;
// A server with a build that is this checkout, on a port of its own. `ask(...)`: the status, and what it says.
async function server(t, limits, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-'))) {
  const builds = path.join(dir, 'b'), file = path.join(dir, 'scores.json'); if (!fs.existsSync(builds)) { fs.mkdirSync(builds); fs.symlinkSync(process.cwd(), path.join(builds, BUILD)); }
  const s = createServer({ file, builds, limits }); s.listen(0, '127.0.0.1'); await once(s, 'listening'); const { port } = s.address(), stop = () => new Promise((r) => { s.close(r); s.closeAllConnections(); }); t.after(async () => { await stop(); fs.rmSync(dir, { recursive: true, force: true }); });
  const ask = (method, at, body, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({ port, method, path: at, headers: { ...(body !== undefined && { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }), ...headers } }, (res) => { let text = ''; res.setEncoding('utf8'); res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, head: res.headers, text, json: text && JSON.parse(text) })); });
    req.on('error', reject); req.end(body);
  });
  return { dir, builds, file, stop, ask, post: (what) => ask('POST', '/scores', JSON.stringify({ build: BUILD, name: 'Gino', ...what })), board: async () => (await ask('GET', '/scores')).json, lines: () => JSON.parse(fs.readFileSync(file, 'utf8')).lines };
}
const some = first((seed) => climb({ saint: 'bue', as: 'parroco', seed }), ({ all, top }) => !top && all.length >= 2), duel = first((seed) => fought({ saint: 'bue', rival: 'asinello', seed }), won);
const better = [2, 3, 4, 5, 6, 7, 8, 9].map((seed) => fought({ saint: 'babbo', rival: 'asinello', seed: 50 + seed })).filter(won).sort((a, b) => a.worth - b.worth);

test('a climb and a duel are played again and go on the board, each in its ranking, with the points that the server has counted', async (t) => {
  const s = await server(t); assert.deepEqual(await s.board(), { ladder: { chierichetto: { lines: [], from: 0 }, parroco: { lines: [], from: 0 }, inquisitore: { lines: [], from: 0 } }, duel: { chierichetto: {}, parroco: {}, inquisitore: {} } });
  const a = await s.post(some.run); assert.equal(a.status, 200, a.text); assert.deepEqual([a.json.place, a.json.points, a.json.name], [1, some.points, 'Gino']); assert.deepEqual(a.json.board.ladder.parroco, { lines: [['Gino', 'bue', some.points]], from: 0 });
  const b = await s.post({ ...duel.duel, name: ' Pìno  \u202eB. ' }); assert.equal(b.json.name, 'Pìno B.'); assert.deepEqual(b.json.board.duel.parroco, { asinello: { lines: [['Pìno B.', 'bue', duel.worth]], from: 0 } });
  const all = await s.ask('GET', '/scores'); assert.deepEqual(all.json, b.json.board); assert.match(all.head['cache-control'], /max-age=5/); assert.equal((await s.ask('HEAD', '/scores')).text, '');
  assert.deepEqual(s.lines().map((l) => Object.keys(l).sort()), [['id', 'level', 'mode', 'name', 'points', 'saint'], ['id', 'level', 'mode', 'name', 'points', 'rival', 'saint']], 'and nothing else is kept');
  const next = await server(t, {}, fs.cpSync(s.dir, `${s.dir}-2`, { recursive: true, verbatimSymlinks: true }) ?? `${s.dir}-2`); assert.deepEqual(await next.board(), all.json, 'after it begins again, too');
});
test('the points that a page says are not heard, and what does not play out is refused', async (t) => {
  const s = await server(t), [[seed, words], ...rest] = some.run.matches;
  assert.equal((await s.post({ ...some.run, points: 9e9 })).status, 400, 'there is no such thing to say');
  for (const bad of [{ matches: [[seed + 1, words], ...rest] }, { matches: [[seed, `${words} 0`], ...rest] }, { matches: rest }, { matches: [[seed, words]] }, { level: 'inquisitore' }, { saint: 'babbo' }, { saint: 'pippo' }, { from: 1 }, { from: 99 }]) { const r = await s.post({ ...some.run, ...bad }); assert.equal(r.status, 422, JSON.stringify(bad).slice(0, 80)); assert.equal(r.text, ''); }
  assert.equal((await s.post({ ...duel.duel, rival: 'gesu' })).status, 422); assert.equal(fs.existsSync(s.file), false);
});
test('what is no match at all is refused before anything is played', async (t) => {
  const s = await server(t), said = { build: BUILD, name: 'Gino', ...some.run };
  for (const bad of [{ build: 'dev' }, { build: '../../../etc' }, { build: undefined }, { mode: 'lessons' }, { level: '__proto__' }, { level: 7 }, { saint: '../bue' }, { rival: 'bue' }, { matches: [] }, { matches: 'x' }, { matches: [[1]] }, { matches: [['1', '0']] }, { matches: [[1, 0]] }, { matches: Array(101).fill([1, '0']) }, { name: undefined }, { name: '' }, { name: '\u3164' }, { name: 'x'.repeat(17) }, { name: ['a'] }]) assert.equal((await s.post({ ...some.run, ...bad })).status, 400, JSON.stringify(bad).slice(0, 80));
  assert.equal((await s.post({ ...duel.duel, from: 0 })).status, 400);
  for (const body of ['', 'null', '[]', '7', '{', '"x"', '{"__proto__":1}']) assert.equal((await s.ask('POST', '/scores', body)).status, 400, body);
  assert.equal((await s.ask('POST', '/scores', JSON.stringify(said), { 'Content-Type': 'text/plain' })).status, 400, 'the page of another site can send this one'); assert.equal((await s.ask('POST', '/scores', 'x'.repeat(LIMITS.body + 1))).status, 413);
  assert.equal((await s.post({ ...some.run, build: 'ffffffffffff' })).status, 410); for (const [method, at, status] of [['PUT', '/scores', 405], ['GET', '/', 404], ['GET', '/scores/', 404], ['GET', `/scores/${BUILD}`, 204], ['GET', '/scores/ffffffffffff', 404], ['GET', '/scores/..%2f..', 404], ['POST', `/scores/${BUILD}`, 404]]) assert.equal((await s.ask(method, at, method === 'GET' ? undefined : '{}')).status, status, `${method} ${at}`);
  assert.equal((await s.post(some.run)).status, 200, 'and it goes on');
});
test('the same thing sent twice is one line, whatever name it has the second time; of a name against one of them the best stays', async (t) => {
  const s = await server(t); assert.ok(better.length >= 3); const [low, mid] = better, high = better.at(-1); assert.ok(low.worth < mid.worth && mid.worth < high.worth);
  assert.equal((await s.post(mid.duel)).json.place, 1); const twice = await s.post({ ...mid.duel, name: 'Un altro' }); assert.deepEqual([twice.status, twice.json.name, twice.json.place], [200, 'Gino', 1]); assert.equal(s.lines().length, 1);
  const worse = await s.post({ ...low.duel, name: 'GINO' }); assert.deepEqual([worse.json.points, worse.json.name, worse.json.place], [mid.worth, 'Gino', 1]); assert.equal(s.lines().length, 1, 'one name, however it is written');
  assert.equal((await s.post({ ...low.duel, name: 'Pina' })).json.place, 2); assert.deepEqual([(await s.post(high.duel)).json.points, s.lines().length], [high.worth, 2]);
  assert.equal((await s.post({ ...duel.duel, name: 'gino', saint: 'bue' })).json.points, Math.max(high.worth, duel.worth), 'with whom he plays does not divide them'); assert.equal(s.lines().length, 2);
});
test('a hundred are kept, ten are shown, and who is worth the same stands after who was there', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'scores-')), 'scores.json'), board = new Board(file), put = (n, points, more) => board.put({ id: `${n}`, mode: 'ladder', level: 'parroco', name: `n${n}`, saint: 'bue', points, ...more });
  for (let n = 1; n <= 100; n++) assert.equal(put(n, 100 * n).place, 1); let { ladder: { parroco } } = JSON.parse(board.json); assert.equal(parroco.lines.length, 10); assert.deepEqual(parroco.lines[0], ['n100', 'bue', 10000]); assert.equal(parroco.from, 100);
  assert.equal(put(101, 100).place, null, 'no better than the last'); assert.equal(put(102, 150).place, 100); assert.equal(board.lines.length, 100); assert.equal(put(103, 10000).place, 2); ({ ladder: { parroco } } = JSON.parse(board.json)); assert.deepEqual(parroco.lines.slice(0, 2).map(([name]) => name), ['n100', 'n103']);
  assert.equal(put(104, 50, { level: 'inquisitore' }).place, 1); assert.equal(put(105, 50, { mode: 'duel', rival: 'gesu' }).place, 1); assert.equal(put(106, 40, { mode: 'duel', rival: 'babbo', name: 'n105' }).place, 1); assert.deepEqual(new Board(file).lines, board.lines);
  fs.writeFileSync(file, '{"lines":[{"id"'); assert.throws(() => new Board(file), 'a file that is broken is not written over');
});
test('a name or a line is taken off for good, by hand and with the server on', async (t) => {
  const s = await server(t), run = (...args) => spawnSync(process.execPath, ['server/scores.mjs', ...args], { encoding: 'utf8', env: { ...process.env, SCORES_FILE: s.file } }); await s.post({ ...some.run, name: 'Pippò 7' }); await s.post(duel.duel);
  const listed = run('list').stdout.trim().split('\n'); assert.equal(listed.length, 2); assert.match(listed[0], /^[0-9a-f]{16} {2}ladder {2}parroco {2}\d+ {2}bue {2}Pippò 7$/); assert.equal(run('list', 'gino').stdout.trim(), listed[1]);
  assert.match(run('off', 'name', 'PIPPO', '7').stdout, /Pippò 7/); assert.deepEqual((await s.board()).ladder.parroco.lines, []); for (const name of ['Pippò 7', 'p i p p o 7', 'PIPPO7']) assert.equal((await s.post({ ...some.run, name })).status, 403, name);
  const id = listed[1].slice(0, 16); assert.equal(run('off', 'line', id).status, 0); assert.deepEqual((await s.board()).duel.parroco, {}); assert.equal((await s.post({ ...duel.duel, name: 'Un altro' })).status, 403); assert.deepEqual(s.lines(), []);
  assert.equal(run('on', 'line', id).status, 0); assert.equal((await s.post(duel.duel)).status, 200); for (const bad of [['off'], ['off', 'line', '../x'], ['off', 'name'], ['burn', 'name', 'x']]) assert.equal(run(...bad).status, 2, bad.join(' '));
});
test('one at a time, a few wait and the others are told to come again; what takes too long is stopped, and what breaks breaks alone', async (t) => {
  const s = await server(t, { waiting: 2 }), all = await Promise.all(better.slice(0, 3).concat(some).map((one) => s.post(one.duel ?? one.run))); assert.ok(all.filter((r) => r.status === 429).length >= 1, `${all.map((r) => r.status)}`); assert.ok(all.filter((r) => r.status === 200).length >= 2); assert.equal((await s.post(some.run)).status, 200);
  const slow = await server(t, { time: 1 }); assert.equal((await slow.post(some.run)).status, 503);
  const odd = path.join(slow.builds, 'aaaaaaaaaaaa/src/sim'); fs.mkdirSync(odd, { recursive: true }); fs.writeFileSync(path.join(odd, 'judge.js'), 'export class Refused extends Error {}\nexport function judge() { throw new TypeError("no"); }\n'); fs.writeFileSync(path.join(odd, 'package.json'), '{"type":"module"}');
  const last = await server(t, {}, slow.dir); const error = t.mock.method(console, 'error', () => {}); assert.equal((await last.post({ ...some.run, build: 'aaaaaaaaaaaa' })).status, 503); assert.equal(error.mock.callCount(), 1); assert.equal((await last.post(some.run)).status, 200);
});
test('a name is what is seen of it, and the page cuts it as the server counts it', () => {
  for (const [said, kept] of [['  Gino   il  Bello ', 'Gino il Bello'], ['a\n\x1b[31mb', 'a [31mb'], ['Ali\u202egro\u2066', 'Aligro'], ['Zoë', 'Zoë'], ['e\u0301'.repeat(3), 'ééé'], [`a${'\u0301'.repeat(40)}`, 'á\u0301\u0301'], ['👨‍👩‍👧 e ❤️', '👨‍👩‍👧 e ❤️'], ['a\u200db', 'ab'], ['<b>x</b>', '<b>x</b>'], ['مريم', 'مريم'], ['x\u0378', 'x\u0378']]) assert.equal(cleanName(said), kept, JSON.stringify(said));
  for (const bad of ['', '  ', '\u200b', '\u3164\u115f', '\u2800', '\ud800', 'x'.repeat(17), '👍'.repeat(17), 'x'.repeat(600), null, 7]) assert.throws(() => cleanName(bad), (e) => e.status === 400, JSON.stringify(bad));
  assert.equal(NAME, LIMITS.name); for (const long of ['x'.repeat(40), '👨‍👩‍👧'.repeat(20), 'e\u0301'.repeat(30)]) assert.equal(cleanName(fit(long)), long.normalize('NFC').slice(0, long.normalize('NFC').length * 16 / [...new Intl.Segmenter().segment(long)].length));
});
