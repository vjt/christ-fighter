import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../../src/app/board.js';
import { ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';

const NONE = { lines: [], from: 0 }, LEVELS = ['chierichetto', 'parroco', 'inquisitore'], of = (make) => Object.fromEntries(LEVELS.map((l) => [l, make(l)]));
const board = ({ ladder = {}, duel = {} } = {}) => ({ ladder: of((l) => ladder[l] ?? NONE), duel: of((l) => duel[l] ?? {}) });
const ten = Array.from({ length: 10 }, (_, i) => [`Santo ${i + 1}`, 'gesu', 100_000 - 100 * i]);
// The game at its own address, before a server that has `box.board` and answers what is sent with `box.status` and `box.says`; null: there is no net.
async function at(box = {}, opts = {}) {
  Object.assign(box, { status: 200, board: board(), sent: [], asked: 0, ...box });
  const e = await boot({ hash: 'seed=7,cpu=parroco,p1=babbo,p2=bue', coarse: false, build: 'abc', canonical: 'http://x/', ...opts, fetch: async (url, how) => {
    if (url !== '/scores') return { ok: true, text: async () => box.page ?? '' };
    if (box.status === null) throw new TypeError('no network');
    if (how.method !== 'POST') { box.asked += 1; if (box.none) return { status: box.none }; return { status: 200, json: async () => box.board }; }
    const said = JSON.parse(how.body); box.sent.push(said); return { status: box.status, json: async () => ({ name: said.name, place: 1, points: 0, board: box.board, ...box.says }) };
  } }); return Object.assign(e, { box });
}
const calm = async (e, n = 12) => { for (let i = 0; i < n; i++) await e.settle(); };
const there = async (e, what) => { for (let i = 0; !what(); i++) { assert.ok(i < 500, `it does not come: ${e.buttons()}`); await e.settle(); } };
const page = (e) => e.ui.children[0], field = (e) => e.ui.querySelector('input'), says = (e) => page(e).all().map((x) => x.textContent), type = (e, text) => { field(e).value = text; field(e).fire('input'); };
const told = (e, ...words) => words.every((w) => says(e).some((t) => t?.includes(w))); // among what is said under the lines, or in their place
const rows = (e) => e.ui.querySelectorAll('li').map((li) => li.children.map((c) => (c.className === 'whom' ? c.getAttribute('aria-label') : c.textContent)).join(' | ')), lit = (e) => e.ui.querySelectorAll('.mine').map((li) => li.children[0].textContent);
const pressed = (e, label) => e.button(label).getAttribute('aria-pressed');
// The round that goes on is the last of the match, and he wins it, or loses it after a few blows.
const ends = (e, winner) => { const s = e.sb.state, [me, him] = s.fighters; him.carisma.used = true; s.wins = winner === 0 ? [1, 0] : [0, 1]; him.hp -= 300; e.ticks(1); (winner === 0 ? him : me).hp = 0; e.until(() => e.sb.screen !== 'fight'); };
const toDuel = async (e) => { for (const b of [T.pressAny, T.duel, T.go, T.go]) e.button(b).click(); e.until(() => e.sb.state.phase === 'fight'); await calm(e); };
const toLadder = async (e) => { e.button(T.pressAny).click(); await e.map(); e.button(T.ladder).click(); };
const rung = async (e) => { e.button(T.next).click(); e.button(T.go).click(); e.until(() => e.sb.state.phase === 'fight'); await calm(e); };

test('everybody has his name on it', () => { assert.deepEqual(Object.keys(WORDS.saints), ROSTER_ORDER); });
test('the board is on the title, only at the address of the game; both its pages, a ranking for each difficulty, and who has beaten one of them', async () => {
  for (const canonical of [null, 'http://y/']) assert.ok(!(await boot({ canonical })).buttons().includes(T.board));
  const e = await at({ board: board({ ladder: { parroco: { lines: ten, from: 0 }, inquisitore: { lines: [['<img src=x onerror=1>', 'bue', 4_600_000]], from: 0 } }, duel: { parroco: { asinello: { lines: [['Pina', 'babbo', 300_000]], from: 0 }, bue: { lines: [['Gino', 'babbo', 310_000], ['Pina', 'bue', 290_000]], from: 0 } } } }) });
  assert.equal(e.box.asked, 0, 'nobody has asked for it'); e.button(T.board).click(); await there(e, () => rows(e).length); assert.equal(e.box.asked, 1);
  assert.equal(rows(e).length, 10); assert.equal(rows(e)[0], '1 | Santo 1 | Gesù | 100.000'); assert.equal(pressed(e, WORDS.ladder), 'true'); assert.equal(pressed(e, T.levels.parroco), 'true'); assert.deepEqual(lit(e), []);
  e.button(T.levels.inquisitore).click(); assert.deepEqual(rows(e), ['1 | <img src=x onerror=1> | Il Bue | 4.600.000'], 'as text'); e.button(T.levels.chierichetto).click(); assert.ok(says(e).includes(WORDS.nobody));
  e.button(T.levels.parroco).click(); e.button(WORDS.duel).click(); assert.deepEqual(rows(e), ['1 | Gino | Il Bue, con Babbo Natale | 310.000', '2 | Pina | L’Asinello, con Babbo Natale | 300.000', '3 | Pina | Il Bue, con Il Bue | 290.000']);
  e.button(`${WORDS.beaten} L’Asinello`).click(); assert.deepEqual(rows(e), ['1 | Pina | L’Asinello, con Babbo Natale | 300.000']); e.button(`${WORDS.beaten} Gesù`).click(); assert.ok(says(e).includes(WORDS.nobody)); e.button(WORDS.all).click(); assert.equal(rows(e).length, 3);
  assert.equal(e.box.asked, 1, 'to look around asks for nothing'); e.button(T.back).click(); assert.ok(e.buttons().includes(T.pressAny));
});
test('the faces of who was beaten stand in a column that scrolls: up and down choose one of them, left goes out; who is chosen comes in sight, and nothing moves for what else is pressed', async () => {
  const e = await at({ board: board({ ladder: { parroco: { lines: ten, from: 0 } } }) }), faces = () => e.ui.querySelector('.faces'), of = (id) => `${WORDS.beaten} ${WORDS.saints[id]}`, focused = () => e.doc.activeElement.getAttribute('aria-label') ?? e.doc.activeElement.textContent;
  e.button(T.board).click(); await there(e, () => rows(e).length); e.button(WORDS.duel).click(); e.frame(2); assert.equal(e.inSight, undefined);
  e.button(WORDS.all).focus(); e.key('ArrowDown'); e.key('ArrowDown'); e.frame(2); assert.equal(focused(), of('gesu')); assert.equal(pressed(e, of('gesu')), 'true'); assert.equal(e.inSight, e.button(of('gesu')));
  faces().scrollTop = 120; e.frame(2); e.inSight = null; e.button(T.levels.inquisitore).click(); assert.notEqual(faces().scrollTop, 120, 'another page'); e.frame(2); assert.equal(faces().scrollTop, 120); assert.equal(e.inSight, null);
  e.button(of('gesu')).focus(); e.key('ArrowLeft'); assert.equal(focused(), T.back); assert.equal(pressed(e, of('gesu')), 'true');
});
test('a line of somebody that this page does not know yet breaks nothing', async () => {
  const e = await at({ board: board({ ladder: { parroco: { lines: [['Gino', 'melchiorre', 5]], from: 0 } }, duel: { parroco: { melchiorre: { lines: [['Pina', 'bue', 7]], from: 0 } } } }) });
  e.button(T.board).click(); await there(e, () => rows(e).length); assert.deepEqual(rows(e), ['1 | Gino | melchiorre | 5']); e.button(WORDS.duel).click(); assert.deepEqual(rows(e), ['1 | Pina | melchiorre, con Il Bue | 7']);
});
test('a duel that is won asks for his name by itself, the first time; what he has pressed goes, the board opens, and his line is lit when it is there', async () => {
  const e = await at(); await toDuel(e); assert.equal(e.box.asked, 1, 'the board comes before the end of the match'); ends(e, 0); assert.equal(e.sb.screen, 'result');
  const points = e.sb.done.points, line = `${String(points).replace(/\B(?=(\d{3})+$)/g, '.')} ${T.points}`; assert.ok(points > 300_000); assert.ok(field(e)); assert.ok(says(e).includes(line)); assert.ok(says(e).includes(WORDS.read)); assert.equal(e.doc.activeElement, field(e));
  e.button(WORDS.send).click(); await calm(e); assert.deepEqual(e.box.sent, [], 'without a name nothing goes');
  e.box.says = { place: 2, points }; e.box.board = board({ duel: { parroco: { bue: { lines: [['Pina', 'gesu', points + 100], ['Gino', 'babbo', points]], from: 0 }, gesu: { lines: [['Gino', 'babbo', 5]], from: 0 } } } });
  type(e, '  Gino '); const send = e.button(WORDS.send); send.click(); send.click(); assert.ok(says(e).includes(WORDS.sending)); assert.ok(!field(e), 'the board is open'); await there(e, () => lit(e).length); assert.ok(!says(e).includes(WORDS.sending)); assert.equal(e.box.sent.length, 1, 'two presses, one line');
  const [{ matches, ...sent }] = e.box.sent; assert.deepEqual(sent, { build: 'abc', name: 'Gino', mode: 'duel', saint: 'babbo', level: 'parroco', rival: 'bue' }); assert.equal(matches.length, 1); assert.equal(matches[0][0], e.sb.state.config.seed); assert.match(matches[0][1], /^0\*/);
  assert.equal(pressed(e, `${WORDS.beaten} Il Bue`), 'true'); assert.deepEqual(lit(e), ['2']); e.button(WORDS.all).click(); assert.deepEqual([rows(e).length, lit(e)], [3, ['2']]);
  e.button(T.back).click(); assert.ok(e.buttons().includes(T.rematch)); assert.ok(!e.buttons().includes(T.toBoard), 'once');
});
test('the name is asked for once: from then on what he wins goes by itself and the board opens; and he may take another name', async () => {
  const e = await at(), again = () => { e.button(T.rematch).click(); e.button(T.go).click(); e.until(() => e.sb.state.phase === 'fight'); }, names = () => e.box.sent.map((s) => s.name); await toDuel(e); ends(e, 0); type(e, 'Gino'); e.button(WORDS.send).click(); await calm(e); e.button(T.back).click();
  again(); ends(e, 0); assert.ok(!field(e)); assert.equal(pressed(e, `${WORDS.beaten} Il Bue`), 'true'); assert.ok(says(e).includes(WORDS.sending)); assert.equal(e.doc.activeElement.textContent, T.back, 'one press goes on'); await calm(e); assert.deepEqual(names(), ['Gino', 'Gino']);
  e.button(T.back).click(); e.button(T.rename).click(); assert.equal(field(e).value, 'Gino'); type(e, 'Pina'); e.button(WORDS.keep).click(); await calm(e); assert.equal(e.box.sent.length, 2, 'what has gone has gone'); assert.ok(e.buttons().includes(T.rematch));
  again(); ends(e, 0); await calm(e); assert.deepEqual(names(), ['Gino', 'Gino', 'Pina']); e.button(T.back).click(); again(); ends(e, 1); assert.ok(e.buttons().includes(T.rematch), 'what is lost has no points, and shows no board');
});
test('where there is no board nobody is asked for a name; where it did not come he is', async () => {
  for (const [none, asked] of [[404, false], [405, false], [501, false], [503, true]]) { const e = await at({ none }); await toDuel(e); ends(e, 0); assert.equal(!!field(e), asked, `${none}`); }
});
test('a board that comes later than what he has sent does not put an older one in its place', async () => {
  const { createBoard } = await import('../../src/app/board.js'), old = []; let made = 0; const line = [['Gino', 'babbo', 9]], b = createBoard({ store: { getItem: () => 'Gino' }, build: 'x', changed: () => { made += 1; }, ask: (url, how) => (how.method === 'POST' ? Promise.resolve({ status: 200, json: async () => ({ name: 'Gino', place: 1, points: 9, board: board({ ladder: { parroco: { lines: line, from: 0 } } }) }) }) : new Promise((r) => { old.push(() => r({ status: 200, json: async () => board() })); })) });
  const quiet = async () => { for (let i = 0; i < 20; i++) await null; };
  b.look(); assert.equal(b.after({ mode: 'ladder', level: 'parroco' }), 'board'); await quiet(); assert.equal(made, 1); assert.equal(old.length, 1); old[0](); await quiet(); assert.equal(made, 1);
});
test('a duel that is lost, or against nobody, has nothing to put there', async () => {
  const e = await at(); await toDuel(e); ends(e, 1); assert.equal(e.sb.screen, 'result'); assert.ok(!e.buttons().includes(T.toBoard)); assert.ok(!says(e).some((t) => t?.includes(T.points)));
  const off = await at({}, { hash: 'seed=7,cpu=off,p1=babbo,p2=bue' }); await toDuel(off); ends(off, 0); assert.ok(!off.buttons().includes(T.toBoard)); assert.equal(off.box.asked, 0);
});
test('the climb is over: he is asked for his name by itself, once; who does not want goes on from there, and begins again with nothing', async () => {
  const e = await at(); await toLadder(e); await rung(e); ends(e, 0); assert.equal(e.sb.screen, 'rung'); await rung(e); ends(e, 1); assert.equal(e.sb.screen, 'result'); assert.ok(field(e)); const { points, matches } = e.sb.done; assert.equal(matches.length, 2);
  e.button(T.back).click(); assert.ok(e.buttons().includes(T.retry)); assert.ok(e.buttons().includes(T.toBoard)); e.button(T.toBoard).click(); e.box.says = { place: 37, points }; e.box.board = board({ ladder: { parroco: { lines: ten, from: 0 } } });
  type(e, 'Gino'); field(e).fire('keydown', { key: 'Enter' }); await there(e, () => rows(e).length); assert.equal(rows(e).length, 11); assert.deepEqual(lit(e), ['37'], 'under the ten'); assert.equal(e.box.sent[0].from, 0); assert.equal(e.box.sent[0].matches.length, 2);
  e.button(T.back).click(); e.button(T.retry).click(); e.button(T.go).click(); e.until(() => e.sb.state.phase === 'fight'); ends(e, 1); assert.ok(!field(e), 'his name is known'); assert.ok(e.sb.done.points < points); await calm(e); assert.equal(e.box.sent[1].from, 1); assert.equal(e.box.sent[1].matches.length, 1);
});
test('at the top he is asked too, when the film is over or there is none; and who is not worth a place among the hundred too', async () => {
  const e = await at(); await toLadder(e); for (let i = 0; i < ladderOf('babbo').length; i++) { await rung(e); ends(e, 0); } if (e.sb.screen === 'ending') e.key('Escape'); assert.equal(e.sb.screen, 'summit'); assert.ok(field(e)); e.button(T.back).click(); assert.ok(e.buttons().includes(T.toBoard));
  const full = await at({ board: board({ ladder: { parroco: { lines: ten, from: 50_000_000 } } }) }); await toLadder(full); await rung(full); ends(full, 1); assert.equal(full.sb.screen, 'result'); assert.ok(field(full));
});
test('there is no net: it stays, the page says so, and it goes when the net is back; a new build does not take it, if the browser has it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const lost = async (opts) => { const e = await at({}, opts); await toDuel(e); ends(e, 0); e.box.status = null; type(e, 'Gino'); e.button(WORDS.send).click(); await calm(e); assert.deepEqual(e.box.sent, []); return e; };
  const e = await lost(); assert.ok(told(e, WORDS.noNet, WORDS.one)); assert.ok(!told(e, WORDS.loose)); e.button(T.back).click(); t.mock.timers.tick(1000); await calm(e); assert.deepEqual(e.box.sent, []); e.box.status = 200; t.mock.timers.tick(2000); await calm(e); assert.equal(e.box.sent.length, 1); assert.ok(e.buttons().includes(T.rematch), 'who has gone on is left alone');
  const renews = async (one) => { one.box.page = '<meta name="sb-build" content="bbb">'; one.doc.fire('visibilitychange'); await calm(one); one.button(T.changeSaint).click(); assert.equal(one.sb.screen, 'select'); return one.reloads; }, none = await lost({ local: null });
  assert.ok(told(none, WORDS.noNet, WORDS.loose), 'it is told that it goes with the page'); none.button(T.back).click(); assert.equal(await renews(none), 0, 'it would be lost'); none.box.status = 200; t.mock.timers.tick(2000); await calm(none); assert.equal(none.box.sent.length, 1); t.mock.timers.tick(100_000); await calm(none); assert.equal(none.box.sent.length, 1, 'once'); none.button(T.back).click(); assert.equal(none.reloads, 1);
  for (const status of [503, 502]) { const w = await at({ status }); await toDuel(w); ends(w, 0); type(w, 'Gino'); w.button(WORDS.send).click(); await calm(w); assert.ok(told(w, WORDS.silent, WORDS.one), `${status}`); w.box.status = 200; t.mock.timers.tick(1000); await calm(w); assert.equal(w.box.sent.length, 2, `${status}`); }
  const many = await at({ status: 429 }); await toDuel(many); ends(many, 0); type(many, 'Gino'); many.button(WORDS.send).click(); await calm(many); assert.ok(told(many, WORDS.sending), 'too many at once: it is on its way'); many.box.status = 200; t.mock.timers.tick(1000); await calm(many); assert.equal(many.box.sent.length, 2);
  const kept = await lost(); kept.button(T.back).click(); assert.equal(await renews(kept), 1);
});
test('what has waited goes when the game is opened with the net, unasked, with the build that it was played on; who has nothing that waits is not asked for the board', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const local = new Map(), e = await at({}, { local }); await toDuel(e); ends(e, 0); e.box.status = null; type(e, 'Gino'); e.button(WORDS.send).click(); await calm(e); const { seed } = e.sb.state.config, waits = () => [...local.keys()].filter((k) => k.startsWith('sb-wait ')).length; assert.equal(waits(), 1);
  const away = await at({ status: null }, { local, build: 'bbb' }); await away.map(); await calm(away); away.button(T.board).click(); await there(away, () => told(away, WORDS.noNet, WORDS.before, WORDS.one)); assert.equal(waits(), 1);
  const other = await at({}, { local, build: 'bbb', canonical: 'http://y/' }); await other.map(); await calm(other); assert.deepEqual([other.box.sent, waits()], [[], 1], 'not from another address');
  const back = await at({ says: { place: 1 }, board: board({ duel: { parroco: { bue: { lines: [['Gino', 'babbo', 5]], from: 0 } } } }) }, { local, build: 'bbb' }); await back.map(); await there(back, () => !waits()); assert.equal(back.box.sent.length, 1); assert.deepEqual([back.box.sent[0].build, back.box.sent[0].name, back.box.sent[0].rival, back.box.sent[0].matches[0][0]], ['abc', 'Gino', 'bue', seed]);
  assert.ok(back.buttons().includes(T.pressAny), 'nothing opens by itself'); back.button(T.board).click(); await calm(back); assert.deepEqual([rows(back), lit(back)], [['1 | Gino | Il Bue, con Babbo Natale | 5'], ['1']], 'who opens the board sees it'); assert.ok(told(back, `${WORDS.came}\u00a01.`));
  const none = await at({}, { local, build: 'bbb' }); await none.map(); await calm(none); assert.deepEqual([none.box.sent, none.box.asked], [[], 0]);
});
test('without the net the board is the one that was seen last, and the page says that it is', async () => {
  const local = new Map(), one = board({ ladder: { parroco: { lines: ten, from: 0 } } }), e = await at({ board: one }, { local }); e.button(T.board).click(); await there(e, () => rows(e).length); assert.ok(!told(e, WORDS.before));
  const away = await at({ status: null }, { local }); away.button(T.board).click(); await there(away, () => told(away, WORDS.noNet, WORDS.before)); assert.equal(rows(away).length, 10); assert.equal(rows(away)[0], '1 | Santo 1 | Gesù | 100.000');
  local.set('sb-board', '{"ladder'); const torn = await at({ status: null }, { local }); torn.button(T.board).click(); await there(torn, () => told(torn, WORDS.noNet)); assert.equal(rows(torn).length, 0);
});
test('a name that is refused for what has waited is asked for again on the board, and all of it goes with the new one', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const local = new Map(), e = await at({ status: null }, { local }); await toDuel(e); ends(e, 0); type(e, 'Gino'); e.button(WORDS.send).click(); await calm(e); e.button(T.back).click(); e.button(T.rematch).click(); e.button(T.go).click(); e.until(() => e.sb.state.phase === 'fight'); ends(e, 0); await calm(e); assert.ok(told(e, `2 ${WORDS.many}`));
  t.mock.timers.reset(); t.mock.timers.enable({ apis: ['setTimeout'] }); // that page is closed, and what it would have asked for again goes with it
  const back = await at({ status: 403 }, { local }), waits = () => [...local.keys()].filter((k) => k.startsWith('sb-wait ')).length; await back.map(); await there(back, () => back.box.sent.length === 2); await calm(back); assert.equal(waits(), 2, 'nothing is lost'); assert.ok(back.buttons().includes(T.pressAny));
  back.button(T.board).click(); await calm(back); assert.ok(told(back, WORDS.badName)); back.button(T.rename).click(); assert.ok(told(back, WORDS.badName)); back.box.status = null; type(back, 'Pina'); back.button(WORDS.send).click(); await calm(back); assert.deepEqual([...local].filter(([k]) => k.startsWith('sb-wait ')).map(([, one]) => JSON.parse(one).said.name), ['Pina', 'Pina'], 'and if he closes the page now');
  back.box.status = 200; t.mock.timers.tick(1000); await there(back, () => !waits()); assert.deepEqual(back.box.sent.map((s) => s.name), ['Gino', 'Gino', 'Pina', 'Pina']); assert.ok(!field(back)); await calm(back); assert.ok(!told(back, WORDS.badName)); assert.equal(local.get('sb-name'), 'Pina');
});
test('what the server does not want is said, and not sent again; another name may be', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const [status, words] of [[422, WORDS.refused], [410, WORDS.old], [400, WORDS.refused], [404, WORDS.lost], [405, WORDS.lost], [501, WORDS.lost]]) { const e = await at({ status }); await toDuel(e); ends(e, 0); type(e, 'Gino'); e.button(WORDS.send).click(); await calm(e); assert.ok(says(e).includes(words), `${status}`); t.mock.timers.tick(100_000); await calm(e); assert.equal(e.box.sent.length, 1, `${status}`); }
  const e = await at({ status: 403 }); await toDuel(e); ends(e, 0); type(e, 'Gino'); e.button(WORDS.send).click(); await calm(e); assert.ok(says(e).includes(WORDS.badName)); e.box.status = 200; type(e, 'Pina'); e.button(WORDS.send).click(); await calm(e); assert.deepEqual(e.box.sent.map((s) => s.name), ['Gino', 'Pina']);
  const late = await at({ status: 503 }); await toDuel(late); ends(late, 0); type(late, 'Gino'); late.button(WORDS.send).click(); await calm(late); late.button(T.back).click(); late.button(T.changeSaint).click(); late.button(T.back).click(); late.button(T.board).click(); assert.ok(!field(late));
  late.box.status = 403; t.mock.timers.tick(1000); await calm(late); assert.ok(says(late).includes(WORDS.badName), 'on the title too'); late.box.status = 200; type(late, 'Pina'); late.button(WORDS.send).click(); await calm(late); assert.deepEqual(late.box.sent.map((s) => s.name), ['Gino', 'Gino', 'Pina']);
});
test('who has only a pad in his hands finds a name; and a name is cut to sixteen letters while it is written', async () => {
  const e = await at(); await toDuel(e); ends(e, 0); e.button(WORDS.random).click(); assert.match(field(e).value, /^\D+ \d{1,2}$/); for (const one of WORDS.some) assert.ok(`${one} 99`.length <= 16, one);
  type(e, 'x'.repeat(30)); assert.equal(field(e).value, 'x'.repeat(16)); type(e, '👨‍👩‍👧'.repeat(20)); assert.equal([...new Intl.Segmenter().segment(field(e).value)].length, 16);
});
test('a keyboard that is composing has cut nothing: what is sent is what fits, and what he sees', async () => {
  const e = await at(); await toDuel(e); ends(e, 0); field(e).value = 'Il Gran Fariseo di Betlemme'; field(e).fire('input', { isComposing: true }); assert.equal(field(e).value.length, 27, 'the word that is being written is left alone');
  e.button(WORDS.send).click(); await calm(e); assert.equal(e.box.sent[0].name, 'Il Gran Fariseo'); const other = await at(); await toDuel(other); ends(other, 0); field(other).value = 'x'.repeat(20); field(other).fire('compositionend'); assert.equal(field(other).value, 'x'.repeat(16));
});
test('what waits behind something that has not gone says that it waits, and both go when they can, each with its name', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const e = await at({ status: 503 }), waits = async () => { await calm(e); assert.ok(told(e, WORDS.silent)); e.button(T.back).click(); };
  await toDuel(e); ends(e, 0); type(e, 'Gino'); e.button(WORDS.send).click(); await waits(); e.button(T.rename).click(); type(e, 'Pina'); e.button(WORDS.keep).click(); e.button(T.rematch).click(); e.button(T.go).click(); e.until(() => e.sb.state.phase === 'fight'); await calm(e); ends(e, 0); await waits();
  const before = e.box.sent.length; e.box.status = 200; t.mock.timers.tick(100_000); await calm(e, 30); assert.deepEqual(e.box.sent.slice(before).map((s) => s.name), ['Gino', 'Pina']);
});
test('on a line where the board takes long it is asked for once, not each time that it comes', async () => {
  let now = 0, asked = 0; const real = performance.now; performance.now = () => now;
  try {
    const { createBoard } = await import('../../src/app/board.js'); let b = null; b = createBoard({ store: null, build: 'x', changed: () => b.look(), ask: async () => { asked += 1; now += 15_000; return { status: 200, json: async () => board() }; } });
    await b.look(); for (let i = 0; i < 20; i++) await null; assert.equal(asked, 1); now += 11_000; await b.look(); assert.equal(asked, 2, 'what is old is asked for anew');
  } finally { performance.now = real; }
});
