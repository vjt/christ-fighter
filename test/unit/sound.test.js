import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSound } from '../../src/audio/player.js';
import { cuesOf, EVENTS, IDS } from '../../src/audio/cues.js';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { SOUNDS } from '../../src/data/sounds.js';
import { T } from '../../src/data/strings.js';
import { framesOf } from '../../tools/sounds.mjs';
import { boot } from '../helpers/dom.js';
import { newFight } from '../helpers/sim.js';

const heard = (events, chars = ['babbo', 'gesu']) => cuesOf({ ...newFight({ chars }), events }).map((c) => c.id);
const hit = (move, more = {}) => ({ type: 'hit', attacker: 0, defender: 1, move, blocked: false, ...more });

test('what is heard of a blow: how hard it is, on the body, on the guard, on armor', () => {
  assert.deepEqual(['L1', 'H', 'regalo', 'tormenta'].map((m) => heard([hit(m)])[0]), ['hit_light', 'hit_heavy', 'hit_heavy', 'hit_heavy']);
  assert.deepEqual([heard([hit('L1', { blocked: true })]), heard([hit('H', { blocked: true })]), heard([hit('H', { armored: true })])], [['guard_light'], ['guard_heavy'], ['armor_hit']]);
  for (const id of ROSTER_ORDER) for (const [button, says] of [['light', 'hit_light'], ['kickLight', 'hit_light'], ['heavy', 'hit_heavy'], ['kickHeavy', 'hit_heavy']]) for (const stance of ['stand', 'crouch', 'air']) {
    const move = ROSTER[id].commands[stance][button]; if (move) assert.deepEqual(heard([hit(move)], [id, 'gesu']), [says], `${id} ${move}`);
  }
});
test('two blows that land together are one sound; the tolls go up, and the last is another', () => {
  assert.deepEqual(heard([hit('H'), { ...hit('H'), attacker: 1, defender: 0 }, { type: 'ko', loser: 0 }, { type: 'ko', loser: 1 }], ['babbo', 'babbo']), ['hit_heavy', 'ko']);
  const tolls = [0, 1, 2, 3, 4].map((stage) => cuesOf({ events: [{ type: 'resurrection', idx: 0, stage }] })[0]);
  assert.deepEqual(tolls.map((c) => c.id), [...Array(4).fill('resurrection_day'), 'resurrection']); assert.ok(tolls.every((c, i) => i === 0 || i === 4 || c.rate > tolls[i - 1].rate));
  assert.deepEqual([true, false].map((ok) => heard([{ type: 'finishBeat', beat: 0, ok }])[0]), ['finish_good', 'finish_missed']);
});
test('every event of the simulation has its place, and every sound its files, as long as they are said to be', () => {
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const events = new Set(files('src/sim').flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/events\.push\(\{\s*type: '(\w+)'/g)].map((m) => m[1])));
  assert.deepEqual([...events].sort(), [...EVENTS].sort());
  assert.deepEqual(Object.keys(SOUNDS), IDS); let bytes = 0;
  const names = Object.values(SOUNDS).flatMap(Object.entries); assert.deepEqual(names.map(([n]) => `${n}.m4a`).sort(), fs.readdirSync('assets/sfx').sort());
  for (const [name, frames] of names) { const b = fs.readFileSync(`assets/sfx/${name}.m4a`); bytes += b.length; assert.equal(framesOf(b), frames, name); }
  assert.ok(bytes < 300e3, `${bytes} bytes`);
});

// A browser that writes down what it is asked to play. `reads(name)`: how many frames it finds in a file, or an error.
function browser({ state = 'running', reads = (frames) => frames - 1 } = {}) {
  const env = { made: 0, played: [], state, asked: [], out: [] };
  const node = () => ({ gain: { value: 1 }, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, playbackRate: { value: 1 }, connect(to) { this.to = to; } });
  env.Audio = class {
    constructor() { env.made += 1; env.ctx = this; }
    get state() { return env.state; }
    async resume() { env.resumed = (env.resumed || 0) + 1; }
    createGain() { const g = node(); env.out.push(g); return g; }
    createDynamicsCompressor() { return node(); }
    createBufferSource() { const n = node(); n.start = (when, from) => env.played.push({ name: n.buffer.name, rate: n.playbackRate.value, from }); return n; }
    async decodeAudioData({ name, frames }) { const n = reads(frames, name); if (n instanceof Error) throw n; return { name, duration: (n * 1024) / 48000 }; }
  };
  const frames = Object.fromEntries(Object.values(SOUNDS).flatMap(Object.entries));
  env.get = async (url) => { const name = url.match(/(\w+)\.m4a$/)[1]; env.asked.push(name); return env.missing?.includes(name) ? { ok: false } : { ok: true, arrayBuffer: async () => ({ name, frames: frames[name] }) }; };
  return env;
}
const settle = () => new Promise((r) => setImmediate(r));
async function player(env, wanted = () => true) {
  globalThis.AudioContext = env.Audio; const sound = createSound({ wanted, get: env.get });
  sound.load(); sound.touch(); await settle(); return sound;
}
const tick = (...events) => ({ ...newFight({ chars: ['babbo', 'gesu'] }), events });

test('the files are asked for once; the sound begins at a touch and not before, whichever comes first', async () => {
  const env = browser(); globalThis.AudioContext = env.Audio; const sound = createSound({ wanted: () => true, get: env.get });
  sound.load(); sound.load(); await settle(); assert.equal(env.made, 0); assert.equal(env.asked.length, new Set(env.asked).size);
  sound.hear(tick({ type: 'ko' })); sound.touch(); sound.touch(); await settle(); assert.equal(env.made, 1); assert.deepEqual(env.played, [], 'nothing late');
  sound.hear(tick({ type: 'ko' })); assert.deepEqual(env.played.map((p) => p.name), ['ko']);
  const other = browser(); globalThis.AudioContext = other.Audio; const late = createSound({ wanted: () => true, get: other.get });
  late.touch(); late.load(); await settle(); late.hear(tick({ type: 'ko' })); assert.equal(other.played.length, 1);
});
test('silenced by a call: what happens meanwhile is not played, and the next touch asks to go on', async () => {
  const env = browser(), sound = await player(env); env.state = 'interrupted';
  sound.hear(tick({ type: 'ko' })); assert.deepEqual(env.played, []); sound.touch(); assert.equal(env.resumed, 1); env.state = 'running'; await settle(); assert.deepEqual(env.played, []);
  sound.hear(tick({ type: 'ko' })); assert.equal(env.played.length, 1); sound.touch(); assert.equal(env.resumed, 1); assert.equal(env.made, 1);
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
  let on = false; const env = browser(), sound = await player(env, () => on); sound.follow(); assert.deepEqual([env.asked.length, env.made], [0, 0]);
  on = true; sound.follow(); await settle(); assert.equal(env.made, 1); sound.hear(tick({ type: 'ko' })); assert.equal(env.played.length, 1);
  on = false; sound.follow(); assert.equal(env.out[0].gain.value, 0); sound.hear(tick({ type: 'ko' })); assert.equal(env.played.length, 1);
  on = true; sound.follow(); assert.equal(env.out[0].gain.value, 1); assert.equal(env.made, 1);
});

const page = (env, hash, more = {}) => boot({ hash, audio: env.Audio, fetch: async (url) => (String(url).endsWith('.m4a') ? env.get(url) : { ok: true, text: async () => '' }), ...more });
const YES = `${T.sound}: ${T.yes}`, NO = `${T.sound}: ${T.no}`;
test('SUONO is in the title and in the pause, it is kept, and in the fight it is heard', async () => {
  const env = browser(), local = new Map(), e = await page(env, 'seed=1,cpu=off', { coarse: false, local }); e.frame(3); await e.settle(); assert.ok(env.asked.length > 10);
  e.button(YES).click(); assert.equal(local.get('sb-sound'), 'no'); assert.equal(e.sb.screen, 'title'); e.button(NO).click(); await e.settle(); assert.equal(env.made, 1);
  e.key('Enter'); e.button('SCALA SANTA').click(); e.until(() => e.sb.state.phase === 'fight'); assert.deepEqual(env.played.map((p) => p.name), ['round_start']);
  e.key('Escape'); assert.ok(e.buttons().includes(T.commands)); e.button(YES).click(); e.key('Escape'); const { state } = e.sb; Object.assign(state.fighters[1], { x: state.fighters[0].x + 90 }); e.key('KeyJ'); e.ticks(20);
  assert.ok(e.sb.log.some((x) => x.type === 'hit')); assert.equal(env.played.length, 1); assert.equal((await page(browser(), 'seed=1', { local })).buttons().includes(NO), true);
});
test('who wants no sound sees the film without it', async () => {
  for (const [kept, muted] of [['no', true], ['yes', false]]) {
    const e = await boot({ film: 'plays', local: new Map([['sb-sound', kept]]), fetch: async () => ({ ok: true, text: async () => '', arrayBuffer: async () => new ArrayBuffer(8) }) });
    await e.settle(); e.frame(2); await e.settle(); e.button('TOCCA PER INIZIARE').click(); assert.equal(e.videos.at(-1).muted, muted, kept);
  }
});
