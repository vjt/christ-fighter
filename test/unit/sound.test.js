import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSound } from '../../src/audio/player.js';
import { createEar, cuesOf, EVENTS, IDS, PRESSES } from '../../src/audio/cues.js';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { MUSIC } from '../../src/data/music.js';
import { SOUNDS } from '../../src/data/sounds.js';
import { T } from '../../src/data/strings.js';
import { framesOf } from '../../tools/sounds.mjs';
import { browser as fake, settle } from '../helpers/audio.js';
import { boot } from '../helpers/dom.js';
import { newFight, place } from '../helpers/sim.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { strikeOf } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';

const heard = (events, chars = ['babbo', 'gesu']) => cuesOf({ ...newFight({ chars }), events }).map((c) => c.id);
const hit = (move, more = {}, id = 'babbo') => ({ type: 'hit', attacker: 0, defender: 1, move, force: strikeOf(ROSTER[id].moves[move]).hitstop, blocked: false, ...more });

test('what is heard of a blow: how hard it is, on the body, on the guard, on armor', () => {
  assert.deepEqual(['L1', 'H', 'regalo', 'tormenta'].map((m) => heard([hit(m)])[0]), ['hit_light', 'hit_heavy', 'hit_heavy', 'hit_heavy']);
  assert.deepEqual([heard([hit('L1', { blocked: true })]), heard([hit('H', { blocked: true })]), heard([hit('H', { armored: true })])], [['guard_light'], ['guard_heavy'], ['armor_hit']]);
  for (const id of ROSTER_ORDER) for (const [button, says] of [['light', 'hit_light'], ['kickLight', 'hit_light'], ['heavy', 'hit_heavy'], ['kickHeavy', 'hit_heavy']]) for (const stance of ['stand', 'crouch', 'air']) {
    const move = ROSTER[id].commands[stance][button]; if (move) assert.deepEqual(heard([hit(move, {}, id)], [id, 'gesu']), [ROSTER[id].moves[move].prop === 'bell' ? 'hit_bell' : says], `${id} ${move}`);
  }
  const { heavy } = ROSTER.bue.commands.stand; assert.deepEqual([{}, { blocked: true }, { armored: true }].map((how) => heard([hit(heavy, how, 'bue')], ['bue', 'gesu'])), [['hit_bell'], ['guard_heavy'], ['armor_hit']], 'the cowbell rings on a face, not on a guard');
});
// Whose the files of a sound are: '' for everybody's.
const whose = (id) => [...new Set(Object.keys(SOUNDS[id]).map((name) => (name.includes('/') ? name.split('/')[0] : '')))].join();
test('a sound that has the folder of a fighter is asked of him and of nobody else, and in its place there is one of everybody', () => {
  const his = new Set(); for (const id of ROSTER_ORDER) {
    const does = Object.keys(ROSTER[id].moves).map((move) => hit(move, {}, id)); if (ROSTER[id].carisma.id === 'resurrezione') does.push(...[0, 4].map((stage) => ({ type: 'resurrection', idx: 0, stage })));
    for (const e of does) for (const c of cuesOf({ ...newFight({ chars: [id, 'babbo'] }), events: [e] })) if (whose(c.id)) { his.add(c.id); assert.equal(whose(c.id), id, c.id); assert.equal(whose(c.or), '', c.id); }
  }
  assert.deepEqual([...his].sort(), IDS.filter(whose).sort());
});
test('two blows that land together are one sound; the tolls go up, and the last is another', () => {
  assert.deepEqual(heard([hit('H'), { ...hit('H'), attacker: 1, defender: 0 }, { type: 'ko', loser: 0 }, { type: 'ko', loser: 1 }], ['babbo', 'babbo']), ['hit_heavy']); assert.deepEqual(heard([{ type: 'fall', loser: 0 }, { type: 'fall', loser: 1 }]), ['ko']);
  const tolls = [0, 1, 2, 3, 4].map((stage) => cuesOf({ events: [{ type: 'resurrection', idx: 0, stage }] })[0]);
  assert.deepEqual(tolls.map((c) => c.id), [...Array(4).fill('resurrection_day'), 'resurrection']); assert.ok(tolls.every((c, i) => i === 0 || i === 4 || c.rate > tolls[i - 1].rate));
  assert.deepEqual([true, false].map((ok) => heard([{ type: 'finishBeat', beat: 0, ok }])[0]), ['finish_good', 'finish_missed']);
});
test('a strong blow is heard coming, as long as it takes to come; a quick one, a super and one who stands still are not', () => {
  const swing = (id, move) => cuesOf({ ...newFight({ chars: [id, 'gesu'] }), events: [{ type: 'swing', idx: 0, move }] }), { moves } = ROSTER.babbo;
  assert.deepEqual([swing('babbo', 'L1'), swing('babbo', 'tormenta')], [[], []]); const [c] = swing('babbo', 'H'); assert.deepEqual([c.id, c.loose], ['swing_heavy', true]); assert.ok(Math.abs(9.6 / c.rate - moves.H.startup) < 1e-9);
  for (const id of Object.keys(ROSTER)) for (const [move, { startup, helper }] of Object.entries(ROSTER[id].moves)) for (const { rate } of swing(id, move)) { assert.ok(rate > 1 / 3 && rate < 2.5, `${id} ${move}: ${rate}`); assert.ok(Math.abs(9.6 / rate - startup - (helper?.startup ?? 0)) < 1e-9, `${id} ${move}: of a second body until that one strikes`); }
  assert.deepEqual([true, false].map((thrown) => heard([{ type: 'land', idx: 0, thrown }])), [['body_fall'], []]);
});
test('in a chain each quick blow is half a tone above the one before, up to the eighth; the push that ends it, a guard and armor are as they are', () => {
  const at = (move, combo, more) => cuesOf({ ...newFight({ chars: ['babbo', 'gesu'] }), events: [hit(move, { combo, ...more })] })[0], tones = (c) => +(12 * Math.log2(c.rate)).toFixed(6);
  assert.deepEqual([1, 2, 3, 8, 9, 20].map((n) => tones(at('L1', n))), [0, 1, 2, 7, 7, 7]); assert.deepEqual([1, 2].map((n) => at('L1', n).loose), [true, false], 'the tones are true');
  assert.deepEqual([at('H', 4), at('L1', 0, { blocked: true }), at('L1', 0, { armored: true })].map((c) => [c.id, c.rate]), [['hit_heavy', 1], ['guard_light', 1], ['armor_hit', 1]]);
});
test('the last blow, a breath, and then who falls: when the game goes on again, not before; what plays is held back until forty ticks after', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 400, 500), ear = createEar(), seen = []; Object.assign(s.fighters[1], { hp: 1 }).carisma.used = true; let stop = 0;
  for (let i = 0; i < 200; i++) { step(s, [i === 0 ? IN.HEAVY : 0, 0]); const e = ear(s); if (s.events.some((x) => x.type === 'ko')) { stop = s.hitstop; seen.push(['ko', i]); } if (e.falls.length) seen.push(['falls', i, e.falls, s.hitstop]); if (seen.length && seen.at(-1)[0] !== 'over' && !e.breath) seen.push(['over', i]); }
  const [[, blow], [what, fell, falls, still], [, over]] = seen; assert.equal(seen.length, 3); assert.ok(stop >= 8); assert.deepEqual([what, fell - blow, falls, still], ['falls', stop, [{ type: 'fall', loser: 1 }], 0]); assert.equal(over - fell, 40);
});
test('who is dizzy: a star for each press, higher and higher; when he is himself again, nothing of it is left', () => {
  const s = newFight({ chars: ['babbo', 'gesu'] }), [, o] = s.fighters, ear = createEar(), all = []; Object.assign(o, { action: 'dizzy', actionTick: 0, stun: RULES.DIZZY_TICKS, dazed: true });
  for (let i = 0; i < 150; i++) { step(s, [0, i % 10 === 5 ? IN.LIGHT : 0]); all.push([ear(s), o.action]); }
  const stars = all.map(([e]) => e.star).filter(Boolean); assert.ok(stars.length > 5, `${stars}`); assert.deepEqual(stars, stars.map((_, i) => Math.min(i + 1, 12))); for (const [e, action] of all) assert.equal(e.dizzy, action === 'dizzy'); assert.equal(all.at(-1)[0].dizzy, false);
});
test('every event of the simulation has its place, and every sound its files, as long as they are said to be', () => {
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const events = new Set(files('src/sim').flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/events\.push\(\{\s*type: '(\w+)'/g)].map((m) => m[1])));
  assert.deepEqual([...events].sort(), [...EVENTS].sort());
  assert.deepEqual(Object.keys(SOUNDS), IDS); let bytes = 0;
  const names = Object.values(SOUNDS).flatMap(Object.entries); assert.deepEqual(names.map(([n]) => `${n}.m4a`).sort(), files('assets/sfx').map((f) => f.slice('assets/sfx/'.length)).sort());
  for (const [name, frames] of names) { const b = fs.readFileSync(`assets/sfx/${name}.m4a`); bytes += b.length; assert.equal(framesOf(b), frames, name); }
  assert.ok(bytes < 300e3, `${bytes} bytes`);
});

const FRAMES = Object.fromEntries(Object.values(SOUNDS).flatMap(Object.entries)), browser = (more) => fake({ frames: FRAMES, ...more });
async function player(env, level = () => 'yes') {
  globalThis.AudioContext = env.Audio; const sound = createSound({ level, get: env.get, music: {} });
  sound.load(); sound.touch(); await settle(); return sound;
}
const tick = (...events) => ({ ...newFight({ chars: ['babbo', 'gesu'] }), events });

test('the files are asked for once; the sound begins at a touch and not before, whichever comes first', async () => {
  const env = browser(); globalThis.AudioContext = env.Audio; const sound = createSound({ level: () => 'yes', get: env.get, music: {} });
  sound.load(); sound.load(); await settle(); assert.equal(env.made, 0); assert.equal(env.asked.length, new Set(env.asked).size);
  sound.hear(tick({ type: 'ko' })); sound.touch(); sound.touch(); await settle(); assert.equal(env.made, 1); assert.deepEqual(env.played, [], 'nothing late');
  sound.hear(tick({ type: 'ko' })); assert.deepEqual(env.played.map((p) => p.name), ['ko']);
  const other = browser(); globalThis.AudioContext = other.Audio; const late = createSound({ level: () => 'yes', get: other.get, music: {} });
  late.touch(); late.load(); await settle(); late.hear(tick({ type: 'ko' })); assert.equal(other.played.length, 1);
});
test('the effects that did not come are asked for again with the next match, and no other', async () => {
  const env = browser(), all = IDS.filter((id) => !whose(id)).flatMap((id) => Object.keys(SOUNDS[id])), two = ['babbo', 'madonna']; env.missing = ['ko', 'hit_light_2']; const sound = await player(env, () => 'effects');
  assert.deepEqual([env.asked.length, sound.now.ready.length], [all.length, all.length - 2]); sound.load(); assert.equal(env.asked.length, all.length, 'not at every frame');
  let let_go; const gate = new Promise((r) => { let_go = r; }); env.missing = []; env.slow = () => gate; sound.meet(two); sound.meet(null); sound.meet(two); assert.deepEqual(env.asked.slice(all.length).sort(), ['hit_light_2', 'ko'], 'they are on their way');
  let_go(); await settle(); await settle(); assert.deepEqual(sound.now.ready.sort(), [...all].sort()); sound.meet(two); assert.equal(env.asked.length, all.length + 2);
});
test('the sounds of one fighter are asked for with him, before his match, by who wants only effects too; until they are here there is a sound of everybody, and no silence', async () => {
  const env = browser(), sound = await player(env, () => 'effects'), asked = () => env.asked.filter((n) => n.includes('/')).sort(), HIS = ['gesu/resurrection', 'gesu/resurrection_day']; assert.deepEqual(asked(), []);
  let come; const gate = new Promise((r) => { come = r; }); env.slow = () => gate; sound.meet(['babbo', 'gesu']); assert.deepEqual(asked(), HIS);
  const rises = () => { for (const stage of [0, 4]) sound.hear(tick({ type: 'resurrection', idx: 1, stage })); return env.played.slice(-2).map((p) => p.name); };
  assert.deepEqual(rises(), ['round_start', 'superflash']); come(); await settle(); await settle(); assert.deepEqual(rises(), ['gesu/resurrection_day', 'gesu/resurrection']);
  sound.meet(['bue', 'gesu']); assert.deepEqual(asked(), ['bue/hit_bell', ...HIS], 'and once');
});
test('who goes on at once has left the page before the fight when the pictures of the title are here: the sounds of the two come with those of everybody, not at the first tick', async () => {
  const env = browser(), sound = createSound({ level: () => 'effects', get: env.get, music: {} }); sound.meet(['babbo', 'gesu']); sound.meet(null); assert.deepEqual(env.asked, []);
  sound.load(); assert.deepEqual(env.asked.filter((n) => n.includes('/')).sort(), ['gesu/resurrection', 'gesu/resurrection_day']); await settle();
});
test('silenced by a call: what happens meanwhile is not played, and the next touch asks to go on', async () => {
  const env = browser(), sound = await player(env); env.state = 'interrupted'; const n = env.resumed;
  sound.hear(tick({ type: 'ko' })); assert.deepEqual(env.played, []); sound.touch(); assert.equal(env.resumed, n + 1); env.state = 'running'; await settle(); assert.deepEqual(env.played, []);
  sound.hear(tick({ type: 'ko' })); assert.equal(env.played.length, 1); sound.touch(); assert.equal(env.resumed, n + 1); assert.equal(env.made, 1);
});
test('never the same variant twice in a row, each time a little different; the rest is as it is', async () => {
  const env = browser(), sound = await player(env); for (let i = 0; i < 60; i++) sound.hear(tick(hit('L1')));
  const names = env.played.map((p) => p.name), rates = env.played.map((p) => p.rate);
  names.forEach((n, i) => assert.ok(i === 0 || n !== names[i - 1])); assert.deepEqual([...new Set(names)].sort(), Object.keys(SOUNDS.hit_light)); assert.ok(new Set(rates).size > 50 && rates.every((r) => r >= 0.95 && r <= 1.05));
  sound.hear(tick({ type: 'superflash' })); assert.equal(env.played.at(-1).rate, 1);
  for (let i = 0; i < 3; i++) sound.hear(tick(hit('L1', { blocked: true }))); assert.deepEqual(env.played.slice(-3).map((p) => p.name), Array(3).fill('guard_light'), 'one that is alone is played again');
});
test('the silence of the encoder is skipped where the browser has left it in, and only there', async () => {
  for (const [reads, from] of [[(n) => n, 1024 / 48000], [(n) => n - 1, 0], [(n) => n - 1.6, 0]]) { const env = browser({ reads }), sound = await player(env); sound.hear(tick({ type: 'ko' })); assert.equal(env.played[0].from, from); assert.equal(sound.now.late.length > 0, from > 0); }
});
test('a file that is missing, or that the browser cannot read, is silence, and so is a browser without sound', async () => {
  const some = browser({ reads: (n, name) => (name === 'hit_light_1' ? new Error('EncodingError') : n - 1) }); some.missing = ['ko', 'hit_light_2'];
  const sound = await player(some); sound.hear(tick({ type: 'ko' }, { type: 'breaker', idx: 0 })); assert.deepEqual(some.played.map((p) => p.name), ['breaker']);
  for (let i = 0; i < 4; i++) sound.hear(tick(hit('L1'))); assert.deepEqual(some.played.slice(1).map((p) => p.name), Array(4).fill('hit_light_3'));
  const none = browser({ reads: () => new Error('EncodingError') }), mute = await player(none); mute.hear(tick({ type: 'ko' })); assert.deepEqual([none.played, mute.now.ready], [[], []]);
  for (const Audio of [undefined, class { constructor() { throw new Error('no device'); } }]) { const s = await player({ ...browser(), Audio }); s.touch(); s.hear(tick({ type: 'ko' })); s.follow(); assert.equal(s.now.state, null); }
});
test('switched off nothing is asked for; switched on by a touch it is there; off again it is silent at once', async () => {
  let on = false; const env = browser(), sound = await player(env, () => (on ? 'yes' : 'no')); sound.follow(); assert.deepEqual([env.asked.length, env.made], [0, 0]);
  on = true; sound.follow(); await settle(); assert.equal(env.made, 1); sound.hear(tick({ type: 'ko' })); assert.equal(env.played.length, 1);
  on = false; sound.follow(); assert.equal(env.out[0].gain.value, 0); sound.hear(tick({ type: 'ko' })); assert.equal(env.played.length, 1);
  on = true; sound.follow(); assert.equal(env.out[0].gain.value, 1); assert.equal(env.made, 1);
});

const page = (env, hash, more = {}) => boot({ hash, audio: env.Audio, fetch: async (url) => (String(url).endsWith('.m4a') ? env.get(url) : { ok: true, text: async () => '' }), ...more });
const [ALL, SOME, NONE] = T.sounds.map((w) => `${T.sound}: ${w}`), TUNES = Object.values(MUSIC).map((p) => p.file), effects = (env) => env.names().filter((n) => !TUNES.includes(n) && !PRESSES.includes(n));
test('SUONO is in the title and in the pause, it is kept, and in the fight it is heard', async () => {
  const env = browser(), local = new Map(), e = await page(env, 'seed=1,cpu=off', { coarse: false, local }); e.frame(3); await e.settle(); assert.ok(env.asked.length > 10);
  e.button(ALL).click(); e.button(SOME).click(); assert.equal(local.get('sb-sound'), 'no'); assert.equal(e.sb.screen, 'title'); e.button(NONE).click(); await e.settle(); assert.equal(env.made, 1);
  e.key('Enter'); await e.map(); e.button('SCALA SANTA').click(); e.button('AVANTI').click(); e.button('BOTTE!').click(); e.until(() => e.sb.state.phase === 'fight'); assert.deepEqual(effects(env), ['round_start']);
  e.key('Escape'); assert.ok(e.buttons().includes(T.commands)); e.button(ALL).click(); e.button(SOME).click(); e.key('Escape'); const { state } = e.sb; Object.assign(state.fighters[1], { x: state.fighters[0].x + 90 }); e.key('KeyJ'); e.ticks(20);
  assert.ok(e.sb.log.some((x) => x.type === 'hit')); assert.deepEqual(effects(env), ['round_start']); assert.equal((await page(browser(), 'seed=1', { local })).buttons().includes(NONE), true);
});
test('who has only a pad hears it too: its first button is as good as a key, and B says that it goes back', async () => {
  const env = browser(), pad = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }, e = await page(env, 'seed=1,cpu=off', { coarse: false, pads: () => [pad] }); e.frame(3); await e.settle(); assert.equal(env.made, 0);
  const tap = (i) => { const n = env.played.length; for (const pressed of [true, false]) { pad.buttons[i] = { pressed, value: +pressed }; e.frame(2); } return env.played.slice(n).map((p) => p.name).filter((x) => !TUNES.includes(x)); };
  tap(0); assert.equal(e.sb.screen, 'select'); assert.equal(env.made, 1); for (let i = 0; i < 3; i++) await e.settle();
  assert.deepEqual(tap(15), ['menu_move']); assert.deepEqual(tap(1), ['menu_back']); assert.equal(e.sb.screen, 'title'); assert.deepEqual(tap(0), ['menu_pick']); e.button('SFIDA').focus(); assert.deepEqual(tap(0), ['menu_pick']); assert.deepEqual(tap(1), ['menu_back']); assert.equal(e.sb.screen, 'select');
});
test('a press on a page is heard by what it did: a move, a choice, back, and a fight that begins, once; nothing in the pause', async () => {
  const env = browser(), e = await page(env, 'seed=1,cpu=off', { coarse: false }); e.frame(3); await e.settle(); e.button(ALL).click(); e.button(SOME).click(); e.button(NONE).click(); for (let i = 0; i < 3; i++) await e.settle();
  const says = (what) => { const n = env.played.length; what(); return env.played.slice(n).map((p) => p.name).filter((p) => !TUNES.includes(p)); }, press = (t) => says(() => e.button(t).click()), key = (k) => says(() => e.key(k));
  assert.deepEqual(press('COMANDI'), ['menu_pick']); assert.deepEqual(key('Escape'), ['menu_back']); press('COMANDI'); assert.deepEqual(press('INDIETRO'), ['menu_back']); assert.deepEqual(key('Escape'), [], 'there is no way back from the title');
  assert.deepEqual(key('Enter'), ['menu_pick']); assert.deepEqual(press('GESÙ'), ['menu_pick'], 'with a finger, to touch is to choose'); assert.deepEqual(key('ArrowRight'), ['menu_move'], 'on the row of the faces'); assert.deepEqual(key('ArrowRight'), ['menu_move'], 'and along it');
  const [a, b] = env.played.filter((p) => p.name === 'menu_move').slice(-2); assert.equal(a.node.stopped, env.now + 0.03); assert.equal(b.node.stopped, undefined); assert.equal(e.sb.game.config.chars[0], 'giuseppe');
  assert.deepEqual(press('SFIDA'), ['menu_pick']); assert.deepEqual(key('Escape'), ['menu_back']); press('SFIDA'); assert.deepEqual(press('BOTTE!'), ['menu_pick'], 'the commands come first'); assert.deepEqual(key('KeyX'), ['menu_fight']); const fanfare = env.played.at(-1).node; e.until(() => e.sb.state.phase === 'fight'); assert.equal(fanfare.stopped, undefined);
  assert.deepEqual([key('Escape'), key('ArrowDown'), press('COMANDI'), press('INDIETRO'), press('RIPRENDI')], [[], [], [], [], []]);
  Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 0 } }); e.until(() => e.sb.screen === 'result'); assert.deepEqual(press('RIVINCITA'), ['menu_pick']); assert.deepEqual(press('BOTTE!'), ['menu_fight']);
  const silent = browser(), t = await page(silent, 'seed=1', { coarse: false }); t.frame(3); await t.settle(); t.key('ArrowDown'); assert.deepEqual(silent.played, [], 'nobody has touched it yet');
});
test('who wants no sound sees the film without it', async () => {
  for (const [kept, muted] of [['no', true], ['yes', false]]) {
    const e = await boot({ film: 'plays', local: new Map([['sb-sound', kept]]), fetch: async () => ({ ok: true, text: async () => '', arrayBuffer: async () => new ArrayBuffer(8) }) });
    await e.settle(); e.frame(2); await e.settle(); e.button('TOCCA PER INIZIARE').click(); assert.equal(e.videos.at(-1).muted, muted, kept);
  }
});
