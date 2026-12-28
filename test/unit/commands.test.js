import test from 'node:test';
import assert from 'node:assert/strict';
import { placesOf } from '../../src/app/guide.js';
import { comboOf, rowsOf } from '../../src/app/card.js';
import { press } from '../../src/ai/cpu.js';
import { FATALITIES } from '../../src/data/fatalities.js';
import { createGestures, swipeDist } from '../../src/input/gesture.js';
import { drawSwipe, swipeMark, WAYS as ARROWS } from '../../src/render/swipe.js';
import { specialDir } from '../../src/sim/moves.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { createHands } from '../../src/input/hands.js';
import { padToInput } from '../../src/input/gamepad.js';
import { KEYMAP } from '../../src/input/keyboard.js';
import { MOTIONS, withMotions } from '../../src/input/motions.js';
import { computeLayout, VIEWPORTS } from '../../src/input/touch-layout.js';
import { IN } from '../../src/sim/constants.js';
import { boot } from '../helpers/dom.js';
import { newFight, place, run } from '../helpers/sim.js';

const page = (e) => e.ui.children[0], WAYS = ['keys', 'pad', 'touch'];
const text = (e) => e.textContent + e.children.map(text).join(''); // here an element does not count the words of what is in it
const told = (e) => page(e).all().filter((x) => x.tagName === 'DT').map(text), how = (e) => page(e).all().filter((x) => x.tagName === 'DD').map(text);
const caps = (e) => page(e).all().filter((x) => x.tagName === 'KBD').map(text), way = (e) => page(e)?.className.match(/guide (\w+)/)?.[1] ?? null;
const newPad = (id) => ({ id, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }), push = (pad, i, pressed = true) => { pad.buttons[i] = { pressed, value: +pressed }; };
const finger = (e) => e.win.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 5, clientY: 5 });

test('the keys and the buttons that the pages name do what they say, for every maker of pads', () => {
  const BIT = { L: IN.LIGHT, H: IN.HEAVY, K: IN.LOW_LIGHT, KH: IN.LOW_HEAVY, super: IN.SUPER, n: IN.SPECIAL }, code = (cap) => Object.entries(T.caps).find(([, v]) => v === cap)?.[0] ?? `Key${cap}`;
  const keys = createHands('keys'); for (const [what, bit] of Object.entries(BIT)) { const [{ cap }] = keys.how(what); assert.equal(KEYMAP[code(cap)], bit, `${what}: ${cap}`); }
  assert.deepEqual(keys.how('throw').map((x) => x.cap ?? x), ['J', '+', 'N']); assert.deepEqual(keys.all('L'), ['J', 'Z']); assert.deepEqual(keys.all('super'), ['SPAZIO', 'B']); assert.deepEqual(['left', 'right', 'up', 'down'].map((d) => keys.all(d).join()), ['A,←', 'D,→', 'W,↑', 'S,↓']);
  for (const [id, face, lt] of [['Xbox 360 Controller', ['A', 'B', 'X', 'Y'], 'LT'], ['DualSense (Vendor: 054c Product: 0ce6)', ['✕', '○', '□', '△'], 'L2'], ['Pro Controller (Vendor: 057e Product: 2009)', ['B', 'A', 'Y', 'X'], 'ZL'], ['', ['A', 'B', 'X', 'Y'], 'LT']]) {
    const pad = createHands('pad', id), sends = (i) => padToInput({ axes: [0, 0], buttons: Array.from({ length: 17 }, (_, j) => ({ pressed: j === i, value: 0 })) }).pulses;
    face.forEach((name, i) => { const what = Object.keys(BIT).find((k) => BIT[k] === sends(i)); assert.deepEqual(pad.how(what), [{ cap: name }], id); }); assert.deepEqual(pad.how('throw'), [{ cap: lt }]); assert.equal(sends(6), IN.LIGHT | IN.LOW_LIGHT);
  }
});
test('the motions that the card tells give the special they stand beside, on both sides', () => {
  for (const [slot, words] of Object.entries(MOTIONS)) for (const side of [1, -1]) for (const button of { punch: [IN.LIGHT, IN.HEAVY], kick: [IN.LOW_LIGHT, IN.LOW_HEAVY], either: [IN.LIGHT, IN.HEAVY, IN.LOW_LIGHT, IN.LOW_HEAVY] }[words[2]]) {
    const DIR = { down: IN.DOWN, forward: side > 0 ? IN.RIGHT : IN.LEFT, back: side > 0 ? IN.LEFT : IN.RIGHT }, held = [0, DIR[words[0]], DIR[words[0]], DIR[words[1]], DIR[words[1]]]; let i = 0, out;
    const s = withMotions({ poll: () => ({ held: held[i], pulses: ++i === held.length ? button : 0 }) }, { sees: () => side }); for (const _ of held) out = s.poll(0);
    const swipe = { n: 0, u: IN.SW_UP, f: side > 0 ? IN.SW_RIGHT : IN.SW_LEFT, b: side > 0 ? IN.SW_LEFT : IN.SW_RIGHT }[slot]; assert.equal(out.pulses, IN.SPECIAL | swipe | button, `${slot}, ${side}`);
  }
});

test('the card has every move of a fighter that is no plain blow, by its name, and says how it is done with whatever he has in his hands', () => {
  for (const id of ROSTER_ORDER) for (const w of WAYS) for (const motions of [true, false]) {
    const { moves } = getChar(id), rows = rowsOf(id, createHands(w), motions), there = rows.map((r) => r[2]).filter(Boolean);
    assert.deepEqual([...there].sort(), Object.keys(moves).filter((m) => !['normal', 'glory', 'helper'].includes(moves[m].kind)).sort(), `${id}: each of them, once; the Trasfigurazione is in REGOLE, and what no button starts has no row`);
    for (const [name, parts, move] of rows) { assert.ok(name && typeof name === 'string', `${id}: ${move} has no name`); assert.ok(parts.length && parts.every((p) => (typeof p === 'string' ? p : p?.cap)), `${id}: ${name}: ${JSON.stringify(parts)}`); }
    assert.equal(rows.some(([name]) => name === T.combo), true); assert.deepEqual(rows.filter(([, parts]) => parts.some((p) => typeof p === 'string' && p.startsWith(T.ring))).map((r) => r[0]), FATALITIES.filter((f) => f.performer === id && f.victim === '*').map((f) => T.fatalities[f.id].name), `${id}: his finisher, on one line`);
    for (const f of FATALITIES) if (f.performer === id && f.victim !== '*') assert.ok(rows.at(-1)[1].at(-1).endsWith(`contro ${T.chars[f.victim].name}: ${T.fatalities[f.id].name}`), 'and there the one that is only for one');
  }
  const words = (id, w, m) => rowsOf(id, createHands(w), true).find((r) => r[2] === m)[1].map((p) => p.cap ?? p).join(' ');
  assert.equal(words('giuseppe', 'keys', 'chiodo'), 'L + indietro o giù, indietro, colpo'); assert.equal(words('giuseppe', 'touch', 'chiodo'), 'striscia indietro'); assert.equal(words('babbo', 'touch', 'regalo'), 'striscia giù'); assert.equal(words('babbo', 'pad', 'throw'), 'LT e prendi chi para');
});
test('the combo of each card is one, on everybody, as long as it is said to be', () => {
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (const every of [8, 14]) {
    const s = place(newFight({ chars: [a, b] }), 400, 401), route = comboOf(a); run(s, 1); let combo = 0; // side by side, as near as they can be
    for (let t = 0; t < 140; t++) { const token = t % every === 0 && route[t / every]; run(s, 1, token ? press(s, s.fighters[0], token) : 0); for (const e of s.events) if (e.type === 'hit' && e.attacker === 0) combo = Math.max(combo, e.combo); }
    assert.ok(combo >= route.length, `${a} on ${b}, a press every ${every} ticks: ${combo}`);
  }
});
test('every fighter has a nickname, a story and two facts', () => { for (const id of ROSTER_ORDER) for (const k of ['nick', 'story', 'facts']) assert.ok(T.chars[id][k], `${id}.${k}`); });

test('another pad, with other names on its buttons: the page says those, and is not closed by the button that says so', async () => {
  const one = newPad('Xbox'), two = newPad('DualSense (Vendor: 054c)'), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [one, two] }), tap = (pad, i) => { push(pad, i); e.frame(2); push(pad, i, false); e.frame(2); };
  e.button('COMANDI').click(); tap(one, 0); assert.ok(caps(e).includes('X')); tap(two, 0); assert.equal(way(e), 'pad'); assert.ok(caps(e).includes('□') && !caps(e).includes('X')); tap(two, 1); assert.equal(way(e), null);
});
test('COMANDI, from the title and from the pause: for the keys, for the pad that is pushed, for the glass that is touched; back where one was', async () => {
  const pad = newPad('Xbox'); const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, pads: () => [pad] });
  assert.ok(page(e).all().some((x) => x.textContent === T.commandsHint), 'the title says where the keys are');
  const closes = { Escape: () => e.key('Escape'), Enter: () => e.key('Enter'), 'a tap': () => page(e).click(), INDIETRO: () => e.button('INDIETRO').click() };
  for (const [name, close] of Object.entries(closes)) {
    e.button('COMANDI').click(); assert.equal(way(e), 'keys'); for (const k of ['A', 'D', 'W', 'S', 'J', 'K', 'N', 'M', 'L', 'SPAZIO']) assert.ok(caps(e).includes(k), k);
    close(); assert.equal(e.sb.screen, 'title', name); assert.equal(way(e), null, name); assert.ok(e.buttons().includes('PREMI UN TASTO'), name);
  }
  e.button('COMANDI').click(); push(pad, 13); e.frame(2); assert.equal(way(e), 'pad', 'he takes the pad'); assert.ok(['X', 'Y', 'B', 'A', 'LB', 'LT'].every((k) => caps(e).includes(k)));
  push(pad, 13, false); e.frame(2); push(pad, 0); e.frame(2); assert.equal(way(e), null, 'and closes it with a button'); push(pad, 0, false); e.frame(2);
  e.button('COMANDI').click(); assert.equal(way(e), 'pad'); finger(e); assert.equal(way(e), 'touch'); assert.ok(page(e).all().some((x) => /tocca fra i due VELOCE/.test(x.textContent)));
  e.key('KeyJ'); assert.equal(way(e), 'keys', 'the first key changes the page and closes nothing'); e.key('Escape'); assert.equal(way(e), null);
  e.button('PREMI UN TASTO').click(); await e.map(); e.button('SCALA SANTA').click(); e.button('AVANTI').click(); e.button('BOTTE!').click(); e.until(() => e.sb.state.phase === 'fight');
  for (const [name, close] of Object.entries(closes)) {
    e.key('Escape'); const { tick } = e.sb.state; e.button('COMANDI').click(); e.frame(30); assert.equal(way(e), 'keys');
    close(); e.frame(30); assert.ok(e.buttons().includes('RIPRENDI'), name); assert.equal(e.sb.state.tick, tick, `${name}: the fight still waits`); e.key('Escape'); e.frame(5); assert.ok(e.sb.state.tick > tick, name);
  }
});

test('before every fight the commands are shown, with what he has in his hands; any key, button or tap goes on, and is no blow', async () => {
  const pad = newPad('Xbox'), e = await boot({ hash: 'seed=1,cpu=off', coarse: false, pads: () => [pad] }), over = () => { Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 1 } }); e.until(() => e.sb.screen === 'result'); };
  const fights = () => e.sb.screen === 'fight' && !e.sb.paused, on = (what) => { assert.equal(e.sb.screen, 'guide'); assert.equal(way(e), what); }, begins = () => e.until(() => e.sb.state.phase === 'fight');
  e.key('Enter'); e.key('Enter'); e.key('Enter'); on('keys'); e.frame(60); assert.equal(e.sb.state.tick, 0, 'the match waits'); e.key('KeyX', true); on('keys'); e.key('KeyX'); assert.ok(fights(), 'not a key that was down already');
  begins(); assert.equal(e.sb.state.fighters[0].moveId, null, 'the key that closed it is no blow'); e.frame(40); push(pad, 2); e.frame(3); push(pad, 2, false); e.frame(30); assert.ok(fights(), 'he changes to the pad in the middle of it: nothing');
  over(); e.button(T.rematch).click(); on('pad'); e.frame(3); push(pad, 1); e.frame(2); assert.ok(fights(), 'B too'); push(pad, 1, false); begins(); over(); e.button(T.rematch).click(); on('pad'); finger(e); on('touch'); page(e).click(); assert.ok(fights());
});
test('the keys on the commands: one that writes something goes on, and so do Enter and the space bar where the focus is; the arrows move it to REGOLE, which these two open; no other key does anything', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }), lit = () => e.doc.activeElement?.textContent, rules = () => /\brules\b/.test(page(e)?.className ?? '');
  e.key('Space'); assert.equal(e.sb.screen, 'select', 'PREMI UN TASTO'); e.key('Space'); e.key('NumpadEnter'); assert.equal(e.sb.screen, 'guide');
  for (const other of ['Tab', 'ShiftLeft', 'ControlLeft', 'AudioVolumeUp', 'F5']) { e.key(other); assert.equal(e.sb.screen, 'guide', other); }
  e.win.fire('keydown', { code: 'KeyR', key: 'r', metaKey: true, repeat: false }); assert.equal(e.sb.screen, 'guide', 'Cmd+R is for the browser');
  for (const button of ['Enter', 'Space']) { assert.equal(lit(), T.go); e.key('ArrowUp'); assert.equal(lit(), T.rules); e.key(button); assert.equal(rules(), true, button); e.key('Escape'); assert.equal(e.sb.screen, 'guide'); assert.equal(rules(), false); }
  e.key('ArrowUp'); e.key('KeyX'); e.until(() => e.sb.screen === 'fight'); // a letter goes on, wherever the focus is
  const g = await boot({ hash: 'seed=1,cpu=off', coarse: false }); for (let i = 0; i < 3; i++) g.key('Space'); assert.equal(g.sb.screen, 'guide'); g.key('Space', true); assert.equal(g.sb.screen, 'guide', 'held'); g.key('Space'); g.until(() => g.sb.screen === 'fight');
});
test('REGOLE, from the commands: the five rules with who has them, in the words of what he holds; back where one was', async () => {
  const pad = newPad('Xbox'), e = await boot({ hash: 'seed=1,cpu=off', coarse: false, pads: () => [pad] }), tap = (i) => { push(pad, i); e.frame(2); push(pad, i, false); e.frame(2); }, rules = () => (/\brules\b/.test(page(e)?.className ?? '') ? told(e) : null), five = ['STORDITO', 'TRASFIGURAZIONE', 'RAFFICA', 'GIÙ DAL CAMINO', 'MOLTIPLICAZIONE'];
  const says = (what, ...words) => { const row = how(e)[told(e).indexOf(what)]; for (const w of words) assert.ok(row.includes(w), `${what}: ${w}: ${row}`); };
  e.button('COMANDI').click(); e.button('REGOLE').click(); assert.deepEqual(rules(), five); says('TRASFIGURAZIONE', 'K + M', '3 secondi'); says('RAFFICA', 'GESÙ J ×7', 'L’ASINELLO N ×8'); says('GIÙ DAL CAMINO', 'BABBO NATALE L + indietro'); says('MOLTIPLICAZIONE', 'GESÙ L + indietro', 'aureola');
  finger(e); assert.deepEqual(rules(), five); says('TRASFIGURAZIONE', 'tocca fra i due FORTE'); says('GIÙ DAL CAMINO', 'striscia indietro'); push(pad, 13); e.frame(2); push(pad, 13, false); e.frame(2); says('TRASFIGURAZIONE', 'RT'); says('RAFFICA', 'X ×7', 'B ×8');
  tap(1); assert.equal(rules(), null); assert.equal(way(e), 'pad', 'B goes back to the commands'); tap(1); assert.equal(way(e), null);
  e.button('COMANDI').click(); e.key('ArrowDown'); e.button('REGOLE').click(); e.key('Escape'); assert.equal(way(e), 'keys'); e.key('Escape'); assert.equal(way(e), null);
  e.button('PREMI UN TASTO').click(); await e.map(); e.button('SCALA SANTA').click(); e.button('AVANTI').click(); assert.equal(e.sb.screen, 'guide'); e.button('REGOLE').click(); assert.deepEqual(rules(), five); e.frame(30); assert.equal(e.sb.screen, 'guide', 'the fight waits'); e.button('INDIETRO').click(); assert.equal(way(e), 'keys'); assert.equal(e.sb.screen, 'guide');
  push(pad, 13); e.frame(2); push(pad, 13, false); e.frame(2); assert.equal(way(e), 'pad'); assert.ok(!e.buttons().includes('REGOLE'), 'every button of the pad begins the fight there'); tap(0); assert.equal(e.sb.screen, 'fight');
});
test('the words on the glass stand by their buttons, in the screen, and never on a button', () => {
  for (const v of VIEWPORTS) {
    const L = computeLayout(v), P = placesOf(L), b = L.buttons;
    for (const [name, p] of Object.entries(P)) { assert.ok(p.x >= L.left && p.x + p.w <= L.right && p.y >= 0 && p.y <= v.h, `${v.w}x${v.h} ${name}`); if (!['move', 'jump', 'crouch', 'left', 'right', 'f'].includes(name)) assert.ok(p.w >= 170, `${v.w}x${v.h} ${name}: ${p.w}`); }
    assert.ok(P.throw.x + P.throw.w < b.light.cx - b.light.r && P.throw.y > b.quick.cy, 'its line goes in between'); assert.ok(P.f.w >= 140 && P.f.y < b.super.y, 'over the SUPER'); assert.ok(P.throw.x > L.stick.center.cx + L.R);
  }
});
test('the part that is drawn is where a swipe begins, the buttons too, and nowhere else; the finger is in it, and where its arrows end the special is out', () => {
  for (const v of VIEWPORTS) {
    const L = computeLayout(v), { x, y, w, h } = L.swipeZone, { cx, cy, arm } = swipeMark(L), far = Math.ceil(swipeDist(L.D)); // whole px, as a finger has them
    const drawn = (faint, what) => { const seen = [], ctx = new Proxy({}, { get: (o, k) => o[k] ?? ((...args) => { if (k === what) seen.push(args); }) }); drawSwipe(ctx, L, faint); return seen; };
    assert.deepEqual(drawn(false, 'fillRect'), [[x, y, w, h]]); assert.deepEqual(drawn(false, 'setLineDash'), [], 'no line through the words'); assert.deepEqual(drawn(true, 'strokeRect'), [[x + 2, y + 2, w - 4, h - 4]]); assert.deepEqual(drawn(true, 'fillRect'), []); assert.deepEqual(drawn(false, 'fillText'), []);
    const [[says, at, , room]] = drawn(true, 'fillText'); assert.equal(says, 'SPECIALE: striscia'); assert.ok(at > cx && at + room < L.right && room >= 150 && cy + 12 <= L.buttons.super.y, `${v.w}x${v.h}: beside the hand, over the SUPER, in ${room} px`);
    const swipe = (from, [dx, dy], long) => { const g = createGestures(() => L); g.down(1, ...from, 0); g.move(1, from[0] + dx * long, from[1] + dy * long, 100); return g.poll().pulses; };
    for (let px = 1; px < v.w; px += 12) for (let py = 1; py < v.h; py += 12) assert.equal(!!(swipe([px, py], [0, -1], far) & IN.SPECIAL), px >= x && px < x + w && py >= y && py < y + h, `${v.w}x${v.h}: ${px},${py}`);
    for (const [d, way] of Object.entries(ARROWS)) { const bits = swipe([cx, cy], way, arm); assert.ok(bits & IN.SPECIAL); assert.equal(specialDir(bits), d === 'n' ? 'd' : { u: 'u', f: 'r', b: 'l' }[d] ?? d, `${v.w}x${v.h} ${d}`); assert.equal(swipe([cx, cy], way, far - 1), 0, 'not before'); }
  }
});
test('on the glass each arrow has the name of the special that it gives, of whoever plays; on the title, where nobody is chosen, only its direction', async () => {
  for (const id of ROSTER_ORDER) {
    const e = await boot({ hash: `seed=1,cpu=off,touch,p1=${id}` }), { special } = getChar(id).commands, at = (d) => text(page(e).all().find((x) => x.className === `at ${d}`)); finger(e);
    e.button('COMANDI').click(); assert.equal(way(e), 'touch'); assert.deepEqual(['u', 'f', 'n', 'b'].map(at), ['su', 'avanti', 'giù', 'indietro']); page(e).click();
    e.button('TOCCA PER INIZIARE').click(); await e.map(); e.button('SCALA SANTA').click(); e.button('AVANTI').click(); assert.equal(e.sb.screen, 'guide');
    assert.deepEqual(['u', 'f', 'n', 'b'].map(at), [T.moves[special.u], `avanti${T.moves[special.f]}`, T.moves[special.n], `indietro${T.moves[special.b]}`], id);
  }
});
test('the fight shows how a special is done until one is done with a swipe on this device, and never again; not to who has keys, nor to who only looks', async () => {
  const start = async (hash, more) => { const e = await boot({ hash: `autostart,seed=1,${hash}`, ...more }); e.until(() => e.sb.state.phase === 'fight'); return e; };
  const shown = (e) => { e.log.length = 0; e.frame(2); return e.log.some(([k]) => k === 'setLineDash'); }, me = (e) => e.sb.state.fighters[0];
  const local = new Map(), e = await start('cpu=off,touch', { local }), { cx, cy, arm } = swipeMark(e.sb.layout); assert.equal(shown(e), true);
  const { light } = e.sb.layout.buttons; e.down(1, light.cx, light.cy); e.ticks(2); e.up(1); assert.equal(me(e).moveId, 'L1'); assert.equal(shown(e), true, 'a punch is no special'); e.until(() => me(e).action === 'idle');
  e.down(2, cx, cy); e.frame(2); e.move(2, cx + arm, cy); e.ticks(3); e.up(2); assert.equal(me(e).moveId, 'slitta'); assert.equal(shown(e), false); assert.equal(local.get('sb-swiped'), 'yes');
  e.until(() => me(e).action === 'idle'); assert.equal(shown(e), false); assert.equal(shown(await start('cpu=off,touch', { local })), false, 'nor in the next fight');
  const keys = await start('cpu=off', { coarse: false, local: new Map() }); keys.key('KeyL'); keys.ticks(3); assert.equal(keys.sb.state.fighters[0].moveId, 'regalo'); assert.equal(shown(keys), false);
  assert.equal(shown(await start('cpu=parroco,cpu1=parroco,touch', { local: new Map() })), false);
});

test('it makes room for the counter of the combo that he takes, which stands where it does', async () => {
  await import('../../src/render/look.js'); // it has the counter, and comes after the fight: here already, it does not wait for the disk
  const e = await boot({ hash: 'autostart,seed=1,cpu=inquisitore,touch', local: new Map() }), seen = { hint: 0, counter: 0, both: 0 };
  for (let i = 0; i < 800; i++) {
    e.log.length = 0; e.frame(); if (i % 100 === 0) await e.settle();
    const hint = e.log.some(([k]) => k === 'setLineDash'), counter = e.log.some(([k, t]) => k === 'fillText' && String(t).endsWith(T.hits)); seen.hint += hint; seen.counter += counter; seen.both += hint && counter;
  }
  assert.ok(seen.hint > 100 && seen.counter > 20, JSON.stringify(seen)); assert.equal(seen.both, 0);
});

test('MOSSE: the card of who is chosen, of his opponent, and one\'s own from the pause', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }), name = () => text(page(e).children[0]), first = () => page(e).children[1].dataset.page;
  e.key('Enter'); e.button(T.chars.madonna.name).click(); assert.ok(page(e).all().some((x) => x.textContent === `«${T.chars.madonna.nick}»`)); e.button('MOSSE').click();
  assert.equal(name(), `${T.chars.madonna.name} «${T.chars.madonna.nick}»`); assert.equal(first(), 'who'); for (const m of ['sputo', 'strisciata', 'coda', 'spire', 'peccato']) assert.ok(told(e).includes(T.moves[m]), m); for (const k of ['story', 'facts', 'line']) assert.ok(page(e).all().some((x) => x.textContent === T.chars.madonna[k]), k);
  e.button('MOSSE').click(); assert.equal(first(), 'moves'); e.button(T.who).click(); assert.equal(first(), 'who'); e.key('Escape'); assert.equal(e.sb.screen, 'select'); e.key('Enter'); assert.equal(e.sb.screen, 'opponent');
  e.button(T.chars.bue.name).click(); e.button('MOSSE').click(); assert.ok(told(e).includes(T.moves.fiato)); e.key('Enter'); assert.ok(e.buttons().includes('BOTTE!'), 'Enter goes back'); e.key('Enter'); e.key('Enter'); e.until(() => e.sb.state.phase === 'fight');
  e.key('Escape'); e.button('MOSSE').click(); assert.ok(told(e).includes(T.moves.sputo)); assert.equal(first(), 'moves', 'who is fighting wants these'); e.key('Escape'); assert.ok(e.buttons().includes('RIPRENDI'));
});
test('where nobody has chosen how hard it is, the arrows go through that row too, and choose there', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }), lit = () => e.doc.activeElement.textContent; e.key('Enter');
  for (let i = 0; i < 3; i++) e.key('ArrowUp'); assert.equal(lit(), T.levels.inquisitore); assert.equal(e.sb.game.config.cpu[1], null, 'to pass by is not to choose'); e.key('ArrowLeft'); assert.notEqual(e.sb.game.config.cpu[1], null); assert.equal(lit(), T.levels[e.sb.game.config.cpu[1]]);
});
test('the motions with the arrows can be switched off on the card, and stay off; on the glass there are none', async () => {
  const local = new Map(), e = await boot({ hash: 'seed=1,cpu=off', coarse: false, local }), [on, off] = [T.yes, T.no].map((w) => `${T.arrows}: ${w}`), shown = () => how(e).filter((h) => /giù, avanti, pugno/.test(h)).length;
  e.key('Enter'); e.button('MOSSE').click(); assert.equal(shown(), 1); e.button(on).click(); assert.equal(shown(), 0); assert.equal(local.get('sb-arrows'), 'no'); assert.ok(e.buttons().includes(off), 'the page stays open');
  e.button('INDIETRO').click(); e.button('MOSSE').click(); assert.equal(shown(), 0); e.button(off).click(); assert.equal(shown(), 1); assert.equal(local.get('sb-arrows'), 'yes'); finger(e); assert.equal(shown(), 0); assert.ok(!e.buttons().join().includes(T.arrows));
});

test('in the real game: down, forward and a punch is the gift, not a punch; switched off it is a punch', async () => {
  for (const [kept, move] of [[null, 'regalo'], ['no', 'L1']]) {
    const e = await boot({ hash: 'autostart,seed=1,cpu=off', coarse: false, storage: () => ({ getItem: (k) => (k === 'sb-arrows' ? kept : null), setItem() {} }) });
    e.until(() => e.sb.state.phase === 'fight');
    e.key('KeyS'); e.frame(3); e.key('KeyD'); e.frame(2); e.keyup('KeyS'); e.frame(2); e.key('KeyJ'); e.frame(2);
    assert.equal(e.sb.state.fighters[0].moveId, move);
  }
});
