import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourse, markOf, TIMES } from '../../src/app/course.js';
import { rowsOf } from '../../src/app/card.js';
import { commandsOf, partsOf } from '../../src/app/lessons.js';
import { LESSONS, WORDS } from '../../src/data/lessons.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { createHands } from '../../src/input/hands.js';
import { hashState } from '../../src/sim/hash.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { backBit, forwardBit, isActionable } from '../../src/sim/fighter.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { voicesOf } from '../../src/audio/shouts.js';
import { createEffects } from '../../src/render/effects.js';
import { boot } from '../helpers/dom.js';

// A lesson by itself, with free practice after it: `press(input, n)` holds it for n ticks, one after the other `tap` and the rest of a blow. What the course counts is seen one tick later, as in the game.
const IDS = LESSONS.map((l) => l.id), GAP = 100;
function lesson(ids, char = 'babbo') {
  const s = createMatch({ chars: [char, 'giuseppe'], cpu: [null, null], seed: 1 }), learned = [], c = createCourse(s, [ids].flat(), (id) => learned.push(id)), [me, him] = s.fighters;
  const press = (input, n = 1) => { for (let i = 0; i < n; i++) { const word = c.play(); step(s, [typeof input === 'function' ? input() : input, word]); } return c; };
  const settle = () => { let i = 0; do { press(0); } while (!(isActionable(me) && isActionable(him) && s.phase === 'fight') && i++ < 900); assert.ok(i < 900, 'never at rest'); };
  const tap = (input) => { press(input); press(0, 2); settle(); }, count = () => { press(0); return c.now.count; }, close = () => { settle(); me.x = 700; him.x = 800; press(0); };
  return { s, c, me, him, learned, press, settle, tap, count, close, f: () => forwardBit(me), b: () => backBit(s, me) };
}

test('every lesson has its words, and every lesson of the data is one that the course knows', () => {
  assert.equal(LESSONS.length, 10); assert.equal(new Set(IDS).size, 10);
  for (const l of [...LESSONS, WORDS.free]) { for (const k of ['name', 'how', 'says']) assert.ok(l[k], `${l.id} ${k}`); for (const list of [l.good, l.bad]) assert.ok(!list || (list.length && list.every(Boolean)), l.id); }
  for (const { id, good } of LESSONS) { assert.ok(good.length >= TIMES, id); assert.equal(lesson(id).c.now.id, id); assert.ok(markOf(id, 'bue')); }
  assert.deepEqual(IDS.filter((id) => markOf(id, 'bue') !== id), ['special', 'super', 'fatality'], 'those of one fighter');
});
test('walk: three walks, whichever way; a tap is none, one long walk is one, and to be pushed or to slide in a special is none', () => {
  const l = lesson('walk'), { press, count, settle } = l;
  press(l.f(), 10); assert.equal(count(), 0, 'a tap'); press(l.f(), 40); assert.equal(count(), 1, 'one, however long'); press(l.b(), 20); assert.equal(count(), 2); assert.deepEqual(l.learned, []);
  l.close(); press(IN.SPECIAL | l.f()); press(0, 30); settle(); assert.equal(count(), 2, 'the sleigh goes far, and is no walk'); press(l.b(), 20); assert.equal(count(), 3); assert.deepEqual(l.learned, ['walk']);
  const still = lesson('walk'); still.press(still.f(), 13); still.s.hitstop = 30; still.press(still.f(), 60); assert.equal(still.count(), 1, 'the game stood still in the middle of it');
});
test('jump: three jumps, also with a blow in them; a special that rises is none, nor is it to be thrown', () => {
  const l = lesson('jump'), { tap, count, press, settle } = l;
  tap(IN.UP); assert.equal(count(), 1); tap(IN.SPECIAL | IN.UP); assert.equal(count(), 1, 'up the chimney'); press(IN.UP); press(0, 12); press(IN.HEAVY); settle(); assert.equal(count(), 2, 'a blow in it, and it goes on: it is one jump');
  Object.assign(l.me, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 }); settle(); assert.equal(count(), 2, 'he flew, but it was not he'); tap(IN.UP); assert.deepEqual(l.learned, ['jump']);
});
test('crouch: down and up again, three times; to stay down is once, a low blow does not make two of it, a low guard is none', () => {
  const l = lesson('crouch'), { press, count, settle } = l;
  press(IN.DOWN, 6); settle(); assert.equal(count(), 0, 'a tap'); press(IN.DOWN, 60); assert.equal(l.c.now.count, 1); press(IN.DOWN | IN.LIGHT); press(IN.DOWN, 60); assert.equal(l.c.now.count, 1, 'he has never been up');
  settle(); press(IN.DOWN, 20); assert.equal(l.c.now.count, 2); settle(); press(IN.DOWN, 20); assert.deepEqual(l.learned, ['crouch']);
  const low = lesson('crouch'); Object.assign(low.me, { action: 'blockstun', stun: 40 }); low.press(IN.DOWN, 30); assert.equal(low.count(), 0, 'a guard');
});
test('guard: the dummy comes and strikes, and three blows are guarded, by everybody, also by who only walks back; a blow taken is told and does not count, and one that misses is nothing', () => {
  for (const id of ROSTER_ORDER) { const l = lesson('guard', id); for (let i = 0; i < 1500 && !l.learned.length; i++) l.press(l.b()); assert.deepEqual(l.learned, ['guard'], id); assert.ok(l.s.tick < 1000, `${id}: ${l.s.tick} ticks`); }
  const l = lesson('guard'); l.press(0, 80); assert.ok(l.him.x === 950 && !l.s.events.length, 'first it lets him read'); for (let i = 0; i < 600 && l.c.now.say !== 'bad'; i++) l.press(0); assert.deepEqual([l.c.now.say, l.c.now.count], ['bad', 0]); l.settle(); l.press(0); assert.equal(l.me.hp, getChar('babbo').stats.hp, 'and it does not hurt for long');
  const far = lesson('guard'); far.press(() => { far.me.y = 300; far.me.vy = 0; return 0; }, 400); assert.deepEqual([far.c.now.say, far.c.now.count], ['says', 0], 'it strikes under him');
});
test('punch and kick: each of the limbs is taken for itself, with every blow that stands or crouches, and in no other way', () => {
  for (const id of ROSTER_ORDER) for (const [what, wants] of [['punch', [IN.LIGHT, IN.HEAVY, IN.DOWN | IN.LIGHT, IN.DOWN | IN.HEAVY]], ['kick', [IN.LOW_LIGHT, IN.LOW_HEAVY, IN.DOWN | IN.LOW_LIGHT, IN.DOWN | IN.LOW_HEAVY]]]) {
    const other = lesson(what === 'punch' ? 'kick' : 'punch', id); let n = 0;
    for (const input of wants) { const l = lesson(what, id); l.close(); l.tap(input); assert.equal(l.count(), 1, `${id} ${what} ${input}`); other.close(); other.tap(input); assert.deepEqual([other.c.now.count, other.c.now.say], [0, 'bad'], `${id}: ${input} is no ${other.c.now.id}`); n += 1; }
    assert.equal(n, 4);
  }
});
test('punch: into the air is none, nor in a jump, nor with a special or a throw', () => {
  const l = lesson('punch'); l.tap(IN.LIGHT); assert.deepEqual([l.c.now.count, l.c.now.say], [0, 'says'], 'nobody there');
  l.close(); l.press(IN.UP); l.press(0, 16); l.press(IN.HEAVY); l.settle(); assert.equal(l.count(), 0, 'in a jump'); l.close(); l.tap(IN.SPECIAL | l.f()); l.close(); l.tap(IN.LIGHT | IN.LOW_LIGHT); assert.equal(l.count(), 0); assert.equal(l.c.now.say, 'bad');
  for (let i = 0; i < 3; i++) { l.close(); l.tap(IN.HEAVY); } assert.deepEqual(l.learned, ['punch']);
});
test('throw: the dummy guards, so a blow does not pass; three throws, by everybody; the grabs that are specials are none', () => {
  for (const id of ROSTER_ORDER) {
    const l = lesson('throw', id); l.press(0, 5); l.close(); l.press(0, 3); l.tap(IN.LIGHT); assert.deepEqual([l.c.now.count, l.c.now.say], [0, 'bad'], `${id}: guarded`); assert.ok(l.s.fighters[1].hp === getChar('giuseppe').stats.hp);
    for (let i = 0; i < 3; i++) { l.close(); l.press(0, 3); l.tap(IN.LIGHT | IN.LOW_LIGHT); assert.equal(l.count(), i + 1, id); } assert.deepEqual(l.learned, ['throw'], id);
  }
  for (const id of ['bue', 'madonna']) { const l = lesson('throw', id); l.close(); l.press(0, 3); l.tap(IN.SPECIAL | l.b()); assert.ok(l.c.now.say === 'bad' && l.c.now.count === 0, `${id}: ${JSON.stringify(l.c.now.say)}`); }
});
test('special: all of the fighter\'s, one after the other, three times each; another one does not count, and it is told which it was', () => {
  for (const id of ROSTER_ORDER) {
    const l = lesson('special', id), { special } = getChar(id).commands, press = { n: () => IN.SPECIAL, f: () => IN.SPECIAL | l.f(), u: () => IN.SPECIAL | IN.UP, b: () => IN.SPECIAL | l.b() }, all = Object.keys(special); assert.equal(l.c.now.parts, all.length);
    for (const [i, ask] of all.entries()) {
      assert.deepEqual([l.c.now.ask, l.c.now.move, l.c.now.part, l.c.now.count], [ask, special[ask], i, 0], id); const wrong = all.find((x) => x !== ask); l.close(); l.tap(press[wrong]()); l.press(0, GAP); assert.deepEqual([l.c.now.say, l.c.now.did, l.c.now.count], ['bad', special[wrong], 0], id);
      const named = [ask, wrong].map((d) => T.moves[special[d]]), card = rowsOf(id, createHands('touch')).map(([name]) => name); assert.ok(named.every((name) => card.includes(name)), id); assert.equal(partsOf(l.c.now.words.bad[0], commandsOf(createHands('touch'), 1, l.c.now)).join(''), `Ho detto ${named[0]}, non ${named[1]}.`, 'both by the names on his card');
      for (let n = 1; n <= TIMES; n++) { l.close(); l.tap(press[ask]()); l.press(0, GAP); if (n < TIMES) assert.deepEqual([l.c.now.count, l.c.now.say], [n, 'good'], `${id} ${special[ask]}`); }
    }
    assert.deepEqual(l.learned, ['special'], id);
  }
});
test('super: the FEDE is always there for it, and comes back; a special is none, nor is a press while the dummy lies', () => {
  for (const id of ROSTER_ORDER) {
    const l = lesson('super', id); l.press(0); assert.equal(l.me.meter, RULES.METER_MAX); l.close(); l.tap(IN.SPECIAL); assert.equal(l.count(), 0); Object.assign(l.him, { action: 'down', actionTick: 0 }); l.press(IN.SUPER); l.press(0, 3); assert.equal(l.c.now.count, 0, 'it lies'); l.settle();
    for (let i = 1; i <= TIMES; i++) { l.close(); l.press(0, 20); l.press(IN.SUPER); assert.equal(l.me.meter, 0); l.press(0, 60); l.settle(); assert.equal(l.c.now.id === 'free' ? TIMES : l.c.now.count, i, id); l.press(0); assert.equal(l.me.meter, RULES.METER_MAX, id); }
    assert.deepEqual(l.learned, ['super'], id);
  }
});
// Knocks the dummy down, and taps on the first `beats` of the rings.
function finish(l, beats) {
  l.close(); l.press(IN.HEAVY); for (let i = 0; i < 400 && l.s.phase !== 'finish'; i++) l.press(0); assert.equal(l.s.phase, 'finish', 'the first K.O. opens it');
  for (let b = 0; b < beats; b++) { while (l.s.phaseTicks + 1 < RULES.FINISH_BEATS[b]) l.press(0); l.press(IN.LIGHT); } let over = 0; for (let i = 0; i < 400 && l.s.phase !== 'fight'; i++) { l.press(0); over += l.s.events.some((e) => e.type === 'matchEnd'); }
  assert.deepEqual([l.s.phase, over, l.s.finish, l.s.result], ['fight', 0, null, null], 'and the match never ends');
}
test('fatality: a K.O. and the three rings, three times, and the match begins again after each; a K.O. alone is none, nor is a ring missed', () => {
  for (const id of ROSTER_ORDER) {
    const l = lesson('fatality', id); l.press(0, 2); assert.equal(l.him.hp, 1); finish(l, 2); assert.deepEqual([l.c.now.count, l.c.now.say], [0, 'bad'], id); assert.deepEqual(l.s.fighters.map((f) => f.x), [650, 950]);
    for (let i = 1; i <= TIMES; i++) { finish(l, 3); assert.equal(l.c.now.count, i, id); } assert.deepEqual(l.learned, ['fatality'], id); l.press(0, 200); assert.equal(l.c.now.id, 'free'); assert.deepEqual(l.s.wins, [0, 0]);
  }
});
test('from one lesson to the next: the priest is read first; what is done meanwhile counts for nothing; after the last one practises', () => {
  const l = lesson(['jump', 'crouch']); for (let i = 0; i < TIMES; i++) l.tap(IN.UP); assert.deepEqual(l.learned, ['jump']); assert.deepEqual([l.c.now.id, l.c.now.say], ['jump', 'good']); l.press(IN.UP, 30); assert.equal(l.learned.length, 1);
  l.settle(); l.press(0, 110); assert.deepEqual([l.c.now.id, l.c.now.say, l.c.now.count], ['crouch', 'says', 0]); l.c.skip(); assert.equal(l.c.now.id, 'free'); assert.deepEqual(l.learned, ['jump'], 'skipped is not learned'); l.c.skip(); assert.equal(l.c.now.id, 'free');
});
test('a lesson left in the middle of a finisher leaves nothing of it behind', () => {
  const l = lesson(['fatality', 'walk']); l.close(); l.press(IN.HEAVY); while (l.s.phase !== 'finish') l.press(0); l.press(0, 5); l.c.skip(); l.press(0); assert.deepEqual([l.s.phase, l.s.finish, l.s.wins], ['fight', null, [0, 0]]); assert.deepEqual(l.s.fighters.map((f) => [f.action, f.hp]), [['idle', 1150], ['idle', 1000]]);
});
test('free practice: FEDE and health come back, nobody sees stars, the clock is full, and one who is knocked out gets up again', () => {
  const l = lesson([]); l.press(0, 5); assert.equal(l.c.now.id, 'free'); assert.equal(l.me.meter, RULES.METER_MAX);
  for (let i = 0; i < 12; i++) { l.close(); l.tap(IN.HEAVY); assert.ok(l.him.action !== 'dizzy'); l.press(0, 2); assert.equal(l.him.hp, 1000); } assert.ok(l.s.timer >= RULES.ROUND_TICKS - 1);
  l.close(); l.him.comboHits = 1; l.him.hp = 1; l.press(IN.LIGHT); l.press(0, 20); assert.equal(l.s.phase, 'ko'); l.settle(); l.press(0, 2); assert.deepEqual([l.s.phase, l.him.hp, l.s.wins, l.s.result], ['fight', 1000, [0, 0], null]);
});
test('the course writes nothing in the match but before a tick, and a match that has none is as it was', () => {
  const plain = () => { const s = createMatch({ chars: ['babbo', 'giuseppe'], cpu: [null, null], seed: 1 }); for (let i = 0; i < 300; i++) step(s, [i % 40 ? 0 : IN.HEAVY, 0]); return hashState(s); }, was = plain(); lesson('guard').press(0, 300); assert.equal(plain(), was);
  const l = lesson('guard'); l.press(0, 200); const h = hashState(l.s); void l.c.now; assert.equal(hashState(l.s), h, 'to read what is asked for changes nothing');
});
test('the commands are those of the hands that he has, and of the side where he stands', () => {
  const said = (hands, side, text, now = {}) => partsOf(text, commandsOf(hands, side, now)).map((p) => p.cap ?? p).join(''), keys = createHands('keys'), pad = createHands('pad', 'xbox'), touch = createHands('touch');
  assert.equal(said(keys, 1, '{walk}'), 'A D'); assert.equal(said(keys, 1, '{back}'), 'A'); assert.equal(said(keys, -1, '{back}'), 'D'); assert.equal(said(pad, 1, '{back}'), 'la levetta, indietro'); assert.equal(said(touch, 1, '{back}'), 'il dito nel cerchio, indietro');
  assert.equal(said(keys, 1, '{punch}'), 'J o K'); assert.equal(said(pad, 1, '{kick}'), 'B o A'); assert.equal(said(touch, 1, '{punch}'), WORDS.right); assert.equal(said(keys, 1, '{name}: {special}', { ask: 'f', move: 'slitta' }), 'SLITTA: L + avanti'); assert.equal(said(touch, 1, '{special}', { ask: 'u' }), 'striscia su');
  for (const hands of [keys, pad, touch]) for (const l of [...LESSONS, WORDS.free]) for (const text of [l.how, l.says, l.good ?? [], l.bad ?? []].flat()) assert.ok(partsOf(text, commandsOf(hands, 1, { ask: 'n', move: 'regalo', did: 'slitta' })).every((p) => (typeof p === 'string' ? p : p.cap)), `${hands.way}: ${text}`);
});

// The page of it, and the game round it. The file comes at the press.
const PAGE = 'CATECHISMO', words = (e) => e.ui.all().map((x) => x.textContent).filter(Boolean), strip = (e) => e.ui.children.find((c) => c.className === 'panel lesson'), said = (e) => strip(e).all().filter((x) => ['SPAN', 'KBD', 'P'].includes(x.tagName)).map((x) => x.textContent).join(''), knows = (...ids) => new Map([['sb-film', 'seen'], ['sb-lessons', ids.join(' ')]]);
const toPage = async (o = {}) => { const e = await boot({ hash: 'seed=1,p1=babbo', coarse: false, ...o }); e.button(T.lessons).click(); for (let i = 0; i < 200 && e.sb.screen !== 'lessons'; i++) await e.settle(); assert.equal(e.sb.screen, 'lessons'); return e; };
const begin = async (e, name) => { e.button(name).click(); for (let i = 0; i < 500 && e.sb.screen !== 'fight'; i++) { e.frame(); await e.settle(); } assert.equal(e.sb.screen, 'fight'); };
const ALL = LESSONS.map(({ id }) => markOf(id, 'babbo'));
test('the page comes at the press; one picks who learns and begins, against the dummy of the workshop, with nobody of the computer; what a duel had is there again after it', async () => {
  const e = await toPage({ hash: 'seed=1,p1=gesu,p2=bue' }); assert.ok(words(e).includes(WORDS.who)); assert.deepEqual(e.buttons().slice(-2), [T.back, WORDS.begin]);
  e.button(T.chars.madonna.name).click(); await begin(e, WORDS.begin); const { state: s, game: { config } } = e.sb; assert.deepEqual([config.chars, config.cpu, config.place], [['madonna', 'giuseppe'], [null, null], 'workshop']);
  assert.deepEqual([s.phase, s.fighters[1].wood], ['fight', WORDS.dummy]); assert.ok(said(e).includes(LESSONS[0].name));
  e.key('Escape'); assert.ok(e.buttons().includes(WORDS.skip)); e.button(T.quit).click(); assert.equal(e.sb.screen, 'lessons'); e.key('Escape'); assert.equal(e.sb.screen, 'title'); const c = e.sb.game.config; assert.deepEqual([e.sb.game.mode, c.chars, c.cpu], ['duel', ['gesu', 'bue'], [null, 'parroco']]);
  e.key('Enter'); e.button('SFIDA').click(); e.button(T.go).click(); e.button(T.go).click(); assert.equal(strip(e), undefined); assert.equal(e.sb.state.fighters[1].wood, undefined, 'a duel has no dummy');
});
test('out of a fight one comes to the page of the lessons too: ESCI, INDIETRO, CATECHISMO; and what the duel had stays', async () => {
  const e = await boot({ hash: 'seed=1,p1=gesu,p2=bue', coarse: false }); e.key('Enter'); e.button('SFIDA').click(); e.button(T.go).click(); e.button(T.go).click(); e.until(() => e.sb.state.phase === 'fight');
  e.key('Escape'); e.button(T.quit).click(); assert.equal(e.sb.screen, 'select'); e.button(T.back).click(); assert.equal(e.sb.screen, 'title'); e.button(T.lessons).click(); for (let i = 0; i < 200 && e.sb.screen !== 'lessons'; i++) await e.settle();
  assert.equal(e.sb.screen, 'lessons'); assert.ok(words(e).includes(WORDS.who)); await begin(e, WORDS.begin); assert.equal(e.sb.state.fighters[1].wood, WORDS.dummy);
  e.key('Escape'); e.button(T.quit).click(); e.key('Escape'); assert.deepEqual([e.sb.screen, e.sb.game.mode, e.sb.game.config.chars], ['title', 'duel', ['gesu', 'bue']]);
});
test('a lesson that waits for a picture: by the button, the keys and the pad one goes back to the page of the lessons, with the one who was chosen, and may begin again', async () => {
  const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, push = (e, i) => { for (const on of [true, false]) { pad.buttons[i] = { pressed: on, value: +on }; e.frame(2); } };
  for (const leave of [(e) => e.button(T.back).click(), (e) => e.key('Escape'), (e) => { e.key('ArrowDown'); e.key('Enter'); }, (e) => push(e, 1), (e) => { push(e, 13); push(e, 0); }]) {
    let never = true; const e = await toPage({ hash: 'seed=1,p1=bue,p2=madonna', pads: () => [pad], image: (file) => (never && /\/gesu(-light)?\.webp/.test(file) ? 'never' : 'load') });
    e.button(T.chars.gesu.name).click(); e.button(WORDS.begin).click(); e.frame(3); assert.equal(e.sb.screen, 'loading'); never = false; leave(e); e.frame(3); // the page asks for it anew
    assert.deepEqual([e.sb.screen, e.sb.game.mode, e.sb.game.config.chars], ['lessons', 'lessons', ['gesu', 'giuseppe']]); assert.ok(words(e).includes(WORDS.who)); assert.equal(strip(e), undefined);
    await begin(e, WORDS.begin); assert.ok(said(e).startsWith('I. ')); e.key('Escape'); e.button(T.quit).click(); e.key('Escape'); assert.deepEqual([e.sb.screen, e.sb.game.mode, e.sb.game.config.chars], ['title', 'duel', ['bue', 'madonna']]);
  }
});
test('over the fight stand the lesson, what to do and the priest; three jumps are three dots, and then it is the next one; what is learned stays on the device', async () => {
  const local = knows('walk'), e = await toPage({ local }); assert.ok(e.buttons().some((b) => b.startsWith(T.resume))); assert.ok(words(e).includes('II. ASCENDI')); await begin(e, T.resume); const on = () => strip(e).all().filter((x) => x.className === 'on').length, jump = () => { e.key('KeyW'); e.ticks(4); e.keyup('KeyW'); e.ticks(70); };
  assert.ok(said(e).includes('Salta: ') && said(e).includes(LESSONS[1].says), said(e)); assert.equal(on(), 0); const same = strip(e).children[0]; jump(); assert.equal(on(), 1); assert.ok(said(e).includes(LESSONS[1].good[0])); assert.equal(strip(e).children[0], same, 'the button stays under the finger'); jump(); assert.equal(on(), 2); assert.equal(local.get('sb-lessons'), 'walk'); jump(); assert.equal(on(), 3); assert.equal(local.get('sb-lessons'), 'walk jump'); e.ticks(110); assert.ok(said(e).startsWith('III. ')); assert.equal(on(), 0);
});
test('SALTA goes on, over the fight and in the pause, and nothing is learned by it; after the last one there is no button, for who presses it once too often, and the words go', async () => {
  const local = knows(...ALL.filter((m) => !['walk', 'kick', 'super:babbo'].includes(m))), e = await toPage({ local }), was = local.get('sb-lessons'); await begin(e, T.resume); assert.ok(said(e).startsWith('I. ')); e.button(WORDS.skip).click(); assert.ok(said(e).startsWith('VI. ')); e.key('Escape'); e.button(WORDS.skip).click(); assert.equal(e.sb.screen, 'fight'); assert.ok(!e.sb.paused); assert.ok(said(e).startsWith('IX. '));
  e.ticks(5); assert.equal(e.sb.state.fighters[0].meter, RULES.METER_MAX); e.button(WORDS.skip).click(); assert.ok(said(e).includes(WORDS.free.name)); assert.deepEqual([strip(e).hidden, strip(e).children[0].disabled], [false, true]); e.ticks(500); assert.equal(strip(e).hidden, true); assert.equal(local.get('sb-lessons'), was);
  e.key('Escape'); assert.ok(!e.buttons().includes(WORDS.skip)); e.button(T.quit).click(); assert.equal(e.sb.screen, 'lessons');
});
test('who knows them all practises, or does them again; the special of one fighter is not that of another', async () => {
  const e = await toPage({ local: knows(...ALL) }); assert.deepEqual(e.buttons().slice(-3), [T.back, WORDS.again, WORDS.free.name]); e.button(T.chars.bue.name).click(); assert.ok(words(e).includes('VIII. FAI UN MIRACOLO')); e.button(T.chars.babbo.name).click(); await begin(e, WORDS.again); assert.ok(said(e).startsWith('I. ')); e.key('Escape'); e.button(T.quit).click(); await begin(e, WORDS.free.name); assert.ok(said(e).includes(WORDS.free.name));
});
test('a browser that keeps nothing teaches all the same; what was kept by who knows what is not read as a lesson', async () => {
  const e = await toPage({ storage: () => { throw new Error('no'); } }); await begin(e, WORDS.begin); assert.ok(said(e).startsWith('I. ')); const f = await toPage({ local: new Map([['sb-lessons', 'x,,y']]) }); assert.ok(f.buttons().includes(WORDS.begin));
});
test('a lesson says itself how a special is done: the drawing for it, of a fight on the glass, is not under its words', async () => {
  const drawn = (e) => { e.ticks(3); e.log.length = 0; e.frame(2); assert.ok(e.log.some(([k]) => k === 'fillText')); return e.log.some(([k]) => k === 'setLineDash'); };
  const e = await toPage({ hash: 'touch,seed=1,p1=babbo' }); await begin(e, WORDS.begin); assert.equal(drawn(e), false); const f = await boot({ hash: 'autostart,cpu=off,touch,seed=1' }); f.until(() => f.sb.state.phase === 'fight'); assert.equal(drawn(f), true);
});
test('the dummy bears its name over its bar', async () => {
  const e = await toPage({ local: knows('walk') }); await begin(e, T.resume); e.ticks(3); const texts = e.log.filter((c) => c[0] === 'fillText').map((c) => c[1]); assert.ok(texts.includes(WORDS.dummy), `${texts.slice(-9)}`); assert.ok(!texts.includes(T.chars.giuseppe.name));
});
test('it has neither voice nor blood, struck, knocked out and in a finisher, as one who has both', () => {
  const blow = (wood) => {
    const s = createMatch({ chars: ['babbo', 'giuseppe'], cpu: [null, null], seed: 1 }), fx = createEffects(), voices = []; let blood = 0; Object.assign(s, { phase: 'fight', phaseTicks: 40 }); s.fighters[0].x = 700; Object.assign(s.fighters[1], { x: 800, wood }); fx.watch(s);
    for (let i = 0; i < 160; i++) { if (i === 80) { s.fighters[1].hp = 1; s.fighters[1].x = 800; s.fighters[0].x = 700; } step(s, [i % 80 ? 0 : IN.HEAVY, 0]); fx.watch(s); for (const x of s.events) fx.add(x, s); voices.push(...voicesOf(s).filter((v) => v.idx === 1).map((v) => v.what)); blood = Math.max(blood, fx.count('blood')); }
    assert.equal(s.fighters[1].hp, 0); if (wood) { s.finish = { winner: 0 }; fx.bleed(s, { x: 800, y: 100, dir: 1 }, 0); blood = Math.max(blood, fx.count('blood')); } voices.push(...voicesOf({ ...s, events: [{ type: 'fall', loser: 1 }] }).map((v) => v.what)); return { voices, blood };
  };
  const man = blow(undefined), wood = blow(WORDS.dummy); assert.ok(man.blood > 0 && man.voices.includes('painHeavy') && man.voices.includes('ko'), JSON.stringify(man)); assert.deepEqual(wood, { voices: [], blood: 0 });
});
