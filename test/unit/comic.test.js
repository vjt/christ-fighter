import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createComic } from '../../src/render/comic.js';
import { createEffects } from '../../src/render/effects.js';
import { BARS_END, fpsBox } from '../../src/render/hud.js';
import { getChar } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { computeView } from '../../src/render/view.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that writes down what it is asked: the calls, and what is set. A letter is 10 pixels wide on it.
function paper() {
  const said = [], grad = { addColorStop() {} };
  const ctx = new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? grad : k === 'measureText' ? { width: 10 * a[0].length } : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said, all: (k) => said.filter(([name]) => name === k).map(([, ...a]) => a) };
}
globalThis.document ??= { createElement: () => ({ getContext: () => paper().ctx }) };

const view = computeView(844, 390), k = view.scale, r2 = (v) => Math.round(v * 100) / 100;
const WORDS = { ...T, closers: { babbo: ['PACCO!', 'AUGURI!', 'CONSEGNATO!'], gesu: ['AMEN!'] }, lands: ['PATAPUM!', 'TONF!', 'SBAM!'] };
const CHAIN = [[0, IN.LIGHT], [6, IN.LIGHT], [14, IN.LIGHT]]; // three quick blows of Babbo, one into the next: the third throws him down
// `keys`: [tick, what is pressed] of who strikes, the first of the two unless `second`; the other is 90 units from him. `guard`: he holds back; `weak`: two quick blows end him;
// `scene`: the view of the stage, when it is not that of the screen. Gives what the words draw at each tick, and how many numbers are in the air.
function watch(keys, { calm = false, second = 0, chars = ['babbo', 'gesu'], words = WORDS, guard = false, weak = false, scene = view, more = 110 } = {}) {
  const s = place(newFight({ chars }), 420, 510), comic = createComic({ calm: () => calm, words }), fx = createEffects(), press = new Map(keys), seen = [];
  for (const f of s.fighters) if (f.carisma) f.carisma.used = true;
  if (weak) s.fighters[1 - second].hp = 45;
  step(s, [0, 0]);
  for (let i = 0; i <= keys.at(-1)[0] + more; i++) {
    const mine = press.get(i) ?? 0, his = guard ? (second ? IN.LEFT : IN.RIGHT) : 0; step(s, second ? [his, mine] : [mine, his]); fx.watch(s);
    for (const e of s.events) { fx.add(e, s); comic.note(e, s); }
    const front = paper(), over = paper(); comic.over(over.ctx, scene, s, view); comic.front(front.ctx, view, s);
    seen.push({ i, tick: s.tick, round: s.round, events: s.events.map((e) => ({ ...e })), front, over, tells: [0, 1].map((a) => comic.tells(s, a)), numbers: fx.count('text'), down: { ...s.fighters[1 - second] } });
  }
  return seen;
}
const texts = (p) => p.all('fillText').map(([t]) => t), blow = (x) => x.events.find((e) => e.type === 'hit'), blows = (seen) => seen.filter(blow).map((x) => x.i);
const most = (seen) => Math.max(...seen.map((x) => x.numbers)), size = (x) => r2(x.front.all('transform')[0][0]);

test('a quick blow has no number; a strong one and a special have theirs, but not in a combo; a guard is said as before', () => {
  assert.equal(most(watch([[0, IN.LIGHT]])), 0); assert.equal(most(watch([[0, IN.HEAVY]])), 1); assert.equal(most(watch([[0, IN.SPECIAL | IN.RIGHT]])), 1);
  const held = watch([[0, IN.LIGHT]], { guard: true }); assert.equal(blow(held.find(blow)).blocked, true); assert.equal(most(held), 1);
  const two = watch([[0, IN.HEAVY], [12, IN.SPECIAL | IN.RIGHT]]).filter(blow); assert.deepEqual(two.map((x) => [blow(x).combo, x.numbers]), [[1, 1], [2, 1]], 'the second is one of a combo: only the number of the first is in the air');
  assert.ok(watch(CHAIN).every((x) => x.numbers === 0));
});

test('the counter of a combo: from the second blow, under the bars of who gives it; it jumps at each blow and grows with them', () => {
  const seen = watch(CHAIN), [, h2, h3] = blows(seen);
  assert.deepEqual(blows(seen).map((i) => blow(seen[i]).combo), [1, 2, 3]); assert.ok(seen.slice(0, h2).every((x) => x.front.said.length === 0));
  assert.deepEqual(texts(seen[h2].front), [`2 ${T.hits}`]); assert.deepEqual(seen[h2].front.all('transform')[0].map(r2), [1.3, 0, 0, 1.3, r2(view.offX + 60 * k), r2(view.offY + 146 * k)]);
  assert.deepEqual(seen[h2].front.all('textAlign'), [['left']]); assert.deepEqual(seen[h2].front.all('textBaseline'), [['top']], 'it grows down, and toward the middle');
  assert.deepEqual(seen.slice(h2, h2 + 8).map(size), [1.3, 1.21, 1.13, 1.08, 1.03, 1.01, 1, 1]); assert.equal(seen[h2].front.said.length, 12);
  assert.deepEqual(texts(seen[h3].front), [`3 ${T.hits}`, T.combo3]); assert.equal(size(seen[h3]), r2((50 / 48) * 1.3)); assert.equal(seen[h3].front.said.length, 17);
  assert.deepEqual(seen[h3].front.all('fillStyle'), [['#ffffff'], ['#e8c547']]); assert.deepEqual(seen[h3].front.all('fillText')[1].slice(1).map(r2), [0, r2(52 * k)]);
  const q = fpsBox(view, { left: 0, top: 0 }); assert.ok(seen[h3].front.all('transform')[0][5] >= q.y + q.h, 'under the counter of the pictures a second');
});

test('it is known on which side a counter is, for as long as it is there: the hint of the swipe makes room for it', () => {
  for (const second of [0, 1]) { const seen = watch(CHAIN, { second }); assert.ok(seen.some((x) => x.tells[second])); for (const x of seen) assert.deepEqual([x.tells[second], x.tells[1 - second]], [x.front.said.length > 0, false], `tick ${x.i}`); }
});

test('when the combo ends its sum is beside the counter, cream, for 45 ticks', () => {
  const seen = watch(CHAIN, { more: 160 }), ended = seen.findIndex((x) => texts(x.front).length === 3), gone = seen.findIndex((x, i) => i > ended && x.front.said.length === 0);
  assert.equal(seen[ended].down.action, 'idle'); assert.equal(seen[ended - 1].down.action, 'getup', 'he is on his feet again');
  assert.deepEqual(texts(seen[ended].front), [`3 ${T.hits}`, '-100', T.combo3]); assert.deepEqual(seen[ended + 1].front.all('fillStyle'), [['#ffffff'], ['#fff3b0'], ['#e8c547']]);
  assert.deepEqual(seen[ended].front.all('fillText').map((a) => a.slice(1).map(r2)), [[0, 0], [r2(80 + 14 * k), 0], [0, r2(52 * k)]], 'after the counter, which is 8 letters');
  assert.equal(gone - ended, 45); assert.equal(seen[ended + 1].front.said.length, 20);
});

test('on the right it is the same, from the right', () => {
  const seen = watch(CHAIN, { second: 1, chars: ['gesu', 'babbo'], more: 160 }), [, h2] = blows(seen), ended = seen.findIndex((x) => texts(x.front).length === 3);
  assert.deepEqual(seen[h2].front.all('transform')[0].map(r2), [1.3, 0, 0, 1.3, r2(view.offX + 900 * k), r2(view.offY + 146 * k)]); assert.deepEqual(seen[h2].front.all('textAlign'), [['right']]);
  assert.deepEqual(seen[ended].front.all('fillText').map(([t, x, y]) => [t, r2(x), r2(y)]), [[`3 ${T.hits}`, r2(-(40 + 14 * k)), 0], ['-100', 0, 0], [T.combo3, 0, r2(52 * k)]]);
});

test('the blow that closes a combo has a word of who gives it, over the head of who takes it; a body that comes down has one, beside it, away from who threw it', () => {
  const seen = watch(CHAIN), [, , h3] = blows(seen), said = seen.filter((x) => x.over.said.length), land = seen.find((x) => x.events.some((e) => e.type === 'land' && e.thrown));
  assert.equal(seen[h3].down.action, 'knockdown'); assert.equal(said[0].i, h3); assert.deepEqual(texts(seen[h3].over), [WORDS.closers.babbo[seen[h3].tick % 3]]);
  assert.deepEqual(seen[h3].over.all('fillStyle'), [[getChar('babbo').skin.fx]], 'the colour of who strikes'); assert.equal(seen[h3].over.said.length, 13);
  const [a, b, , , x, y] = seen[h3].over.all('transform')[0]; assert.equal(r2(x), r2(view.offX + seen[h3].down.x * k)); assert.equal(r2(y), r2(view.offY + (440 - getChar('gesu').stats.h - 34) * k));
  assert.equal(r2(Math.hypot(a, b)), 2.2); assert.equal(Math.abs(r2(Math.atan2(b, a))), 0.1, 'it leans');
  assert.deepEqual(seen.slice(h3, h3 + 7).map((s) => r2(Math.hypot(...s.over.all('transform')[0].slice(0, 2)))), [2.2, 1.77, 1.43, 1.19, 1.05, 1, 1]);
  assert.deepEqual(seen.slice(h3 + 26, h3 + 34).map((s) => r2(s.over.all('globalAlpha')[0][0])), [1, 0.88, 0.75, 0.63, 0.5, 0.38, 0.25, 0.13], 'it goes in 8 ticks');
  assert.deepEqual(texts(land.over), [texts(seen[h3].over)[0], WORDS.lands[land.tick % 3]]); const at = land.over.all('transform')[1], half = 5 * texts(land.over)[1].length; assert.equal(r2(at[4]), r2(view.offX + (land.down.x + getChar('gesu').stats.h / 2) * k + half), 'it begins where he ends'); assert.equal(r2(at[5]), r2(view.offY + (440 - 90) * k));
  const left = watch(CHAIN, { second: 1, chars: ['babbo', 'babbo'] }).find((x) => x.events.some((e) => e.type === 'land' && e.thrown));
  assert.equal(r2(left.over.all('transform')[1][4]), r2(view.offX + (left.down.x - getChar('babbo').stats.h / 2) * k - 5 * texts(left.over)[1].length), 'and ends there when he is thrown to the left');
  assert.equal(said.at(-1).i, land.i + 33); assert.equal(texts(seen[h3 + 34].over).length, 1, 'each lasts 34 ticks');
});

test('the cowbell of Il Bue says its own word when it rings, also in the middle of nothing; not on a guard', () => {
  const ring = (more) => watch([[0, IN.HEAVY]], { chars: ['bue', 'gesu'], ...more }), seen = ring(), [hit] = blows(seen); assert.equal(blows(seen).length, 1);
  assert.deepEqual(texts(seen[hit].over), [T.fatalities.seminatore.bell]); assert.deepEqual(texts(seen[hit - 1].over), []); assert.ok(ring({ guard: true }).every((x) => x.over.said.length === 0));
});

test('the words are chosen by the tick; a list of one works, and so does none', () => {
  const a = watch(CHAIN), b = watch(CHAIN); assert.deepEqual(a.map((x) => texts(x.over)), b.map((x) => texts(x.over)), 'the same fight says the same');
  const late = watch([[1, IN.LIGHT], [7, IN.LIGHT], [15, IN.LIGHT]]), first = (seen) => seen.find((x) => x.over.said.length); assert.notEqual(texts(first(late).over)[0], texts(first(a).over)[0], 'a tick later, another one');
  assert.deepEqual([...new Set(watch(CHAIN, { words: { ...T, closers: { babbo: ['PACCO!'] }, lands: ['TONF!'] } }).flatMap((x) => texts(x.over)))], ['PACCO!', 'TONF!']);
  const none = watch(CHAIN, { words: { ...T, closers: undefined, lands: undefined } }); assert.ok(none.every((x) => x.over.said.length === 0)); assert.equal(texts(none[blows(none)[2]].front).length, 2);
});

test('a K.O. ends the combo at once: the sum is there with the blow', () => {
  const seen = watch([[0, IN.LIGHT], [6, IN.LIGHT]], { weak: true, more: 400 }), [, h2] = blows(seen);
  assert.deepEqual(seen[h2].events.map((e) => e.type), ['hit', 'ko', 'roundEnd']); assert.deepEqual(texts(seen[h2].front), [`2 ${T.hits}`, '-60']); assert.equal(size(seen[h2]), 1.3);
  assert.equal(texts(seen[h2].over).length, 1, 'and it is a blow that closes');
  const next = seen.findIndex((x) => x.round === 2); assert.ok(next > 0); assert.ok(seen.slice(next).every((x) => x.front.said.length === 0 && x.over.said.length === 0), 'what a round says is not said in the next');
});

test('a word stays inside the picture, and under the bars', () => {
  const [, , h3] = blows(watch(CHAIN)), x = (scene) => watch(CHAIN, { scene })[h3].over.all('transform')[0];
  assert.equal(r2(x({ ...view, offX: view.offX + 400 })[4]), r2(view.offX + 960 * k - 30 - 12 * k), 'six letters: 30 pixels from its middle to its end');
  assert.equal(r2(x({ ...view, offX: view.offX - 600 })[4]), r2(view.offX + 30 + 12 * k)); assert.equal(r2(x({ ...view, offY: view.offY - 300 })[5]), r2(view.offY + (BARS_END + 40) * k));
});

test('less motion: nothing jumps, comes in or leans', () => {
  const seen = watch(CHAIN, { calm: true }), [, h2, h3] = blows(seen);
  assert.deepEqual(seen.slice(h2, h2 + 3).map(size), [1, 1, 1]); assert.equal(size(seen[h3]), r2(50 / 48), 'it grows all the same');
  assert.deepEqual(seen[h3].over.all('transform')[0].slice(0, 4).map((v) => v + 0), [1, 0, 0, 1]);
});
