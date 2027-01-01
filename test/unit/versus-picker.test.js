import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../helpers/dom.js';
import { T } from '../../src/data/strings.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { SCREENS } from '../../src/app/screens.js';

const pad = () => ({ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) });
async function pick() {
  const a = pad(), b = pad(), list = [b, null, a];
  const e = await boot({ hash: 'seed=7', coarse: false, pads: () => list });
  const tap = (p, i) => { p.buttons[i].pressed = true; e.frame(2); p.buttons[i].pressed = false; e.frame(2); };
  e.frame(2); tap(a, 15);
  assert.equal(e.doc.activeElement.textContent, T.twoPlayers);
  tap(a, 0); assert.equal(e.sb.screen, 'pair');
  tap(a, 0); tap(b, 0);
  assert.equal(e.sb.screen, 'opponent');
  assert.equal(e.ui.querySelectorAll('.fighter-pick').length, 2);
  return { e, a, b, tap, list, chars: () => e.sb.game.config.chars };
}

test('both players choose at once, independently, with held directions consumed once', async () => {
  const { e, a, b, tap, chars } = await pick();
  assert.deepEqual(chars(), ROSTER_ORDER.slice(0, 2));
  a.axes[0] = -1; b.buttons[15].pressed = true; e.frame(15);
  assert.deepEqual(chars(), [ROSTER_ORDER.at(-1), ROSTER_ORDER[2]]);
  a.axes[0] = 0; b.buttons[15].pressed = false; e.frame(2);
  tap(a, 15); tap(b, 14); tap(a, 15);
  assert.deepEqual(chars(), [ROSTER_ORDER[1], ROSTER_ORDER[1]]);
  tap(b, 15);
  const selected = [...chars()];
  tap(a, 9); assert.equal(e.sb.screen, 'guide'); tap(a, 0);
  await e.settle(); e.until(() => e.sb.state.phase === 'fight');
  assert.deepEqual(e.sb.state.fighters.map((f) => f.charId), selected);
  Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 0 } });
  e.until(() => e.sb.screen === 'result'); e.button(T.changeSaint).click();
  assert.equal(e.ui.querySelectorAll('.fighter-pick').length, 2);
  tap(b, 15); assert.deepEqual(chars(), [selected[0], ROSTER_ORDER[3]]);
});

test('a disconnect while choosing stops confirmation and keeps the remaining player', async () => {
  const { e, a, tap, list, chars } = await pick();
  list[0] = null; e.frame(2); tap(a, 0);
  assert.equal(e.sb.screen, 'opponent');
  assert.ok(e.ui.all().some((el) => el.textContent === T.padJoin[1]));
  const c = pad(); list[1] = c; tap(c, 9);
  assert.equal(e.sb.screen, 'opponent'); tap(c, 15);
  assert.deepEqual(chars(), [ROSTER_ORDER[0], ROSTER_ORDER[2]]);
  tap(a, 1); assert.equal(e.sb.screen, 'select');
  assert.deepEqual(e.sb.game.config.cpu, [null, 'parroco']);
});

test('the two attack shortcuts do not back out or open the map while choosing', async () => {
  const { e, a, b, tap } = await pick();
  await e.settle(); e.frame(2);
  tap(a, 6); assert.equal(e.sb.screen, 'opponent');
  tap(b, 7); assert.equal(e.sb.screen, 'opponent');
});

test('a player can rejoin on the map without confirming the place by accident', async () => {
  for (const join of [0, 9]) {
    const { e, a, b, list, tap } = await pick();
    await e.settle(); e.frame(2);
    tap(a, 3); assert.equal(e.sb.screen, 'map');
    list[0] = null; e.frame(2);
    list[1] = b; tap(b, join);
    assert.equal(e.sb.screen, 'map');
    tap(b, 15); const place = e.sb.game.config.place;
    tap(b, 0); assert.equal(e.sb.screen, 'guide');
    assert.equal(e.sb.game.config.place, place);
  }
});

test('both pads can wake up on a card, on the guide and after the fight', async () => {
  const { e, a, b, list, tap } = await pick();
  const wake = () => {
    list[0] = list[2] = null; e.frame(3);
    list[0] = b; list[2] = a; tap(a, 0); tap(b, 9);
  };
  tap(a, 2); assert.ok(e.ui.querySelector('.told'));
  wake(); assert.ok(e.ui.querySelector('.told'));
  tap(b, 1); assert.ok(e.ui.querySelector('.fighter-pick'));
  tap(a, 9); assert.equal(e.sb.screen, 'guide');
  wake(); assert.equal(e.sb.screen, 'guide');
  tap(b, 0); await e.settle(); e.until(() => e.sb.state.phase === 'fight');
  Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 1 } });
  e.until(() => e.sb.screen === 'result');
  wake(); assert.equal(e.sb.screen, 'result');
  tap(a, 0); assert.equal(e.sb.screen, 'guide');
});

test('Enter twice on an arrow or the clothes keeps the same control and does not start the fight', async () => {
  const { e } = await pick();
  await e.wearHere();
  for (const i of [0, 1]) {
    const box = () => e.ui.querySelectorAll('.fighter-pick')[i];
    for (const which of [0, 1, 2]) {
      const control = () => which === 2 ? box().querySelector('.wear').querySelector('button') : box().querySelectorAll('.pick-arrow')[which];
      const choice = () => (which === 2 ? e.sb.game.config.clothes : e.sb.game.config.chars)[i];
      control().focus();
      for (let n = 0; n < 2; n++) {
        const before = choice(); e.key('Enter');
        assert.equal(e.sb.screen, 'opponent'); assert.notEqual(choice(), before);
        assert.ok(e.doc.activeElement === control(), 'the focus stays on the same control');
      }
    }
  }
});

test('only in a solo duel does the opponent page ask for the first fighter’s model', async () => {
  const { e, a, tap } = await pick(), wants = () => SCREENS.opponent.wants(e.sb.game) ?? [];
  assert.deepEqual(wants(), []);
  tap(a, 15); assert.deepEqual(wants(), []);
  assert.deepEqual(e.sb.game.likely, [], 'no background model requests while both players are choosing');
  tap(a, 1); e.button(T.duel).click();
  assert.equal(e.sb.screen, 'opponent'); assert.deepEqual(wants(), [e.sb.game.config.chars[0]]);
});
