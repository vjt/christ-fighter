import test from 'node:test';
import assert from 'node:assert/strict';
import { NAMES, WORD } from '../../src/app/wardrobe.js';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';

// The control of the clothes (app/wardrobe.js), in the real main.js on a fake browser. What is seen of it is in test/browser/wardrobe.*.
const start = async (opts = {}, hash = '') => { const e = await boot({ hash: `seed=1,cpu=off${hash}`, coarse: false, ...opts }); await e.wearHere(); e.key('Enter'); return e; };
const label = (e) => e.ui.querySelector('.wear').children[0].getAttribute('aria-label'), press = (e) => e.ui.querySelector('.wear').children[0].click(), said = (e) => e.ui.querySelector('.strip').children[1].textContent;
const worn = (e) => e.sb.game.config.clothes, pick = (e, id) => e.button(T.chars[id].name).click(), is = (e, id, set) => assert.equal(label(e), `${WORD}: ${NAMES[id][set]}`), portraits = (e) => e.images.map((i) => i.src.match(/clothes\/(\w+-face-\d)/)?.[1]).filter(Boolean);

test('a press is the next of the four, and after the last the first; the name of the set takes the place of the nickname, and the focus stays where it is', async () => {
  const e = await start(); assert.equal(said(e), `«${T.chars.babbo.nick}»`); is(e, 'babbo', 0); e.ui.querySelector('.wear').children[0].focus();
  for (const set of [1, 2, 3, 0]) { e.key('Enter'); is(e, 'babbo', set); assert.equal(worn(e)[0], set); assert.equal(said(e), NAMES.babbo[set]); assert.equal(e.doc.activeElement.getAttribute('aria-label'), label(e)); assert.equal(e.sb.screen, 'select'); }
  pick(e, 'gesu'); assert.equal(said(e), `«${T.chars.gesu.nick}»`); pick(e, 'babbo'); assert.equal(said(e), NAMES.babbo[0], 'who has been changed says what he wears');
});
test('the device remembers the last clothes of each saint, whoever plays him; what it keeps and is no set is the first', async () => {
  const local = new Map(), e = await start({ local }); press(e); press(e); pick(e, 'bue'); press(e); e.button('SFIDA').click(); pick(e, 'madonna'); for (let i = 0; i < 3; i++) press(e); assert.deepEqual(worn(e), [1, 3]); assert.equal(local.get('sb-clothes'), 'babbo:2 bue:1 madonna:3');
  const again = await start({ local }); assert.equal(worn(again)[0], 2); is(again, 'babbo', 2); assert.equal(said(again), NAMES.babbo[2]); pick(again, 'madonna'); is(again, 'madonna', 3); again.button('SFIDA').click(); pick(again, 'bue'); assert.deepEqual(worn(again), [3, 1]);
  const odd = await start({ local: new Map([['sb-clothes', 'babbo:9 pippo:2 gesu:x bue:-1 madonna']]) }); for (const id of ['babbo', 'gesu', 'bue', 'madonna']) { pick(odd, id); is(odd, id, 0); }
  const none = await start({ storage: () => { throw new Error('SecurityError'); } }); press(none); is(none, 'babbo', 1);
});
test('two of the same never begin in the same clothes: the second takes the next, his round leaves out what the first wears, and it is of that duel alone', async () => {
  const local = new Map([['sb-clothes', 'gesu:3']]), e = await start({ local }); pick(e, 'gesu'); e.button('SFIDA').click(); pick(e, 'gesu'); assert.deepEqual(worn(e), [3, 0], 'after the last the first');
  for (const set of [1, 2, 0, 1]) { press(e); assert.deepEqual(worn(e), [3, set]); } assert.equal(local.get('sb-clothes'), 'gesu:3', 'not remembered');
  e.button(T.back).click(); press(e); assert.equal(worn(e)[0], 0); e.button('SFIDA').click(); assert.deepEqual(worn(e), [0, 1], 'he keeps his'); e.button(T.back).click(); press(e); e.button('SFIDA').click(); assert.deepEqual(worn(e), [1, 2], 'if the first has not taken it');
  pick(e, 'bue'); pick(e, 'gesu'); assert.deepEqual(worn(e), [1, 2]); press(e); assert.deepEqual(worn(e), [1, 3]); pick(e, 'bue'); pick(e, 'gesu'); assert.deepEqual(worn(e), [1, 2], 'another duel');
});
test('the address of the page goes before what is remembered, until he is changed', async () => {
  const local = new Map([['sb-clothes', 'babbo:1']]), e = await start({ local }, ',p1=babbo,p2=babbo,clothes=2-3'); assert.equal(worn(e)[0], 2); e.button('SFIDA').click(); assert.deepEqual(worn(e), [2, 3]); assert.equal(local.get('sb-clothes'), 'babbo:1'); e.button(T.back).click(); press(e); assert.equal(worn(e)[0], 3); assert.equal(local.get('sb-clothes'), 'babbo:3');
  const none = await start({ local: new Map([['sb-clothes', 'babbo:1']]) }, ',p1=babbo,p2=gesu,clothes=0-0'); assert.deepEqual(worn(none), [0, 0]);
});
test('the portrait that a press would show is asked for when the page stands, and that of who was dressed; with less data nothing before the press', async () => {
  const e = await start({ local: new Map([['sb-clothes', 'bue:2']]) }); assert.deepEqual(portraits(e).sort(), ['babbo-face-1', 'bue-face-2']); press(e); assert.deepEqual(portraits(e).sort(), ['babbo-face-1', 'babbo-face-2', 'bue-face-2']);
  const less = await start({ local: new Map([['sb-clothes', 'bue:2']]), connection: { saveData: true } }); assert.deepEqual(portraits(less), []); press(less); assert.deepEqual(portraits(less), ['babbo-face-1']); pick(less, 'bue'); assert.deepEqual(portraits(less), ['babbo-face-1', 'bue-face-2']);
});
test('in the lessons he wears his own, on the ladder too, and whom he meets is as he came; back from there the duel has its two', async () => {
  const local = new Map([['sb-clothes', 'babbo:2 gesu:1 giuseppe:3']]), e = await start({ local }); e.button('SFIDA').click(); assert.deepEqual(worn(e), [2, 1]); e.button(T.back).click(); e.button('SCALA SANTA').click(); assert.deepEqual(worn(e), [2, 0]);
  const l = await boot({ hash: 'seed=1,cpu=off', coarse: false, local }); await l.wearHere(); l.button(T.lessons).click(); for (let i = 0; l.sb.screen !== 'lessons' && i < 500; i++) { await l.settle(); l.frame(); } assert.deepEqual(worn(l), [2, null]); pick(l, 'giuseppe'); assert.deepEqual(worn(l), [3, null]); press(l); assert.deepEqual(worn(l), [0, null]);
});
