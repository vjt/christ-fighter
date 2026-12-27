import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../../server/scores.mjs';
import { createBoard, WORDS } from '../../src/app/board.js';
import { climb, first, fought } from '../helpers/climb.js';
import { storageOf } from '../helpers/dom.js';

// What was played without a net, and waits on the device until the board has it (src/app/board.js): each visit of the page is a board of its own over the same store.
const BOARD = { ladder: {}, duel: {} }, isWait = (k) => k.startsWith('sb-wait '), later = setTimeout, calm = () => new Promise((r) => { later(r, 5); });
const run = (n, more) => ({ mode: 'duel', saint: 'babbo', level: 'parroco', rival: 'bue', matches: [[n, `${n}*5 0`]], points: 1000 * n, ladder: null, over: true, counts: true, ...more });
const seeds = (said) => said.map((s) => s.matches[0][0]);
// A server: `how` it is, for all or by what was sent. 'cut': nobody is there; 'slow': it never answers; 'torn': it takes what comes, and the net breaks in the middle of the answer; or a status. `took`: what it has taken; `most`: how many were on their way at once.
function server(how = 200) {
  const s = { how, said: [], took: [], now: 0, most: 0, looks: 200, async ask(url, { method, body, signal }) {
    const said = body && JSON.parse(body), is = method === 'POST' ? (typeof s.how === 'function' ? s.how(said) : s.how) : s.how === 'cut' ? 'cut' : s.looks; if (said) { s.said.push(said); s.now += 1; s.most = Math.max(s.most, s.now); }
    try {
      await null; if (is === 'cut') throw new TypeError('no network'); if (is === 'slow') await new Promise((_, no) => { signal.addEventListener('abort', () => no(new Error('aborted'))); });
      if (said && (is === 200 || is === 'torn')) s.took.push(said); return { status: is === 'torn' ? 200 : is, json: async () => { if (is === 'torn') throw new TypeError('the net broke off'); return said ? { name: said.name, place: 1, points: 5, board: BOARD } : BOARD; } };
    } finally { if (said) s.now -= 1; }
  } }; return s;
}
const visit = (s, all, { build = 'one', room, store = storageOf(all, room) } = {}) => { const went = []; return Object.assign(createBoard({ store, build, ask: s.ask, changed: (to) => went.push(to) }), { went }); };
const named = (...more) => new Map([['sb-name', 'Gino'], ...more]), waits = (all) => [...all.keys()].filter(isWait).sort().map((k) => JSON.parse(all.get(k)).said);
// Played on a visit without a net, and closed.
async function away(all, ...runs) { const b = visit(server('cut'), all); for (const r of runs) assert.equal(b.after(r), 'board'); await calm(); return b; }
// The clock is moved by hand: what is asked for again waits for it, and nothing goes on asking when the test is over.
const byHand = (t) => t.mock.timers.enable({ apis: ['setTimeout'] });

test('what cannot be sent is kept as it would have been sent, with its build, and goes at the next visit, from a page of another build, the oldest first and one at a time', async (t) => {
  byHand(t); const all = named(), here = server(); visit(here, named()).after(run(1)); await calm(); await away(all, run(1), run(2), run(3, { mode: 'ladder', from: 2, rival: undefined })); assert.equal(waits(all).length, 3); assert.deepEqual(waits(all)[0], here.said[0], 'nothing more, and nothing less');
  const s = server(), b = visit(s, all, { build: 'two' }); for (let i = 0; i < 4; i++) await calm(); assert.deepEqual(seeds(s.took), [1, 2, 3]); assert.deepEqual(s.took.map((x) => x.build), ['one', 'one', 'one']); assert.equal(s.took[2].from, 2); assert.equal(s.most, 1); assert.deepEqual(waits(all), []); assert.equal(b.waits, false);
  const again = server(); visit(again, all); await calm(); assert.deepEqual(again.said, []);
});
for (const how of ['cut', 'slow', 'torn', 500, 502, 503, 504, 429]) test(`a server that does not take it, ${how}: it stays on the device, and is sent again until it is taken`, async (t) => {
  byHand(t); const all = named(); await away(all, run(1), run(2)); const s = server(how); visit(s, all); await calm(); if (how === 'slow') { t.mock.timers.tick(20_000); await calm(); }
  assert.deepEqual(seeds(s.said), [1], 'the next waits behind it'); assert.equal(waits(all).length, 2); t.mock.timers.tick(1000); await calm(); assert.deepEqual(seeds(s.said), [1, 1]);
  const next = server(); visit(next, all); await calm(); await calm(); assert.deepEqual(seeds(next.took), [1, 2]); assert.deepEqual(waits(all), []);
});
for (const how of [400, 404, 405, 410, 413, 422, 501]) test(`a server that says that it never will, ${how}: it is thrown away, that one alone`, async (t) => {
  byHand(t); const all = named(); await away(all, run(1), run(2), run(3)); const s = server((said) => (seeds([said])[0] === 2 ? how : 200)); visit(s, all); for (let i = 0; i < 4; i++) await calm(); assert.deepEqual(seeds(s.took), [1, 3]); assert.deepEqual(seeds(s.said), [1, 2, 3]); assert.deepEqual(waits(all), []);
});
test('a name that is refused loses nothing: what has another name goes, the rest waits for a new one, also on another visit', async (t) => {
  byHand(t); const all = named(), bad = (said) => (said.name === 'Gino' ? 403 : 200); await away(all, run(1), run(2)); all.set('sb-name', 'Pina'); await away(all, run(3)); assert.equal(waits(all).length, 3);
  const s = server(bad), b = visit(s, all); for (let i = 0; i < 4; i++) await calm(); assert.deepEqual(seeds(s.took), [3]); assert.deepEqual(seeds(waits(all)), [1, 2]); assert.deepEqual(b.went.at(-1), '', 'the last one went'); t.mock.timers.tick(100_000); await calm(); assert.equal(s.said.length, 3, 'the same name is not asked about again and again');
  const next = server(bad), c = visit(next, all); for (let i = 0; i < 4; i++) await calm(); assert.equal(c.went.at(-1), 'name', 'he is asked for another'); assert.equal(waits(all).length, 2);
});
test('a line that was taken off is refused whatever its name: it does not stand in the way of the others, and goes when that name is taken for another', async (t) => {
  byHand(t); const all = named(); await away(all, run(1), run(2)); const s = server((said) => (seeds([said])[0] === 1 ? 403 : 200)); visit(s, all); for (let i = 0; i < 4; i++) await calm(); assert.deepEqual(seeds(s.took), [2]); assert.deepEqual(waits(all), []);
});
test('it goes when the net is back, when the board answers, after a match, and when he comes back to a page that he had left', async (t) => {
  byHand(t); const on = {}; globalThis.window = { addEventListener: (what, fn) => { on[what] = fn; }, removeEventListener() {} }; globalThis.document = { visibilityState: 'visible', addEventListener: (what, fn) => { on[what] = fn; } }; t.after(() => { delete globalThis.window; delete globalThis.document; });
  for (const [when, what] of Object.entries({ net: () => on.online(), board: (b) => b.look(), match: (b) => b.after(run(2)), back: () => on.visibilitychange() })) {
    const all = named(), s = server('cut'), b = visit(s, all); b.after(run(1)); await calm(); assert.equal(waits(all).length, 1); s.how = 200; await calm(); assert.deepEqual(s.took, []); what(b); await calm(); await calm(); assert.equal(seeds(s.took)[0], 1, when); assert.deepEqual(waits(all), [], when);
  }
});
for (const how of [503, 429]) test(`a server that shows the board and takes nothing, ${how}: with the board open it is asked after twice the wait each time, and the page goes on saying so`, async (t) => {
  byHand(t); let now = 0; t.mock.method(performance, 'now', () => now); const all = named(), s = server(how); let b = null, looks = 0; const ask = (url, more) => { if (!more.method) looks += 1; return s.ask(url, more); }; b = createBoard({ store: storageOf(all), build: 'one', ask, changed: () => b.look() }); b.look(); b.after(run(1));
  for (let i = 0; i < 300; i++) { await calm(); now += 1000; t.mock.timers.tick(1000); } await calm(); assert.ok(looks > 3, `${looks} looks`); assert.equal(s.said.length, 9, 'at 0, 1, 3, 7, 15, 31, 63, 127 and 255 seconds'); assert.equal(waits(all).length, 1);
});
test('no room: it goes from the page that is open, which says that it would be lost with it; as soon as there is room it is kept', async (t) => {
  byHand(t); const all = named(), long = 'x'.repeat(5000); let room = 6000; const s = server('cut'), b = visit(s, all, { room: () => room }), big = (n) => run(n, { matches: [[n, long]] });
  assert.equal(b.after(big(1)), 'board'); assert.equal(b.waits, false); assert.equal(b.after(big(2)), 'board', 'the game goes on'); await calm(); assert.deepEqual(seeds(waits(all)), [1]); assert.equal(b.waits, true, 'this page is not to be loaded again');
  s.how = (said) => (seeds([said])[0] === 1 ? 200 : 503); t.mock.timers.tick(1000); await calm(); await calm(); assert.deepEqual(seeds(waits(all)), [2], 'the place of the first'); assert.equal(b.waits, false); s.how = 200; t.mock.timers.tick(5000); await calm(); assert.deepEqual(seeds(s.took), [1, 2]); assert.deepEqual(waits(all), []);
});
test('a store that is not there, that is forbidden, that is thrown away in the middle, or that has something else in it: the game goes on, and what was played goes from the page', async (t) => {
  byHand(t); const no = () => { throw new Error('forbidden'); }, forbidden = new Proxy({}, { get: () => no, ownKeys: no });
  for (const store of [null, forbidden]) { const s = server('cut'), b = visit(s, null, { store }); assert.equal(b.after(run(1)), 'name', 'no name is kept either'); assert.equal(b.waits, false); s.how = 200; }
  const all = named(), s = server('cut'), b = visit(s, all); b.after(run(1)); await calm(); all.clear(); s.how = 200; t.mock.timers.tick(1000); await calm(); assert.deepEqual(seeds(s.took), [1]); assert.equal(b.waits, false);
  const odd = named(['sb-wait 1 a', '{"points":1,"sa'], ['sb-wait 2 b', 'null'], ['sb-wait 3 c', '7'], ['sb-waiter', 'of somebody else']), n = server(); await away(odd, run(4)); visit(n, odd); await calm(); await calm(); assert.deepEqual(seeds(n.took), [4]); assert.deepEqual([...odd.keys()].filter((k) => k.startsWith('sb-wait')), ['sb-waiter']);
});

// And before the server that there is, with matches that were played.
const BUILD = '0123456789ab', won = (one) => one.state.result.winner === 0, duel = first((seed) => fought({ saint: 'bue', rival: 'asinello', seed }), won), stairs = first((seed) => climb({ saint: 'bue', as: 'parroco', seed }), ({ all, top }) => !top && all.length >= 2);
const played = [{ ...duel.duel, points: duel.worth }, { ...stairs.run, points: stairs.points }];
async function real(t) {
  byHand(t); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-')), builds = path.join(dir, 'b'), file = path.join(dir, 'scores.json'); fs.mkdirSync(builds); fs.symlinkSync(process.cwd(), path.join(builds, BUILD)); const s = createServer({ file, builds }); s.listen(0, '127.0.0.1'); await once(s, 'listening');
  t.after(async () => { await new Promise((r) => { s.close(r); s.closeAllConnections(); }); fs.rmSync(dir, { recursive: true, force: true }); }); const to = `http://127.0.0.1:${s.address().port}`;
  return { builds, lines: () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).lines.map((l) => [l.mode, l.name, l.points]) : []), ask: (url, { method, headers, body, signal }) => fetch(to + url, { method, headers, body, signal }) };
}
const until = async (what, fn) => { for (let i = 0; !fn(); i++) { assert.ok(i < 2000, `it never came: ${what}`); await calm(); } }, LINES = [['duel', 'Gino', duel.worth], ['ladder', 'Gino', stairs.points]];
test('the server has taken it and the page was closed before it said so: it is sent again, and there is one line of it', async (t) => {
  const s = await real(t), all = named(), runs = played.map((p) => ({ ...p })); let answered = 0; const torn = async (...a) => { const r = await s.ask(...a); await r.text(); answered += 1; throw new TypeError('closed'); };
  const b = visit({ ask: torn }, all, { build: BUILD }); for (const r of runs) b.after(r); await until('the answer', () => answered); assert.deepEqual(s.lines(), [LINES[0]]); assert.equal(waits(all).length, 2, 'the page does not know');
  visit(s, all, { build: 'ffffffffffff' }); await until('both', () => !waits(all).length); assert.deepEqual(s.lines().sort(), LINES);
});
test('two pages that are open at once send the same: there is one line of each, nothing is left, and neither writes over the other', async (t) => {
  const s = await real(t), all = named(), cut = server('cut'), a = visit(cut, all, { build: BUILD }), b = visit(cut, all, { build: BUILD }); a.after({ ...played[0] }); b.after({ ...played[1] }); await calm(); assert.equal(waits(all).length, 2);
  const two = [visit(s, all), visit(s, all)]; await until('all of it', () => !waits(all).length && s.lines().length === 2); await until('both pages', () => two.every((p) => p.went.length >= 2)); assert.deepEqual(s.lines().sort(), LINES); assert.deepEqual(waits(all), []);
});
test('a build that the server has no more: what was played on it is thrown away, and he is told', async (t) => {
  const s = await real(t), all = named(); const b = visit(server('cut'), all, { build: 'eeeeeeeeeeee' }); b.after({ ...played[0] }); await calm(); fs.symlinkSync(process.cwd(), path.join(s.builds, 'dddddddddddd')); const c = visit(server('cut'), all, { build: 'dddddddddddd' }); c.after({ ...played[1] }); await calm(); assert.equal(waits(all).length, 2);
  visit(s, all, { build: BUILD }); await until('both', () => !waits(all).length); assert.deepEqual(s.lines(), [LINES[1]]); assert.ok(WORDS.tooOld);
});
