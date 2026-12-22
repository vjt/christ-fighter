import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../../src/data/strings.js';
import { IN } from '../../src/sim/constants.js';
import { KEYMAP } from '../../src/input/keyboard.js';
import { padToInput } from '../../src/input/gamepad.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot } from '../helpers/dom.js';
import { newFight, place, run } from '../helpers/sim.js';

const page = (e) => e.ui.children[0];
const told = (e) => page(e).all().filter((x) => x.tagName === 'DT').map((x) => x.textContent);
const how = (e) => page(e).all().filter((x) => x.tagName === 'DD').map((x) => x.textContent);

test('the keys that COMANDI names do what it says', () => {
  const row = (what) => T.keys.find(([w]) => w === what)[1];
  const says = [['Muoversi', { A: IN.LEFT, D: IN.RIGHT }], ['Salto', { W: IN.UP }], ['Accucciarsi', { S: IN.DOWN }], ['Pugni', { J: IN.LIGHT, K: IN.HEAVY, Z: IN.LIGHT, X: IN.HEAVY }],
    ['Calci', { N: IN.LOW_LIGHT, M: IN.LOW_HEAVY, C: IN.LOW_LIGHT, V: IN.LOW_HEAVY }], ['Presa', { J: IN.LIGHT, N: IN.LOW_LIGHT }], ['Speciale', { L: IN.SPECIAL }], ['Combo', { J: IN.LIGHT, K: IN.HEAVY, L: IN.SPECIAL }], ['Super', { B: IN.SUPER }], ['Fatality', { J: IN.LIGHT }]];
  for (const [what, keys] of says) for (const [k, bit] of Object.entries(keys)) { assert.match(row(what), new RegExp(`\\b${k}\\b`), what); assert.equal(KEYMAP[`Key${k}`], bit, `${what}: ${k}`); }
  assert.match(row('Super'), /SPAZIO/); assert.equal(KEYMAP.Space, IN.SUPER);
  const pad = (i) => padToInput({ axes: [0, 0], buttons: Array.from({ length: 17 }, (_, j) => ({ pressed: j === i, value: 0 })) }).pulses;
  assert.deepEqual([0, 1, 2, 3].map(pad).sort(), [IN.LIGHT, IN.HEAVY, IN.LOW_LIGHT, IN.LOW_HEAVY].sort(), 'four buttons'); assert.equal(pad(4), IN.SPECIAL); assert.equal(pad(5), IN.SUPER); assert.equal(pad(6), IN.LIGHT | IN.LOW_LIGHT, 'LT');
});

test('the combo that COMANDI teaches is three blows for everybody, on everybody, with the keys and with the fingers', () => {
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (const third of [IN.SPECIAL | IN.RIGHT, IN.SPECIAL | IN.SW_RIGHT]) for (const every of [8, 14]) {
    const s = place(newFight({ chars: [a, b] }), 400, 401); run(s, 1); let combo = 0; // side by side, as near as they can be
    for (let t = 0; t < 100; t++) { run(s, 1, [IN.LIGHT, IN.HEAVY, third][t / every] || 0); for (const e of s.events) if (e.type === 'hit' && e.attacker === 0) combo = Math.max(combo, e.combo); }
    assert.ok(combo >= 3, `${a} on ${b}, a press every ${every} ticks: ${combo}`);
  }
});

test('COMANDI on a computer: keys and gamepad, from the title and from the pause, and back where one was', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false });
  assert.ok(page(e).all().some((x) => x.textContent === T.commandsHint), 'the title says where the keys are');
  const closes = { Escape: () => e.key('Escape'), Enter: () => e.key('Enter'), 'a tap': () => page(e).click(), INDIETRO: () => e.button('INDIETRO').click() };
  for (const [name, close] of Object.entries(closes)) {
    e.button('COMANDI').click(); assert.deepEqual(told(e), [...T.keys, T.pad].map(([w]) => w)); assert.deepEqual(how(e), [...T.keys, T.pad].map(([, h]) => h));
    close(); assert.equal(e.sb.screen, 'title', name); assert.deepEqual(told(e), [], name); assert.ok(e.buttons().includes('PREMI INVIO'), name);
  }
  e.button('PREMI INVIO').click(); e.button('SCALA SANTA').click(); e.until(() => e.sb.state.phase === 'fight');
  for (const [name, close] of Object.entries(closes)) {
    e.key('Escape'); const { tick } = e.sb.state;
    e.button('COMANDI').click(); e.frame(30); assert.deepEqual(told(e), [...T.keys, T.pad].map(([w]) => w));
    close(); e.frame(30); assert.ok(e.buttons().includes('RIPRENDI'), name); assert.equal(e.sb.state.tick, tick, `${name}: the fight still waits`);
    e.key('Escape'); e.frame(5); assert.ok(e.sb.state.tick > tick, name);
  }
});

test('COMANDI on a phone: the touches, and the gamepad only when there is one', async () => {
  let there = [null, null];
  const e = await boot({ hash: 'seed=1', pads: () => there });
  assert.ok(!page(e).all().some((x) => x.textContent === T.commandsHint));
  e.button('COMANDI').click(); assert.deepEqual(told(e), T.touches.map(([w]) => w)); assert.deepEqual(how(e), T.touches.map(([, h]) => h));
  page(e).click();
  const pad = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; there = [pad];
  e.button('COMANDI').click(); assert.equal(told(e).at(-1), T.pad[0]);
  pad.buttons[9] = { pressed: true, value: 1 }; e.frame(1); assert.ok(e.buttons().includes('TOCCA PER INIZIARE'), 'Start closes it');
});

test('the motions with the arrows can be switched off in COMANDI, and stay off', async () => {
  const kept = {}, storage = () => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, storage }), shown = () => T.keys.filter((r) => r[2]).map(([w]) => !page(e).all().find((x) => x.textContent === w).hidden);
  const [on, off] = [T.yes, T.no].map((w) => `${T.arrows}: ${w}`);
  e.button('COMANDI').click(); assert.deepEqual(shown(), [true, true, true]);
  e.button(on).click(); assert.deepEqual(shown(), [false, false, false]); assert.ok(e.buttons().includes(off), 'the page stays open');
  e.button('INDIETRO').click(); e.button('COMANDI').click(); assert.ok(e.buttons().includes(off)); assert.deepEqual(shown(), [false, false, false]);
  assert.equal(kept['sb-arrows'], 'no');
  e.button(off).click(); assert.ok(e.buttons().includes(on)); assert.equal(kept['sb-arrows'], 'yes');
});

test('in the real game: down, forward and a punch is the gift, not a punch; switched off it is a punch', async () => {
  for (const [kept, move] of [[null, 'regalo'], ['no', 'L1']]) {
    const e = await boot({ hash: 'autostart,seed=1,cpu=off', coarse: false, storage: () => ({ getItem: (k) => (k === 'sb-arrows' ? kept : null), setItem() {} }) });
    e.until(() => e.sb.state.phase === 'fight');
    e.key('KeyS'); e.frame(3); e.key('KeyD'); e.frame(2); e.keyup('KeyS'); e.frame(2); e.key('KeyJ'); e.frame(2);
    assert.equal(e.sb.state.fighters[0].moveId, move);
  }
});
