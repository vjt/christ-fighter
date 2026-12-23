import test from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../../src/audio/player.js';
import { createTuner } from '../../src/audio/radio.js';
import { MUSIC } from '../../src/data/music.js';
import { RADIO, WORDS } from '../../src/data/radio.js';
import { T } from '../../src/data/strings.js';
import '../../src/app/radio.js'; // the title asks for it: here it is read already
import { browser as fake, settle } from '../helpers/audio.js';
import { boot } from '../helpers/dom.js';

// The radio: in the player, with files that do not exist, and then its page.
const SECOND = 48000 / 1024, PAGES = { file: 'pages', loop: [1, 4], gain: 0.355 }, ROUND = { file: 'round', loop: [0.5, 10], gain: 0.4 }, STRAIGHT = { file: 'straight', gain: 0.3 };
const browser = () => fake({ frames: { pages: Math.round(4.2 * SECOND), round: Math.round(10.2 * SECOND), straight: Math.round(8 * SECOND) + 1 } }), calm = async () => { for (let i = 0; i < 6; i++) await settle(); };
const of = (env, name) => env.played.filter((p) => p.name === name), times = (env, name) => env.asked.filter((n) => n === name).length;
async function radio(env, level = () => 'yes') { globalThis.AudioContext = env.Audio; const sound = createSound({ level, get: env.get, music: { menu: PAGES }, voices: {}, herald: {} }); sound.load(); sound.touch(); await calm(); sound.scene('radio'); await calm(); return { sound, tuner: createTuner(sound.radio) }; }

test('the music of the menu goes on until a piece is chosen; that one is heard from its beginning, once: one that goes round up to its second point, and then it goes away while it begins again', async () => {
  const env = browser(), { sound, tuner } = await radio(env); let over = 0; assert.deepEqual([tuner.now, of(env, 'pages').length, of(env, 'pages')[0].node.stopped], [null, 1, undefined]);
  env.now = 3; tuner.tune(ROUND, () => { over += 1; }); assert.deepEqual(tuner.now, { piece: ROUND, off: false, lost: false }, 'on its way'); assert.equal(of(env, 'pages')[0].node.stopped, 3.3); await calm(); assert.equal(of(env, 'round').length, 0, 'the other one has not ended');
  env.now = 3.5; await calm(); const [{ node, from, at }] = of(env, 'round'); assert.deepEqual([from, at, node.loop, node.loopStart, node.loopEnd, node.stopped], [0, 3.5, true, 0.5, 10, 15.5]);
  assert.deepEqual([4, 13.5, 14.5, 15.5].map((t) => +node.to.gain.at(t).toFixed(3)), [0.4, 0.4, 0.2, 0]); env.now = 5.5; assert.deepEqual(tuner.now, { piece: ROUND, off: false, lost: false, at: 2, lasts: 12 });
  env.now = 15.4; await calm(); assert.equal(over, 0); env.now = 15.5; await calm(); assert.equal(over, 1); assert.equal(node.buffer, null, 'and what it was read into is let go'); assert.equal(tuner.now.at, undefined);
});
test('one without points is heard to its end; the next begins then, and nobody has asked for it before', async () => {
  const env = browser(), { sound, tuner } = await radio(env); tuner.tune(STRAIGHT, () => tuner.tune(ROUND, () => {})); env.now = 1; await calm(); const [{ node }] = of(env, 'straight'); assert.deepEqual([node.loop, node.stopped, node.to.gain.at(8.9)], [false, undefined, 0.3]); assert.ok(Math.abs(tuner.now.lasts - 8) < 1e-9);
  env.now = 9; assert.equal(times(env, 'round'), 0); node.onended(); await calm(); assert.equal(node.buffer, null); assert.deepEqual([times(env, 'round'), of(env, 'round').length, tuner.now.piece], [1, 1, ROUND]);
});
test('silence for who stops it, and from its beginning again without the net; another one takes its place; only the one that plays is kept', async () => {
  const env = browser(), { sound, tuner } = await radio(env), never = () => assert.fail('it has not ended by itself'); tuner.tune(ROUND, never); env.now = 1; await calm(); env.now = 4; tuner.tune(null); assert.equal(tuner.now, null); assert.equal(of(env, 'round')[0].node.stopped, 4.3); env.now = 5; await calm(); assert.equal(sound.now.music, null);
  tuner.tune(ROUND, never); await calm(); assert.deepEqual([of(env, 'round').length, of(env, 'round')[1].from, times(env, 'round')], [2, 0, 1]); tuner.tune(STRAIGHT, never); env.now = 6; await calm(); assert.equal(tuner.now.piece, STRAIGHT); assert.equal(of(env, 'round')[1].node.buffer, null);
  tuner.tune(ROUND, never); env.now = 7; await calm(); assert.deepEqual([times(env, 'round'), of(env, 'round').length], [2, 3], 'it has been let go, and is asked for again'); assert.deepEqual(env.read.filter((n) => ['pages', 'round', 'straight'].includes(n)), ['pages', 'round', 'straight', 'round']);
});
test('who leaves the page has the music of the menu again, from its beginning and without the net, whatever the radio was doing', async () => {
  for (const what of ['plays', 'comes', 'is silent', 'is lost']) {
    const env = browser(); let let_go; const gate = new Promise((r) => { let_go = r; }); if (what === 'comes') env.slow = (n) => (n === 'round' ? gate : null); if (what === 'is lost') env.missing = ['round'];
    const { sound, tuner } = await radio(env); tuner.tune(ROUND, () => assert.fail(what)); env.now = 1; await calm(); if (what === 'is silent') tuner.tune(null); env.now = 2; sound.scene('menu'); env.now = 3; await calm();
    assert.deepEqual([tuner.now, sound.now.music?.piece, of(env, 'pages').length, times(env, 'pages')], [null, 'menu', 2, 1], what); let_go(); await calm(); assert.equal(of(env, 'round').length, ['plays', 'is silent'].includes(what) ? 1 : 0, what);
  }
  const env = browser(), { sound, tuner } = await radio(env); env.now = 2; sound.scene('menu'); await calm(); assert.deepEqual([of(env, 'pages').length, of(env, 'pages')[0].node.stopped], [1, undefined], 'who has chosen nothing does not hear a change');
});
test('a piece that does not come is said to be lost, and is asked for again at the next press; the last that was wanted is the one that is heard', async () => {
  const env = browser(), { sound, tuner } = await radio(env); env.missing = ['round']; tuner.tune(ROUND, () => {}); env.now = 1; await calm(); assert.deepEqual(tuner.now, { piece: ROUND, off: false, lost: true }); env.missing = []; tuner.tune(ROUND, () => {}); assert.equal(tuner.now.lost, false); await calm(); assert.equal(of(env, 'round').length, 1);
  let let_go; const gate = new Promise((r) => { let_go = r; }), slow = browser(); slow.slow = (n) => (n === 'round' ? gate : null); const { tuner: second } = await radio(slow); second.tune(ROUND, () => {}); await calm(); second.tune(STRAIGHT, () => {}); slow.now = 1; await calm(); assert.equal(second.now.at, 0, 'it does not wait for the first');
  let_go(); await calm(); assert.deepEqual([of(slow, 'round').length, second.now.piece], [0, STRAIGHT]);
});
test('a piece that the net breaks off is asked for again by itself, as long as he is on the page', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const stays of [true, false]) {
    const env = browser(), { get } = env; let away = true, tried = 0; env.get = (url, how) => { if (!url.includes('/round.')) return get(url, how); tried += 1; return away ? Promise.reject(new TypeError('no net')) : get(url, how); };
    const { sound, tuner } = await radio(env), after = async (ms) => { t.mock.timers.tick(ms); await calm(); }; tuner.tune(ROUND, () => {}); env.now = 1; await calm(); assert.deepEqual([tuner.now.lost, tried], [true, 1]);
    if (!stays) sound.scene('menu'); await after(1000); assert.deepEqual([tuner.now?.lost, tried], stays ? [true, 2] : [undefined, 1]); away = false; await after(2000); assert.deepEqual([tuner.now?.lost, tried, of(env, 'round').length], stays ? [false, 3, 1] : [undefined, 1, 0]);
  }
});
test('nothing stays of a piece that is given up for another one, and it is given up at once; one that is stopped too', async () => {
  const env = browser(), asks = [], get = env.get; // of these two come ten bytes, and then nothing
  env.get = async (url, how) => {
    const [, name] = url.match(/([\w-]+)\.m4a$/); if (!['round', 'straight'].includes(name)) return get(url, how);
    const one = { name, from: how.headers.Range ?? 'the beginning', gone: false }; let n = 0; asks.push(one);
    return { ok: true, status: 200, body: { getReader: () => ({ read: () => (n++ ? new Promise((_, no) => { how.signal.addEventListener('abort', () => { one.gone = true; no(new Error('given up')); }); }) : Promise.resolve({ done: false, value: new Uint8Array(10) })) }) } };
  };
  const { sound, tuner } = await radio(env), press = async (piece) => { tuner.tune(piece, () => {}); await calm(); sound.line(); await calm(); }; env.now = 1;
  for (const piece of [ROUND, STRAIGHT, ROUND, null]) await press(piece); assert.deepEqual(asks, ['round', 'straight', 'round'].map((name) => ({ name, from: 'the beginning', gone: true }))); assert.equal(sound.waits(null), false);
  await press(STRAIGHT); env.now = 2; sound.scene('menu'); await calm(); sound.line(); await calm(); assert.deepEqual([asks.length, asks[3].gone, sound.now.music?.piece], [4, true, 'menu']);
});
test('SUONO: without the music nothing is asked for and the radio says so; with it on again what was chosen begins; what was heard goes on', async () => {
  for (const without of ['effects', 'no']) {
    let level = without; const env = browser(), { sound, tuner } = await radio(env, () => level); tuner.tune(ROUND, () => {}); await calm(); assert.deepEqual([tuner.now, times(env, 'round')], [{ piece: ROUND, off: true, lost: false }, 0], without);
    level = 'yes'; sound.follow(); await calm(); assert.deepEqual([of(env, 'round').length, tuner.now.off, times(env, 'pages')], [1, false, 0], without); env.now = 2; level = without; sound.follow(); assert.equal(tuner.now.off, true); env.now = 3; level = 'yes'; sound.follow(); await calm(); assert.deepEqual([tuner.now.at, of(env, 'round').length], [3, 1]);
  }
});
test('one that is stopped just before its second point, or while it goes away, goes away evenly from there', async () => {
  for (const [when, loud] of [[10.3, 0.4], [11.5, 0.2]]) {
    const env = browser(), { sound, tuner } = await radio(env); tuner.tune(ROUND, () => assert.fail('it was stopped')); env.now = 0.5; await calm(); const [{ node, at }] = of(env, 'round'); assert.equal(at, 0.5, 'its point is at 10.5'); env.now = when; tuner.tune(null);
    assert.deepEqual([0, 0.1, 0.2, 0.3].map((t) => +node.to.gain.at(when + t).toFixed(3)), [loud, (loud * 2) / 3, loud / 3, 0].map((v) => +v.toFixed(3)), `${when}`);
  }
});
test('while nobody sees the page the piece stands still', async () => {
  const env = browser(), { sound, tuner } = await radio(env); tuner.tune(ROUND, () => {}); env.now = 1; await calm(); env.now = 4; sound.hold(true); env.now = 90; assert.equal(tuner.now.at, 3); sound.hold(false); env.now = 5; assert.equal(tuner.now.at, 4);
});

test('the table: the pieces of the game by the names that it gives them, then the bonus tracks in their order, each with a file of its own', () => {
  const game = [...new Set(Object.values(MUSIC))], bonus = RADIO.slice(game.length); assert.deepEqual(RADIO.slice(0, game.length).map((r) => r.piece), game); assert.deepEqual(RADIO.slice(1, game.length).map((r) => r.name), game.slice(1).map((piece) => T.places[Object.keys(MUSIC).find((place) => MUSIC[place] === piece)])); assert.equal(RADIO[0].piece, MUSIC.menu);
  assert.ok(bonus.length >= 7); assert.deepEqual(bonus.map((r) => r.name), bonus.map((_, i) => `BONUS TRACK #${i + 1}`)); for (const key of ['name', 'file']) assert.equal(new Set(RADIO.map((r) => r[key] ?? r.piece[key])).size, RADIO.length, key);
});

const rows = (e) => e.ui.all().filter((x) => x.className === 'tune'), says = (e) => rows(e).map((b) => b.children[1].textContent), lit = (e) => rows(e).flatMap((b, i) => (b.getAttribute('aria-pressed') === 'true' ? [i] : [])), full = (e, i) => parseFloat(rows(e)[i].style.backgroundSize);
async function open(o = {}) {
  const env = o.env ?? fake({ frames: Object.fromEntries(RADIO.map(({ piece }) => [piece.file, 5760])) }), wait = async () => { for (let i = 0; i < 6; i++) await e.settle(); e.frame(2); };
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, local: new Map(), audio: env.Audio, fetch: async (url) => (String(url).endsWith('.m4a') ? env.get(url) : { ok: true, text: async () => '' }), ...o }); await wait(); e.key('ShiftLeft'); await wait();
  const button = e.button(T.radio); for (let i = 0; i < (o.presses ?? 1); i++) button.click(); await wait(); return { e, env, wait };
}
test('the page: from the title and back; every piece has its row, and the light is on the first', async () => {
  const { e } = await open(); assert.equal(e.sb.screen, 'title'); assert.deepEqual(rows(e).map((b) => b.children[0].textContent), RADIO.map((r) => r.name)); assert.equal(e.doc.activeElement, rows(e)[0]); assert.deepEqual([lit(e), says(e).join('')], [[], '']);
  assert.ok(e.ui.all().some((x) => x.textContent.includes('IvoErMejo'))); assert.ok(e.ui.all().find((x) => x.textContent === WORDS.hush).hidden); e.button(T.back).click(); assert.equal(rows(e).length, 0); assert.ok(e.buttons().includes(T.radio));
});
test('two presses before it has come open one page, and that is the one that plays', async () => {
  const { e, env, wait } = await open({ presses: 2 }); assert.equal(rows(e).length, RADIO.length); rows(e)[1].click(); env.now = 1; await wait(); assert.deepEqual([lit(e), e.sb.sound.music.piece], [[1], RADIO[1].piece.file]);
});
test('the list fades away where it goes on, and nowhere else', async () => {
  const { e } = await open(), list = e.ui.all().find((x) => x.className === 'list'), at = (scrollTop) => { Object.assign(list, { scrollTop, scrollHeight: 700, clientHeight: 200 }); e.frame(); return list.style.maskImage.match(/#0+(?=[,)])/g).map((c) => c === '#0000'); };
  assert.deepEqual([at(0), at(250), at(499.6)], [[false, true], [true, true], [true, false]]);
});
test('a press plays, and another stops; the row says how far it is and is as full; the next one comes by itself, and after the last the first', async () => {
  const { e, env, wait } = await open(); let let_go; env.slow = () => new Promise((r) => { let_go = r; }); rows(e)[1].click(); e.frame(); assert.deepEqual([lit(e), says(e)[1]], [[1], WORDS.coming]); assert.equal(e.inSight, rows(e)[1]); env.now = 1; await wait(); let_go(); env.slow = null; await wait();
  const [, to] = RADIO[1].piece.loop, clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; env.now = 62; e.frame(); assert.deepEqual([lit(e), says(e)[1]], [[1], `1:01 / ${clock(Math.round(to + 2))}`]); assert.ok(Math.abs(full(e, 1) - (100 * 61) / (to + 2)) < 0.1);
  rows(e)[1].click(); e.frame(); assert.deepEqual([lit(e), says(e).join(''), full(e, 1)], [[], '', NaN]); env.now = 70; await wait(); assert.equal(e.sb.sound.music, null);
  const last = RADIO.length - 1; rows(e)[last].click(); await wait(); env.now = 75; e.frame(); assert.equal(says(e)[last], '0:05 / 2:03'); env.played.at(-1).node.onended(); await wait(); assert.deepEqual([lit(e), env.played.at(-1).name], [[0], RADIO[0].piece.file]);
  env.now += MUSIC.menu.loop[1] + 2; await wait(); assert.deepEqual([lit(e), env.played.at(-1).name], [[1], RADIO[1].piece.file]);
});
test('a piece that does not come says so on its row, and the page goes on; a press asks for it again', async () => {
  const { e, env, wait } = await open(); env.missing = [RADIO[2].piece.file]; rows(e)[2].click(); env.now = 1; await wait(); assert.deepEqual([lit(e), says(e)[2]], [[], WORDS.lost]); rows(e)[3].click(); await wait(); assert.deepEqual([lit(e), says(e)[2]], [[3], '']); assert.match(says(e)[3], /^0:00/);
  rows(e)[2].click(); env.now = 2; await wait(); assert.equal(says(e)[2], WORDS.lost); env.missing = []; rows(e)[2].click(); await wait(); assert.deepEqual([lit(e), env.played.at(-1).name], [[2], RADIO[2].piece.file]);
});
test('without the music the row and the line beside SUONO say so, and a press does not turn it on; SUONO does, and the piece begins', async () => {
  const { e, env, wait } = await open({ local: new Map([['sb-sound', 'effects']]) }), hush = () => e.ui.all().find((x) => x.textContent === WORDS.hush), sound = (i) => `${T.sound}: ${T.sounds[i]}`; assert.equal(hush().hidden, false);
  rows(e)[4].click(); await wait(); assert.deepEqual([lit(e), says(e)[4], env.asked.includes(RADIO[4].piece.file)], [[4], WORDS.off, false]); assert.ok(e.buttons().includes(sound(1)));
  e.button(sound(1)).click(); e.button(sound(2)).click(); await wait(); assert.equal(hush().hidden, true); assert.equal(env.played.at(-1).name, RADIO[4].piece.file); assert.match(says(e)[4], /^0:00/);
});
test('with the keys and with a pad: through the rows and the two buttons, Enter plays, Esc goes back, and the menu has its music again', async () => {
  const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, { e, env, wait } = await open({ pads: () => [pad] }), press = (i) => { pad.buttons[i] = { pressed: true, value: 1 }; e.frame(2); pad.buttons[i] = { pressed: false, value: 0 }; e.frame(2); };
  e.key('ArrowDown'); assert.equal(e.doc.activeElement, rows(e)[1]); e.key('Enter'); await wait(); assert.deepEqual(lit(e), [1]); press(13); assert.equal(e.doc.activeElement, rows(e)[2]); press(0); await wait(); assert.deepEqual(lit(e), [2]);
  e.key('ArrowUp'); e.key('ArrowUp'); e.key('ArrowUp'); assert.equal(e.doc.activeElement.textContent, T.back, 'round the page'); press(1); assert.equal(rows(e).length, 0); env.now += 1; await wait(); assert.equal(e.sb.sound.music.piece, 'menu');
});
