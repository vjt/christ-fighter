import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, roadOf } from '../../src/app/map.js';
import { LADDER_ORDER, ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { HOME } from '../../src/render/late.js';
import { boot } from '../helpers/dom.js';

const newPad = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }), push = (pad, i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
const ends = (dashes) => { const all = dashes.join('').match(/-?[\d.]+/g).map(Number); return [all.slice(0, 2), all.slice(-2)]; };
const stops = (e) => e.ui.all().filter((x) => /\bstop\b/.test(x.className ?? '')), of = (e, place) => stops(e).find((s) => s.children.some((c) => c.textContent === T.places[place]));
const faces = (e, place) => of(e, place).children[0].children.map((f) => (f.className === 'beaten' ? 'x' : 'o')).join(''), text = (e) => e.ui.all().map((x) => x.textContent).filter(Boolean);
const chosen = (e) => stops(e).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('aria-label')), pathsOf = (e) => e.ui.all().find((x) => x.className === 'roads').innerHTML;
const toFoe = async (o = {}) => { const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, ...o }); await e.map(); e.key('Enter'); e.button('SFIDA').click(); return e; };
const beats = (e, winner = 0) => { e.until(() => e.sb.state.phase === 'fight'); Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner } }); e.until(() => e.sb.screen !== 'fight'); };

test('every home is on the map, with its name, and every ladder has its roads, to the chest', () => {
  assert.deepEqual(Object.keys(PLACES).sort(), [...new Set(Object.values(HOME))].sort()); assert.deepEqual(Object.keys(T.places).sort(), Object.keys(PLACES).sort());
  for (const id of ROSTER_ORDER) {
    const way = [...ladderOf(id).map((c) => HOME[c]), 'chest']; for (let i = 1; i < way.length; i++) assert.equal(roadOf(way[i - 1], way[i]).length > 0, way[i - 1] !== way[i], `${id}: ${way[i - 1]} ${way[i]}`);
    const all = way.slice(1).flatMap((to, i) => roadOf(way[i], to)).join('').match(/-?[\d.]+/g).map(Number); assert.ok(all.every((v, i) => v >= 0 && v <= (i % 2 ? 100 : 200)), id);
  }
});
test('a road is the same the other way round, and two roads of one saint do not begin or end on each other', () => { // that they reach the drawings is seen on the picture: test/browser/map.phone.spec.js
  for (const id of ROSTER_ORDER) {
    const way = [...ladderOf(id).map((c) => HOME[c]), 'chest'], at = {};
    for (const [i, to] of way.slice(1).entries()) {
      const from = way[i]; if (from === to) continue;
      const [a, b] = ends(roadOf(from, to)); (at[from] ??= []).push(a); (at[to] ??= []).push(b);
      if (to !== 'chest') { const [back, there] = ends(roadOf(to, from)); assert.deepEqual([there, back], [a, b], `${to} ${from}`); }
    }
    for (const [place, all] of Object.entries(at)) for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 3, `${id}, ${place}: ${a} and ${b}`);
  }
});
test('LUOGO opens the map on the home of who is fought; a touch on another place goes on from there at once', async () => {
  const e = await toFoe(); assert.deepEqual(e.buttons().slice(-3), [T.back, T.place, T.go]); e.button(T.place).click(); assert.equal(e.sb.screen, 'map'); assert.ok(text(e).includes(T.where));
  const home = HOME[e.sb.game.config.chars[1]]; assert.deepEqual(chosen(e), [T.places[home]]); for (const p of Object.keys(PLACES)) assert.equal(faces(e, p), p === home ? 'o' : '', p); assert.equal(stops(e).length, Object.keys(PLACES).length);
  e.button(T.places.grotto).click(); assert.deepEqual([e.sb.screen, e.sb.game.config.place], ['guide', 'grotto']);
});
test('with the arrows and with a pad one only chooses there; up and down go to the buttons, Enter goes on, Esc goes back', async () => {
  const pad = newPad(), e = await toFoe({ pads: () => [pad] }), at = () => e.sb.game.config.place, press = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); }; e.button(T.place).click();
  e.key('ArrowRight'); const first = at(); assert.ok(first in PLACES && first !== HOME[e.sb.game.config.chars[1]]); assert.deepEqual([e.sb.screen, chosen(e)], ['map', [T.places[first]]]); assert.equal(e.doc.activeElement.getAttribute('aria-label'), T.places[first], 'the focus goes with it');
  press(15); assert.ok(at() !== first); assert.equal(e.sb.screen, 'map'); press(14); assert.equal(at(), first);
  e.key('ArrowDown'); assert.equal(e.doc.activeElement.textContent, T.back); assert.equal(at(), first); e.key('ArrowUp'); assert.equal(e.doc.activeElement.getAttribute('aria-label'), T.places[first], 'back on the one that is chosen');
  e.key('Escape'); assert.equal(e.sb.screen, 'opponent'); e.button(T.place).click(); e.key('ArrowRight'); e.key('Enter'); assert.deepEqual([e.sb.screen, at()], ['guide', first]);
});
test('the road of the Scala Santa: before the first match nobody is beaten; then the red cross is on who is, and not on the stable, where another one waits', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }); await e.map(); e.key('Enter'); e.button('SCALA SANTA').click(); const { rungs } = e.sb.game.ladder, { name, nick } = T.chars[rungs[0]];
  assert.deepEqual(rungs, LADDER_ORDER.filter((id) => id !== 'babbo')); assert.equal(e.sb.screen, 'rung'); assert.deepEqual(e.buttons(), [T.next]); assert.ok(text(e).includes(`${T.rung} 1 / 7`) && text(e).includes(`${name} «${nick}»`));
  assert.equal(faces(e, 'pole'), '', 'who climbs is not on it'); assert.equal(faces(e, 'stable'), 'oo'); assert.ok(!pathsOf(e).includes('walked')); assert.ok(of(e, HOME[rungs[0]]).className.includes('next'));
  e.button(T.next).click(); e.button(T.go).click(); beats(e); assert.equal(e.sb.screen, 'rung'); assert.equal(faces(e, HOME[rungs[0]]), rungs.filter((id) => HOME[id] === HOME[rungs[0]]).map((id) => (id === rungs[0] ? 'x' : 'o')).join('')); assert.ok(pathsOf(e).includes('walked now'));
  assert.equal(stops(e).filter((s) => s.className.includes('next')).length, 1); assert.ok(of(e, HOME[rungs[1]]).className.includes('next'));
});
test('it goes on by itself after four seconds in sight, and at once at a touch anywhere or at any key; who has lost does not see it', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }); await e.map(); e.key('Enter'); e.button('SCALA SANTA').click();
  e.frame(3, 1000); assert.equal(e.sb.screen, 'rung'); e.doc.visibilityState = 'hidden'; e.doc.fire('visibilitychange'); e.frame(9, 1000); assert.equal(e.sb.screen, 'rung', 'nobody looks');
  e.doc.visibilityState = 'visible'; e.doc.fire('visibilitychange'); e.frame(3, 1000); assert.equal(e.sb.screen, 'rung', 'from the beginning'); e.frame(2, 1000); assert.equal(e.sb.screen, 'guide');
  e.button(T.go).click(); beats(e); assert.equal(e.sb.screen, 'rung'); e.ui.children[0].click(); assert.equal(e.sb.screen, 'guide'); e.button(T.go).click();
  beats(e, 1); assert.equal(e.sb.screen, 'result'); e.button(T.retry).click(); assert.equal(e.sb.screen, 'guide'); e.button(T.go).click(); beats(e); e.key('KeyX'); assert.equal(e.sb.screen, 'guide');
});
test('on a phone that is upright the road waits until it is turned', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off,touch' }), turn = (w, h) => { Object.assign(e, { w, h }); e.win.fire('resize'); e.frame(2); }; await e.map(); e.button('TOCCA PER INIZIARE').click(); e.button('SCALA SANTA').click(); assert.equal(e.sb.screen, 'rung');
  turn(390, 844); e.frame(9, 1000); assert.equal(e.sb.screen, 'rung'); turn(844, 390); e.frame(3, 1000); assert.equal(e.sb.screen, 'rung'); e.frame(2, 1000); assert.equal(e.sb.screen, 'guide');
});
test('as long as the map is not here no page speaks of it, and the ladder goes on to the commands; a picture that does not come leaves the names and the roads', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }); e.key('Enter'); assert.notEqual(e.sb.map, 'here'); e.button('SFIDA').click(); assert.ok(!e.buttons().includes(T.place)); e.key('Escape'); e.button('SCALA SANTA').click(); assert.equal(e.sb.screen, 'guide');
  const bare = await toFoe({ image: (url) => (url.includes('map.webp') ? 'never' : 'load') }); bare.button(T.place).click(); assert.equal(stops(bare).length, Object.keys(PLACES).length); assert.ok(bare.ui.all().every((x) => x.className !== 'chart painted')); bare.button(T.places.pole).click(); assert.equal(bare.sb.screen, 'guide');
});
