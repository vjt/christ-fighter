import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT } from '../../src/app/flight.js';
import { WORLD } from '../../src/app/roads.js';
import { LADDER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { HOME } from '../../src/render/late.js';
import { boot } from '../helpers/dom.js';

const PLACES = Object.keys(WORLD.places), newPad = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }), push = (pad, i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
const stops = (e) => e.ui.all().filter((x) => /\bstop\b/.test(x.className ?? '')), of = (e, place) => stops(e).find((s) => s.children.some((c) => c.textContent === T.places[place]));
const faces = (e, place) => of(e, place).querySelector('.faces').children.map((f) => (f.className === 'beaten' ? 'x' : 'o')).join(''), text = (e) => e.ui.all().map((x) => x.textContent).filter(Boolean);
const chosen = (e) => stops(e).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('aria-label')), roads = (e) => e.ui.all().find((x) => x.innerHTML?.includes('roads')).innerHTML, dashes = (e) => e.ui.querySelectorAll('.dash').length;
const toFoe = async (o = {}) => { const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, ...o }); await e.map(); e.key('Enter'); e.button('SFIDA').click(); return e; };
const beats = (e, winner = 0) => { e.until(() => e.sb.state.phase === 'fight'); Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner } }); e.until(() => e.sb.screen !== 'fight'); };

test('LUOGO opens the map on the home of who is fought; a touch on another place goes on from there at once', async () => {
  const e = await toFoe(); assert.deepEqual(e.buttons().slice(-3), [T.back, T.place, T.go]); e.button(T.place).click(); assert.equal(e.sb.screen, 'map'); assert.ok(text(e).includes(T.where));
  const home = HOME[e.sb.game.config.chars[1]]; assert.deepEqual(chosen(e), [T.places[home]]); for (const p of PLACES) assert.equal(faces(e, p), p === home ? 'o' : '', p); assert.equal(stops(e).length, PLACES.length);
  e.button(T.places.grotto).click(); assert.deepEqual([e.sb.screen, e.sb.game.config.place], ['guide', 'grotto']);
});
test('with the arrows and with a pad one only chooses there; up and down go to the buttons, Enter goes on, Esc goes back', async () => {
  const pad = newPad(), e = await toFoe({ pads: () => [pad] }), at = () => e.sb.game.config.place, press = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); }; e.button(T.place).click();
  e.key('ArrowRight'); const first = at(); assert.ok(PLACES.includes(first) && first !== HOME[e.sb.game.config.chars[1]]); assert.deepEqual([e.sb.screen, chosen(e)], ['map', [T.places[first]]]); assert.equal(e.doc.activeElement.getAttribute('aria-label'), T.places[first], 'the focus goes with it');
  press(15); assert.ok(at() !== first); assert.equal(e.sb.screen, 'map'); press(14); assert.equal(at(), first);
  e.key('ArrowDown'); assert.equal(e.doc.activeElement.textContent, T.back); assert.equal(at(), first); e.key('ArrowUp'); assert.equal(e.doc.activeElement.getAttribute('aria-label'), T.places[first], 'back on the one that is chosen');
  e.key('Escape'); assert.equal(e.sb.screen, 'opponent'); e.button(T.place).click(); e.key('ArrowRight'); e.key('Enter'); assert.deepEqual([e.sb.screen, at()], ['guide', first]);
});
test('the road of the Scala Santa: before the first match nobody is beaten; then the red cross is on who is, and not on the stable, where another one waits', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }); await e.map(); e.key('Enter'); e.button('SCALA SANTA').click(); const { rungs } = e.sb.game.ladder, { name, nick } = T.chars[rungs[0]];
  assert.deepEqual(rungs, LADDER_ORDER.filter((id) => id !== 'babbo')); assert.equal(e.sb.screen, 'rung'); assert.deepEqual(e.buttons(), [T.next]); assert.ok(text(e).includes(`${T.rung} 1 / 9`) && text(e).includes(`${name} «${nick}»`));
  assert.equal(faces(e, 'pole'), '', 'who climbs is not on it'); assert.equal(faces(e, 'stable'), 'oo'); assert.ok(roads(e).includes('ahead') && !roads(e).includes('walked')); assert.equal(dashes(e), 0); assert.ok(of(e, HOME[rungs[0]]).className.includes('next'));
  e.button(T.next).click(); e.button(T.go).click(); beats(e); assert.equal(e.sb.screen, 'rung'); assert.equal(faces(e, HOME[rungs[0]]), rungs.filter((id) => HOME[id] === HOME[rungs[0]]).map((id) => (id === rungs[0] ? 'x' : 'o')).join('')); assert.ok(dashes(e) > 2 && !roads(e).includes('walked'), 'the last stretch is drawn by itself');
  assert.equal(stops(e).filter((s) => s.className.includes('next')).length, 1); assert.ok(of(e, HOME[rungs[1]]).className.includes('next')); e.button(T.next).click(); e.button(T.go).click(); beats(e); assert.ok(roads(e).includes('walked') && dashes(e) > 2);
});
test('it goes on by itself two seconds after the camera stands, in sight, and at once at a touch anywhere or at any key; who has lost does not see it', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }); await e.map(); e.key('Enter'); e.button('SCALA SANTA').click();
  e.frame(3, 1000); assert.equal(e.sb.screen, 'rung'); e.doc.visibilityState = 'hidden'; e.doc.fire('visibilitychange'); e.frame(9, 1000); assert.equal(e.sb.screen, 'rung', 'nobody looks');
  e.doc.visibilityState = 'visible'; e.doc.fire('visibilitychange'); e.frame(1, FLIGHT); e.frame(19, 100); assert.equal(e.sb.screen, 'rung', 'from the beginning'); e.frame(5, 100); assert.equal(e.sb.screen, 'guide');
  e.button(T.go).click(); beats(e); assert.equal(e.sb.screen, 'rung'); e.ui.children[0].click(); assert.equal(e.sb.screen, 'guide'); e.button(T.go).click();
  beats(e, 1); assert.equal(e.sb.screen, 'result'); e.button(T.retry).click(); assert.equal(e.sb.screen, 'guide'); e.button(T.go).click(); beats(e); e.key('KeyX'); assert.equal(e.sb.screen, 'guide');
});
test('on a phone that is upright the road waits until it is turned', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off,touch' }), turn = (w, h) => { Object.assign(e, { w, h }); e.win.fire('resize'); e.frame(2); }; await e.map(); e.button('TOCCA PER INIZIARE').click(); e.button('SCALA SANTA').click(); assert.equal(e.sb.screen, 'rung');
  turn(390, 844); e.frame(9, 1000); assert.equal(e.sb.screen, 'rung'); turn(844, 390); e.frame(4, 1000); assert.equal(e.sb.screen, 'rung'); e.frame(1, 1000); assert.equal(e.sb.screen, 'guide');
});
test('as long as the map is not here no page speaks of it, and the ladder goes on to the commands; a picture that does not come leaves the names and the roads', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }); e.key('Enter'); assert.notEqual(e.sb.map, 'here'); e.button('SFIDA').click(); assert.ok(!e.buttons().includes(T.place)); e.key('Escape'); e.button('SCALA SANTA').click(); assert.equal(e.sb.screen, 'guide');
  const bare = await toFoe({ image: (url) => (url.includes('assets/map/') ? 'never' : 'load') }); bare.button(T.place).click(); assert.equal(stops(bare).length, PLACES.length); assert.ok(bare.ui.all().some((x) => x === bare.images.find((i) => i.src.includes('sheet')) && x.className.includes('plain'))); bare.button(T.places.pole).click(); assert.equal(bare.sb.screen, 'guide');
});
const larges = (e) => e.images.map((i) => /assets\/map\/([a-z]+)\.webp/.exec(i.src)?.[1]).filter((id) => id && id !== 'sheet'), less = { connection: { saveData: true } };
test('on the road the large drawing of the next place is asked for, and that of the rung after it; for who saves data only the first, and none any more once the page is gone', async () => {
  for (const saves of [false, true]) {
    // the pictures of who is fought come when the page of the road is there, or when it is gone
    for (const gone of [false, true]) {
      let free = false; const late = [], e = await boot({ hash: 'seed=1,cpu=off,p1=babbo', coarse: false, ...(saves && less), image: (url, img) => { if (free || !/\/asinello(-light)?\.webp/.test(url)) return 'load'; late.push(img); return 'never'; } });
      await e.map(); e.key('Enter'); e.button('SCALA SANTA').click(); const { rungs } = e.sb.game.ladder; assert.deepEqual([rungs[0], HOME[rungs[0]] === HOME[rungs[1]]], ['asinello', false]);
      await e.comes('his pictures are asked for', () => late.length); e.frame(20); await e.settle(); assert.deepEqual(larges(e), [], 'the match goes first'); assert.equal(e.sb.screen, 'rung');
      if (gone) { e.button(T.next).click(); e.button(T.go).click(); } free = true; for (const img of late) { img.complete = true; img.naturalWidth = img.naturalHeight = 1000; img.onload?.(); img.fire('load'); }
      if (gone) await e.comes('the match', () => e.sb.screen === 'fight' && e.sb.state.tick > 1); const wanted = [HOME[rungs[0]], HOME[rungs[1]]].slice(0, saves ? 1 - gone : 2);
      await e.comes('the large drawings', () => larges(e).length >= wanted.length); for (let i = 0; i < 20; i++) { e.frame(); await e.settle(); } assert.deepEqual(larges(e), wanted, `saves ${saves}, gone ${gone}`);
    }
  }
});
test('in the row the large drawings of the place in the middle and of those beside it are asked for; for who saves data only that of the middle, and when the row moves on that of the new one', async () => {
  for (const saves of [false, true]) {
    const e = await toFoe(saves ? less : {}); e.button(T.place).click(); const row = e.ui.querySelector('.choice'), home = PLACES.indexOf(HOME[e.sb.game.config.chars[1]]), next = home ? home - 1 : 1, wanted = new Set();
    stops(e).forEach((s, i) => { s.getBoundingClientRect = () => ({ left: 100 * i }); });
    for (const at of [home, next]) {
      for (const [i, place] of PLACES.entries()) if (Math.abs(i - at) < (saves ? 1 : 2)) wanted.add(place);
      row.scrollLeft = 100 * at; row.fire('scroll'); await e.comes('the large drawings', () => larges(e).length >= wanted.size); for (let i = 0; i < 20; i++) { e.frame(); await e.settle(); }
      assert.deepEqual(larges(e).sort(), [...wanted].sort(), `saves ${saves}, ${PLACES[at]} in the middle`); assert.deepEqual(chosen(e), [T.places[PLACES[at]]]);
    }
  }
});
test('while the large drawings are on their way nobody but the game asks for frames, on the road or in the match', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, image: (url) => (/assets\/map\/[a-z]+\.webp/.test(url) && !url.includes('sheet') ? 'never' : 'load') }); await e.map(); e.key('Enter'); e.button('SCALA SANTA').click();
  await e.comes('the first of them', () => e.images.some((i) => i.src.includes(`assets/map/${HOME[e.sb.game.ladder.rungs[0]]}.webp`)));
  for (const screen of ['rung', 'fight']) { if (screen === 'fight') { e.button(T.next).click(); e.button(T.go).click(); } e.frame(5); assert.equal(e.sb.screen, screen); assert.equal(e.frames.length, 1, screen); }
});
