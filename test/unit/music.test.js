import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createOptions } from '../../src/app/options.js';
import { createSound, DUCK } from '../../src/audio/player.js';
import { createEye, lineOf, PIECES } from '../../src/audio/herald.js';
import { CALLS, SPEAKS, voicesOf, WORTH } from '../../src/audio/shouts.js';
import '../../src/audio/speech.js'; // the player asks for it: here it is read already
import { MUSIC } from '../../src/data/music.js';
import { RADIO } from '../../src/data/radio.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { SOUNDS } from '../../src/data/sounds.js';
import { T } from '../../src/data/strings.js';
import { HERALD, VOICES } from '../../src/data/voices.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { strikeOf } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { bannerText } from '../../src/render/hud.js';
import { PICTURES } from '../../src/render/late.js';
import { framesOf } from '../../tools/sounds.mjs';
import { MOST } from '../../tools/voices.mjs';
import { browser as fake, fileOf, settle } from '../helpers/audio.js';
import { boot } from '../helpers/dom.js';
import { page as windowOf } from '../helpers/net.js';

// The music and the voices, with files that do not exist; those that do have a test of their own at the end.
const PIECE = { file: 'tune', loop: [0.4, 5.2], gain: 0.355 }, SECOND = 48000 / 1024;
const voice = (id) => Object.fromEntries(['attackLight', 'attackHeavy', 'painLight', 'painHeavy', 'ko', 'super', 'strong', 'hurt', 'win'].map((k) => [k, { [`${id}_${k}_1`]: 94, [`${id}_${k}_2`]: 94 }]).concat([['moves', Object.fromEntries(Object.entries(getChar(id).moves).filter(([, m]) => m.kind === 'special').map(([m]) => [m, { [`${id}_${m}`]: 94 }]))]]));
const HEARD = Object.keys(ROSTER).filter((id) => ROSTER_ORDER.includes(id) || VOICES[id]); // who can be met, and who has a voice already
const CAST = Object.fromEntries(ROSTER_ORDER.map((id) => [id, voice(id)])), PRIEST = Object.fromEntries([...PIECES, ...HEARD.map((id) => `name_${id}`)].map((n) => [`prete_${n}`, 47])); // a second each
const FRAMES = { ...Object.fromEntries(Object.values(SOUNDS).flatMap(Object.entries)), tune: Math.round(5.4 * SECOND), ...PRIEST };
for (const c of Object.values(CAST)) for (const g of [...Object.entries(c).filter(([k]) => k !== 'moves').map(([, v]) => v), ...Object.values(c.moves)]) Object.assign(FRAMES, g);

const browser = (more) => fake({ frames: FRAMES, ...more });
function make(env, { level = () => 'yes', music = { stable: PIECE }, voices = CAST, herald = {}, roll, home, real } = {}) { globalThis.AudioContext = env.Audio; return createSound({ level, get: (...a) => env.get(...a), music, voices, herald, ...(roll && { roll }), ...(home && { home }), ...(real && { real }) }); }
// A match that begins: its first tick. `more(...events)`: a later one.
const first = (chars = ['babbo', 'gesu']) => { const s = createMatch({ chars }); step(s, [0, 0]); return s; };
const more = (s, ...events) => ({ ...s, tick: s.tick + 1, events });
async function fight(env, opts, chars) { const sound = make(env, opts), s = first(chars); sound.load(); sound.touch(); sound.scene('fight'); sound.hear(s); await settle(); await settle(); return { sound, s }; }
const tunes = (env) => env.played.filter((p) => p.name === 'tune');
const spoken = (env) => env.names().filter((n) => !(n in SOUNDS) && !Object.values(SOUNDS).some((v) => n in v) && n !== 'tune');
const swing = (move, idx = 0) => ({ type: 'swing', idx, move }), hit = (move, more = {}) => ({ type: 'hit', attacker: 0, defender: 1, move, force: strikeOf(getChar('babbo').moves[move]).hitstop, damage: 40, blocked: false, combo: 1, ...more });

test('SUONO goes round three values and is found again; who had yes or no still has it; a value that is not in the round is the first', () => {
  const store = new Map(), kept = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, three = { sound: ['yes', 'effects', 'no'] }, make = (r = three) => createOptions(kept, undefined, r);
  const o = make(); assert.deepEqual([o.value('sound'), o.at('sound'), o.value('arrows'), o.at('arrows')], ['yes', 0, 'yes', 0]);
  for (const [v, on] of [['effects', true], ['no', false], ['yes', true]]) { assert.equal(o.toggle('sound'), on); assert.equal(o.value('sound'), v); assert.equal(make().value('sound'), v); }
  store.set('sb-sound', 'effects'); assert.equal(make({}).value('sound'), 'yes'); assert.equal(createOptions(kept, undefined, {}, { sound: 'no' }).value('sound'), 'no', 'or what it starts from'); store.set('sb-sound', 'no'); assert.equal(make().value('sound'), 'no'); assert.equal(make({}).get('sound'), false);
});
test('without a piece and without voices nothing is asked for but the effects, those of everybody and of these two, and they are played as before', async () => {
  const env = browser(), { sound, s } = await fight(env, { music: {}, voices: {} }); sound.hear(more(s, swing('regalo'), hit('L1'), { type: 'ko', loser: 1 }, { type: 'superflash', idx: 0 }));
  assert.deepEqual(env.asked.sort(), Object.values(SOUNDS).flatMap(Object.keys).filter((n) => !n.includes('/') || /^(babbo|gesu)\//.test(n)).sort()); assert.equal(sound.now.music, null);
  assert.deepEqual(spoken(env), []); assert.deepEqual(env.names().map((n) => n.replace(/_[ab\d]$/, '')).sort(), ['hit_light', 'ko', 'superflash', 'swing_heavy']);
});
test('the voices of the two who fight are asked for when the fight runs, and the music after them; nothing of it before', async () => {
  let let_go; const gate = new Promise((r) => { let_go = r; }), env = browser(); env.slow = (n) => (n.startsWith('gesu') ? gate : null);
  const sound = make(env); sound.load(); sound.touch(); await settle(); assert.ok(env.asked.every((n) => Object.values(SOUNDS).some((v) => n in v)), 'in the title, the effects');
  sound.scene('fight'); sound.hear(first()); await settle(); const asked = env.asked.filter((n) => /^[a-z]+_/.test(n) && n in FRAMES && !Object.values(SOUNDS).some((v) => n in v));
  assert.deepEqual([...new Set(asked.map((n) => n.split('_')[0]))].sort(), ['babbo', 'gesu']); assert.ok(!env.asked.includes('tune')); assert.equal(tunes(env).length, 0);
  let_go(); await settle(); await settle(); assert.equal(env.asked.at(-1), 'tune'); assert.equal(tunes(env).length, 1); assert.deepEqual([...env.dirs].sort(), ['music', 'sfx', 'voices/babbo', 'voices/gesu']);
});
test('the music begins with its lead-in and goes round between its two points, never the whole file; it is as loud as its data say', async () => {
  const env = browser(); await fight(env); const [{ node, from }] = tunes(env); assert.deepEqual([from, node.loop, node.loopStart, node.loopEnd, node.to.gain.value], [0, true, 0.4, 5.2, 0.355]);
});
test('it goes on from one round to the next; in a pause time stops, and no touch starts it again but going on; it fades out with the match', async () => {
  const env = browser(), { sound, s } = await fight(env); env.now = 5; const n = env.resumed; sound.hear(more(s, { type: 'ko', loser: 0 }, { type: 'roundEnd', winner: 1 })); sound.hear(more(s, { type: 'round', n: 2 })); await settle();
  assert.equal(tunes(env).length, 1); const [{ node }] = tunes(env); assert.equal(node.stopped, undefined); assert.equal(sound.now.music.at, 5);
  sound.scene('pause'); assert.equal(env.state, 'suspended'); for (let i = 0; i < 3; i++) sound.touch(); assert.deepEqual([env.state, env.suspended, env.resumed], ['suspended', 1, n]);
  sound.scene('fight'); assert.equal(env.state, 'running'); assert.equal(tunes(env).length, 1); assert.equal(node.stopped, undefined);
  sound.hear({ ...more(s, { type: 'matchEnd' }), result: { winner: 1 } }); assert.equal(node.stopped, 7); assert.deepEqual([5, 6, 7].map((t) => +node.to.gain.at(t).toFixed(4)), [0.355, 0.1775, 0]); assert.equal(sound.now.music, null);
  env.now = 7; sound.scene('menu'); assert.equal(node.stopped, 7); sound.scene('fight'); sound.hear(first()); await settle(); await settle();
  assert.equal(tunes(env).length, 2, 'the next match has it from the beginning'); assert.equal(env.asked.filter((n) => n === 'tune').length, 1, 'and it is here already');
});
test('who goes away in a pause leaves silence behind him', async () => {
  const env = browser(), { sound, s } = await fight(env); env.now = 3; sound.hear(more(s, swing('regalo'), { type: 'fatality' })); sound.scene('pause'); sound.scene('menu');
  assert.ok(env.played.filter((p) => p.name !== 'round_start').every((p) => p.node.stopped !== undefined)); assert.equal(env.state, 'running'); assert.equal(sound.now.music, null);
});
const BOTH = { menu: { file: 'pages', loop: [1, 4], gain: 0.355 }, stable: PIECE }; FRAMES.pages = Math.round(4.2 * SECOND);
const calm = async () => { for (let i = 0; i < 4; i++) await settle(); }, pages = (env) => env.played.filter((p) => p.name === 'pages'), times = (env, name) => env.asked.filter((n) => n === name).length;
test('the piece of the pages: from the first touch on, through all of them; that of the fight is read when it has ended, stays for the next match, and goes when the pages come back', async () => {
  const env = browser(), sound = make(env, { music: BOTH }); sound.load(); await calm(); assert.deepEqual([times(env, 'pages'), env.made], [1, 0], 'on its way before the touch'); sound.touch(); await calm();
  const [{ node }] = pages(env); assert.deepEqual([node.loop, node.loopStart, node.loopEnd], [true, 1, 4]); env.now = 5; sound.scene('menu'); sound.touch(); await calm(); assert.equal(pages(env).length, 1); assert.equal(sound.now.music.at, 5);
  sound.scene('quiet'); assert.equal(node.stopped, 5.3); assert.equal(sound.now.music, null); sound.scene('fight'); sound.hear(first()); await calm(); assert.equal(tunes(env).length, 0, 'the other one has not ended'); assert.ok(node.buffer);
  env.now = 5.4; await calm(); assert.equal(tunes(env).length, 1); assert.equal(node.buffer, null); assert.equal(sound.now.music.piece, 'stable');
  sound.hear({ ...more(first(), { type: 'matchEnd' }), result: { winner: 1 } }); env.now = 8; sound.scene('quiet'); await calm(); assert.equal(sound.now.music, null, 'silence with the result'); assert.equal(pages(env).length, 1);
  sound.scene('fight'); sound.hear(first()); await calm(); assert.deepEqual([tunes(env).length, times(env, 'tune')], [2, 1], 'another match: it is here'); sound.hear({ ...more(first(), { type: 'matchEnd' }), result: { winner: 1 } }); env.now = 12;
  sound.scene('quiet'); sound.scene('menu'); await calm(); assert.equal(sound.now.music.piece, 'menu'); assert.deepEqual([pages(env).length, pages(env)[1].from], [2, 0]);
  assert.deepEqual([times(env, 'pages'), times(env, 'tune')], [1, 1], 'the files have stayed: nothing of it is asked of the net twice'); assert.deepEqual(env.read.filter((n) => n === 'pages' || n === 'tune'), ['pages', 'tune', 'pages'], 'and never two are read at a time');
});
test('the piece of the pages is not asked for by who wants the effects only, and does not start in a fight if it comes late', async () => {
  let level = 'effects', let_go; const env = browser(), sound = make(env, { music: BOTH, level: () => level }); sound.load(); sound.touch(); await calm(); assert.equal(times(env, 'pages'), 0); level = 'yes'; sound.follow(); await calm(); assert.equal(pages(env).length, 1);
  const gate = new Promise((r) => { let_go = r; }), late = browser(); late.slow = (n) => (n === 'pages' ? gate : null); const other = make(late, { music: BOTH }); other.load(); other.touch(); other.scene('fight'); other.hear(first()); await calm(); assert.equal(tunes(late).length, 1, 'it does not wait for a file that nobody wants any more');
  let_go(); await calm(); assert.deepEqual([pages(late).length, tunes(late).length], [0, 1]); assert.ok(!late.read.includes('pages'), 'and what nobody is going to hear is not read');
  // from the pages to a fight and back before the piece of the pages has come: it is read once, and heard
  let free; const door = new Promise((r) => { free = r; }), back = browser(); back.slow = (n) => (n === 'pages' ? door : null); const third = make(back, { music: BOTH }); third.load(); third.touch(); third.scene('fight'); third.hear(first()); await calm();
  third.scene('pause'); third.scene('menu'); await calm(); free(); await calm(); assert.deepEqual([pages(back).length, tunes(back).length, times(back, 'pages'), back.read.filter((n) => n === 'pages' || n === 'tune')], [1, 1, 1, ['tune', 'pages']]);
});
test('the file of the place is asked for while the page before the fight is read: after the voices, and it is read only when they fight; a place has the piece that the table gives it; the music is asked for as what comes last on the line, the voices are not', async () => {
  const OTHER = { file: 'cave', loop: [1, 3], gain: 0.3 }; FRAMES.cave = Math.round(3.2 * SECOND);
  const env = browser(), how = {}, get = env.get; env.get = (url, way) => { how[url.match(/([\w-]+)\.m4a$/)[1]] = way; return get(url, way); };
  const sound = make(env, { music: { ...BOTH, grotto: OTHER, pole: PIECE }, home: ([, he]) => ({ gesu: 'grotto', bue: 'pole' })[he] ?? 'stable' }), caves = () => env.played.filter((p) => p.name === 'cave');
  sound.load(); sound.touch(); await calm(); const [{ node }] = pages(env), two = ['babbo', 'gesu'];
  sound.meet(two); await calm(); assert.equal(env.asked.at(-1), 'cave', 'after their voices'); assert.deepEqual([how.cave.priority, how.pages.priority], ['low', 'low']); const theirs = Object.keys(how).filter((n) => /^(babbo|gesu)_/.test(n)); assert.ok(theirs.length > 0 && theirs.every((n) => !how[n].priority), `${theirs}`);
  assert.ok(!env.read.includes('cave'), 'not read yet'); assert.equal(node.stopped, undefined, 'the piece of the pages goes on');
  sound.meet(null); env.now = 2; sound.scene('fight'); sound.hear(first(two)); await calm(); env.now = 2.4; await calm();
  assert.deepEqual([caves().length, times(env, 'cave'), sound.now.music.piece, caves()[0].node.loopEnd, caves()[0].node.to.gain.value], [1, 1, 'grotto', 3, 0.3]); assert.equal(node.buffer, null);
  // from one place to another that has the same piece: it is here; and to one that has another
  const next = async (chars) => { sound.hear({ ...more(first(), { type: 'matchEnd' }), result: { winner: 0 } }); env.now += 3; sound.scene('quiet'); sound.scene('fight'); sound.hear(first(chars)); await calm(); env.now += 1; await calm(); };
  await next(['gesu', 'babbo']); assert.deepEqual([tunes(env).length, sound.now.music.piece], [1, 'stable']); await next(['babbo', 'bue']); assert.deepEqual([tunes(env).length, sound.now.music.piece, times(env, 'tune')], [2, 'pole', 1]);
  assert.deepEqual(env.read.filter((n) => ['pages', 'cave', 'tune'].includes(n)), ['pages', 'cave', 'tune'], 'the piece of two places is read once for both');
  // who has gone on before the voices were here: the file is asked for when they fight, as before
  let let_go; const gate = new Promise((r) => { let_go = r; }), slow = browser(); slow.slow = (n) => (n.startsWith('gesu') ? gate : null); const other = make(slow, { music: { stable: PIECE } }); other.load(); other.touch();
  other.meet(two); await calm(); other.meet(null); let_go(); await calm(); assert.equal(times(slow, 'tune'), 0, 'that page is closed'); other.scene('fight'); other.hear(first(two)); await calm(); assert.deepEqual([times(slow, 'tune'), tunes(slow).length], [1, 1]);
});
test('a touch while nobody sees the page, on the poster of a phone held upright, is what lets it start by itself when he does', async () => {
  const env = browser({ state: 'suspended' }), sound = make(env, { music: BOTH }); sound.hold(true); sound.load(); sound.touch(); assert.deepEqual([env.resumed, env.state], [1, 'suspended'], 'asked from the touch, and then it waits');
  await calm(); sound.hold(false); assert.equal(env.state, 'running'); assert.equal(pages(env).length, 1);
});
test('while nobody sees the page time stands still, and no touch starts it; then the music goes on from there', async () => {
  const env = browser(), sound = make(env, { music: BOTH }); sound.load(); sound.touch(); await calm(); sound.hold(true); assert.equal(env.state, 'suspended'); sound.touch(); assert.equal(env.state, 'suspended');
  sound.hold(false); assert.equal(env.state, 'running'); assert.equal(pages(env).length, 1); assert.equal(pages(env)[0].node.stopped, undefined);
});
test('silenced in the pause, and the match ends in silence: with the sound on again nothing of its music is left', async () => {
  let level = 'yes'; const env = browser(), { sound, s } = await fight(env, { level: () => level }), [{ node }] = tunes(env); env.now = 9;
  sound.scene('pause'); level = 'no'; sound.follow(); sound.scene('fight'); assert.equal(env.state, 'suspended', 'nothing to hear, nothing to run');
  sound.hear({ ...more(s, { type: 'matchEnd' }), result: { winner: 0 } }); sound.scene('menu'); assert.equal(node.stopped, 9, 'now, and not in two seconds of a clock that stands still'); assert.equal(node.to.gain.at(9), 0);
  level = 'yes'; sound.follow(); assert.equal(env.state, 'running'); assert.equal(sound.now.music, null);
});
test('silenced in the pause while somebody speaks, or left with the effects alone: when the sound is on again nothing of it is heard, who spoke can speak, and the rest is not kept low', async () => {
  for (const now of ['no', 'effects']) {
    let level = 'yes'; const env = browser(), { sound, s } = await fight(env, { level: () => level, herald: PRIEST }), [, , effects] = env.out, mine = (p) => /^(prete|babbo|gesu)_/.test(p.name);
    env.now = 10; sound.hear({ ...more(s, { type: 'matchEnd' }), phase: 'matchEnd', result: { winner: 0 } }); env.now = 10.2; const talk = env.played.filter(mine); assert.deepEqual(talk.slice(-3).map((p) => p.name), ['prete_has_won', 'prete_name_babbo', 'prete_perfect']); assert.ok(effects.gain.at(11) < 0.4);
    sound.scene('pause'); level = now; sound.follow(); for (const p of now === 'no' ? env.played : talk) assert.ok(p.node.stopped <= 10.2 || p.name === 'tune', `${now}: ${p.name}`); if (now === 'effects') assert.ok(env.played.some((p) => p.node.stopped === undefined), 'the effects go on'); assert.ok(effects.gain.at(11.7) > 0.99, now);
    level = 'yes'; sound.follow(); sound.scene('fight'); env.now = 10.3; const n = env.played.length; sound.hear({ ...more(s, swing('regalo')), phase: 'fight' }); assert.deepEqual(env.played.slice(n).filter(mine).map((p) => p.name), ['babbo_regalo'], now);
  }
});
test('a file that never answers: the music of that match waits for it, that of the next does not, be it of the same two; and who fights is told without the words that are not in that line', async () => {
  for (const [stuck, next] of [['babbo_win_1', ['babbo', 'gesu']], ['babbo_win_1', ['bue', 'madonna']], ['prete_go', ['babbo', 'gesu']], ['prete_go', ['bue', 'madonna']]]) {
    let once = true; const env = browser(), sound = make(env, { herald: PRIEST }), told = () => sound.now.said.filter((l) => l.startsWith('prete brothers')).length; env.slow = (n) => { if (n !== stuck || !once) return null; once = false; return new Promise(() => {}); };
    sound.load(); sound.touch(); const play = async (chars) => { sound.meet(chars); await settle(); await settle(); sound.meet(null); sound.scene('fight'); sound.hear(first(chars)); await settle(); await settle(); sound.scene('menu'); };
    await play(['babbo', 'gesu']); assert.deepEqual([tunes(env).length, told()], [0, 1], stuck); await play(next); assert.deepEqual([tunes(env).length, told()], [1, 2], `${stuck}, then ${next}`);
  }
});
test('the voices that did not come because there was no net are asked for again, all of them; those that are here are not', async () => {
  const env = browser(), sound = make(env, { herald: PRIEST }), all = Object.keys(FRAMES).filter((n) => /^(prete_(?!name)|prete_name_(babbo|gesu)$|babbo_|gesu_)/.test(n)), two = ['babbo', 'gesu'], here = () => sound.now.voices.map((v) => v.split(' ')[1]).sort(); env.missing = all;
  sound.load(); sound.touch(); sound.meet(two); await settle(); await settle(); assert.deepEqual(here(), []); env.missing = []; sound.meet(null); sound.scene('fight'); sound.hear(first(two)); await settle(); await settle(); assert.deepEqual(here(), [...all].sort());
  const n = env.asked.length; sound.scene('menu'); sound.meet(two); await settle(); sound.scene('fight'); sound.hear(first(two)); await settle(); await settle(); assert.deepEqual(env.asked.slice(n), []);
});
test('what comes late: in the middle of the fight it starts, after the match it does not; a piece that did not come is asked for again at the next match', async () => {
  for (const over of [false, true]) {
    let let_go; const gate = new Promise((r) => { let_go = r; }), env = browser(); env.slow = (n) => (n === 'tune' ? gate : null); const { sound, s } = await fight(env);
    env.now = 9; sound.hear({ ...more(s, ...(over ? [{ type: 'matchEnd' }] : [])), result: { winner: 0 } }); let_go(); await settle(); await settle(); assert.equal(tunes(env).length, over ? 0 : 1);
  }
  const env = browser(); env.missing = ['tune']; const { sound } = await fight(env); assert.equal(tunes(env).length, 0); env.missing = []; sound.scene('menu'); sound.scene('fight'); sound.hear(first()); await settle(); await settle(); assert.equal(tunes(env).length, 1);
});
test('SOLO EFFETTI: no music and no voices, and nothing of them is asked for; turned on in the pause they come; turned off they are silent at once', async () => {
  let level = 'effects'; const env = browser(), { sound, s } = await fight(env, { level: () => level }); sound.hear(more(s, swing('regalo'), hit('H')));
  assert.deepEqual(spoken(env), []); assert.ok(!env.asked.includes('tune')); assert.ok(env.names().includes('hit_heavy_a')); const [out, extra] = env.out;
  sound.scene('pause'); level = 'yes'; sound.follow(); await settle(); await settle(); assert.equal(env.state, 'suspended', 'still a pause'); sound.scene('fight'); assert.equal(tunes(env).length, 1); assert.deepEqual([out.gain.value, extra.gain.value], [1, 1]);
  level = 'effects'; sound.follow(); assert.deepEqual([out.gain.value, extra.gain.value], [1, 0]); level = 'no'; sound.follow(); assert.equal(out.gain.value, 0);
});
test('chosen in a pause by who had no sound: it is made in that touch, and is heard when he goes on', async () => {
  let level = 'no'; const env = browser(), { sound } = await fight(env, { level: () => level }); assert.equal(env.made, 0); assert.deepEqual(env.asked, []);
  sound.scene('pause'); level = 'yes'; sound.follow(); await settle(); await settle(); assert.deepEqual([env.made, env.state], [1, 'suspended']); sound.scene('fight'); assert.equal(env.state, 'running');
});

test('who says what: each special has its shout, a super and a victory their phrase, and a cry is not at every quick blow', () => {
  const s = first(), says = (...events) => voicesOf({ ...s, events }).map((v) => [v.idx, v.what, v.move, +v.odds.toFixed(2)]);
  assert.deepEqual(says(swing('L1')), [[0, 'attackLight', null, 0.33]]); assert.deepEqual(says(swing('H')), [[0, 'attackHeavy', null, 1]]); assert.deepEqual(says(swing('regalo')), [[0, 'moves', 'regalo', 1]]);
  assert.deepEqual(says(swing('tormenta'), { type: 'superflash', idx: 0 }), [[0, 'super', null, 1]]); assert.deepEqual(says(hit('L1')), [[1, 'painLight', null, 0.33]]); assert.deepEqual(says(hit('H')), [[1, 'painHeavy', null, 1]]); assert.deepEqual(says(hit('regalo')), [[1, 'painHeavy', null, 1]]);
  for (const more of [{ blocked: true }, { armored: true }]) assert.deepEqual(says(hit('H', more)), []);
  assert.deepEqual(says(hit('L3', { combo: 3 })), [[0, 'strong', null, 1], [1, 'painHeavy', null, 1]]); assert.deepEqual(says(hit('H', { combo: 3 }), { type: 'ko', loser: 1 }), [], 'the last blow: a breath'); assert.deepEqual(says({ type: 'fall', loser: 0 }, { type: 'fall', loser: 1 }).map((v) => v[1]), ['ko', 'ko']);
  const { hp } = getChar('gesu').stats, at = (left) => { s.fighters[1].hp = left; return says(hit('H'))[0][1]; }; assert.deepEqual([at(0.3 * hp + 1), at(0.3 * hp - 1), at(0.3 * hp - 50)], ['painHeavy', 'hurt', 'painHeavy'], 'once, when the bar turns red');
  for (const winner of [0, 1, null]) assert.deepEqual(voicesOf({ ...s, events: [{ type: 'matchEnd' }], result: { winner } }).map((v) => [v.idx, v.what]), winner === null ? [] : [[winner, 'win']]);
});
test('one voice at a time for each: a phrase interrupts a cry, a cry never interrupts a phrase; the two may speak together', async () => {
  const env = browser(), { sound, s } = await fight(env), says = (t, ...events) => { env.now = t; const n = spoken(env).length; sound.hear({ ...more(s, ...events), result: { winner: 0 } }); return spoken(env).slice(n).map((x) => x.replace(/_\d$/, '')); };
  assert.deepEqual(says(1, swing('H')), ['babbo_attackHeavy']); const cry = env.played.at(-1).node; assert.deepEqual(says(1.2, swing('H')), [], 'he is still crying'); assert.deepEqual(says(1.3, swing('regalo')), ['babbo_regalo']); assert.ok(Math.abs(cry.stopped - 1.33) < 1e-9);
  assert.deepEqual([1.4, 1.5].map((t) => cry.to.gain.at(t)), [0, 0]); assert.deepEqual(says(1.5, swing('H'), hit('H', { attacker: 1, defender: 0 })), []); assert.deepEqual(says(1.6, swing('H', 1)), ['gesu_attackHeavy']);
  assert.deepEqual(says(1.7, { type: 'superflash', idx: 0 }), ['babbo_super']); assert.deepEqual(says(1.8, swing('slitta'), hit('L3', { combo: 3 })), ['gesu_painHeavy'], 'his are not said, and pain is worth more than an attack'); assert.deepEqual(says(1.9, { type: 'ko', loser: 0 }), ['babbo_ko']); assert.deepEqual(says(2, { type: 'matchEnd' }), []);
  assert.deepEqual(says(5, swing('H')), ['babbo_attackHeavy'], 'he is done'); assert.ok(Object.keys(WORTH).every((k) => k === 'moves' || k in CAST.babbo) && [...SPEAKS].every((k) => k in WORTH));
});
test('about one quick blow in three has a cry, from the dice of the player: the match is only read', async () => {
  const env = browser(), { sound, s } = await fight(env), was = JSON.stringify(s); let n = 0;
  for (let i = 0; i < 600; i++) { env.now += 3; const before = spoken(env).length; sound.hear(more(s, swing('L1'))); n += spoken(env).length - before; }
  assert.ok(n > 160 && n < 240, `${n} of 600`); assert.equal(JSON.stringify(s), was);
});
test('while a phrase or a shout lasts the effects are 10 dB lower and the music 6; they come back softly, after the last of the two; a cry changes nothing', async () => {
  const env = browser(), { sound, s } = await fight(env), [, , effects, tune] = env.out, db = (g, t) => 20 * Math.log10(g.gain.at(t)), near = (x, y, d = 0.3) => assert.ok(Math.abs(x - y) < d, `${x}, not ${y}`);
  near(20 * Math.log10(DUCK.effects), -10, 0.01); near(20 * Math.log10(DUCK.music), -6, 0.01); const LASTS = 93 / SECOND;
  env.now = 10; sound.hear(more(s, swing('H'))); near(db(effects, 11), 0, 0.01);
  env.now = 20; sound.hear(more(s, swing('regalo'))); near(db(effects, 20.15), -10); near(db(tune, 20.15), -6); near(db(effects, 20 + LASTS - 0.01), -10);
  env.now = 21; sound.hear(more(s, swing('pesce', 1))); near(db(effects, 20 + LASTS + 0.5), -10); const end = 21 + LASTS, back = [0, 0.1, 0.3, 0.6, 2].map((t) => db(effects, end + t));
  back.forEach((x, i) => assert.ok(i === 0 || x > back[i - 1])); near(back[0], -10); near(back[4], 0); assert.ok(back[1] < -5, 'softly');
  env.now = 30; sound.hear(more(s, swing('regalo'))); env.now = 30.5; sound.hear(more(s, { type: 'ko', loser: 0 })); near(db(effects, 31.8), 0, 0.2);
});
test('against his double there is one set of voices; those of who does not fight any more are let go, those of who does are not asked for again', async () => {
  const env = browser(), { sound } = await fight(env, {}, ['babbo', 'babbo']), of = (id) => env.asked.filter((n) => n.startsWith(`${id}_`)); assert.equal(of('babbo').length, new Set(of('babbo')).size); const n = of('babbo').length; assert.ok(n > 10);
  sound.scene('menu'); sound.scene('fight'); sound.hear(first(['bue', 'babbo'])); await settle(); await settle(); assert.equal(of('babbo').length, n); assert.deepEqual([...new Set(sound.now.voices.map((v) => v.split(' ')[0]))].sort(), ['babbo', 'bue']);
  sound.scene('menu'); sound.scene('fight'); sound.hear(first(['bue', 'gesu'])); await settle(); await settle(); assert.ok(sound.now.voices.every((v) => !v.startsWith('babbo')));
});
// The announcer. `at`: a state as it would be then.
const at = (more, chars = ['babbo', 'gesu']) => ({ ...first(chars), events: [], phase: 'fight', phaseTicks: 9, ...more }), line = (s) => lineOf(s)?.say.join(' ') ?? null;
test('what the announcer says, and when: the rounds with the banner, the clock at ten, the last blow, the end for one player and for two', () => {
  const s = createMatch({ chars: ['babbo', 'gesu'] }), all = []; for (let t = 0; t < 200; t++) { const was = bannerText(s); step(s, [0, 0]); const l = line(s); if (l) all.push([l, was, bannerText(s)]); }
  assert.deepEqual(all, [['round_1', `${T.round} 1`, `${T.round} 1`], ['fight', `${T.round} 1`, T.fightGo]]); const round = (n, wins) => line(at({ phase: 'intro', phaseTicks: 1, round: n, wins, events: [{ type: 'round', n }] })); assert.deepEqual([round(2, [0, 1]), round(3, [1, 1]), round(3, [1, 0]), round(5, [0, 0])], ['round_2', 'round_final', 'round_3', 'round_5'], 'after a round that nobody won there is one more');
  for (let n = 1; n <= RULES.MAX_ROUNDS; n++) assert.ok(PIECES.includes(round(n, [0, 0])), `round ${n}`);
  assert.deepEqual([601, 600, 599].map((timer) => line(at({ timer }))), [null, 'warn_time', null]); const over = (winner, ...ko) => line(at({ phase: 'ko', phaseTicks: 0, roundWinner: winner, events: ko.length ? ko.map((loser) => ({ type: 'fall', loser })) : [{ type: 'roundEnd', winner }] }));
  assert.equal(line(at({ phase: 'ko', phaseTicks: 0, roundWinner: 0, events: [{ type: 'ko', loser: 1 }, { type: 'roundEnd', winner: 0 }] })), null, 'not with the blow');
  assert.deepEqual([over(0, 1), over(null, 0, 1), over(null), over(1)], ['ko', 'draw', 'draw', null]); assert.deepEqual([0, 1].map((phaseTicks) => line(at({ phase: 'finish', phaseTicks }))), ['finish', null]);
  const end = (winner, cpu, hp = 1) => { const m = at({ phase: 'matchEnd', phaseTicks: 0, result: { winner }, events: [{ type: 'matchEnd' }] }); m.config = { ...m.config, cpu }; m.fighters.forEach((f) => { f.hp = hp; }); return line(m); }, full = getChar('gesu').stats.hp;
  assert.deepEqual([end(0, [null, 'parroco']), end(1, [null, 'parroco']), end(1, ['parroco', null]), end(1, [null, 'parroco'], full)], ['you_win', 'you_lose', 'you_win', 'you_lose perfect']); assert.deepEqual([end(1, [null, null]), end(0, ['parroco', 'parroco']), end(null, [null, 'parroco'])], ['has_won name_gesu go', 'has_won name_babbo go', 'go']); assert.equal(end(1, [null, null], full), 'has_won name_gesu perfect', 'in place of the other');
});
// Two people, or one and a computer that is moved by hand: what the announcer has to say to them, with the clock of when. `at`: what they do at a tick.
function watch(cpu, inputs, { ticks = 1500, busy = () => false, at: does = () => {} } = {}) {
  const s = createMatch({ chars: ['babbo', 'gesu'], cpu }), eye = createEye(), all = []; for (let t = 0; t < ticks; t++) { step(s, inputs(s, t)); does(s, t); const l = eye(s, busy(s, t)); if (l) all.push([...l.say, FIGHT - s.timer]); } return all;
}
const FIGHT = createMatch({ chars: ['babbo', 'gesu'] }).timer, still = () => [0, 0], away = (s) => [s.phase === 'fight' ? IN.LEFT : 0, 0];
test('to who does not fight the announcer says so, once a round: ten seconds without a blow, or a person who walks back for three from who cannot reach him', () => {
  assert.deepEqual(watch([null, null], still, { ticks: 2500 }), [['warn_idle', 600]]); assert.deepEqual(watch([null, null], still, { ticks: 2500, busy: (s) => FIGHT - s.timer < 700 }), [['warn_idle', 700]], 'not over somebody');
  const struck = (blocked) => (s) => { if (FIGHT - s.timer === 400) s.events.push({ type: 'hit', attacker: 0, defender: 1, move: 'L1', force: 5, damage: 1, blocked, combo: 1 }); }; for (const blocked of [false, true]) assert.deepEqual(watch([null, null], still, { at: struck(blocked) }), [['warn_idle', 1000]]);
  assert.deepEqual(watch([null, 'parroco'], away), [['warn_run', 180], ['warn_idle', 600]]); assert.deepEqual(watch(['parroco', null], away), [['warn_idle', 600]], 'a computer gives room');
  assert.deepEqual(watch([null, null], (s) => (FIGHT - s.timer === 100 ? [0, 0] : away(s))).at(0), ['warn_run', 281], 'on end'); assert.deepEqual(watch([null, null], away, { ticks: 500, at: (s) => { s.fighters[1].x = s.fighters[0].x + 60; } }), [], 'the other can reach him');
  assert.deepEqual(watch([null, null], still, { ticks: 1200, at: (s, t) => { if (t === 100) s.timer = 1150; } }), [], 'nor when the time is nearly over');
  const s = createMatch({ chars: ['babbo', 'gesu'], cpu: [null, null] }), eye = createEye(), said = (n) => { const all = []; for (let t = 0; t < n; t++) { step(s, [0, 0]); const l = eye(s, false); if (l) all.push(...l.say); s.events = []; } return all; }; assert.deepEqual(said(1200), ['warn_idle']); eye({ ...s, events: [{ type: 'round', n: 2 }], phase: 'intro' }, false); assert.deepEqual(said(800), ['warn_idle'], 'the next round it is said again');
  for (let t = 0; t < 700; t++) step(s, [0, 0]); assert.deepEqual(said(500), [], 'he has not looked for a while: he begins again');
});
const lines = (env) => env.played.filter((p) => p.name.startsWith('prete_')).map((p) => [p.name.slice(6), +p.at.toFixed(3)]), LINE = 46 / SECOND; // of a file of 47 frames, without the silence of the encoder
test('on the page before the fight the voices of the two are asked for, and he says who they are, piece after piece; who goes on at once does not hear it later', async () => {
  const env = browser(), sound = make(env, { herald: PRIEST }); sound.load(); sound.touch(); await settle(); assert.ok(!env.asked.some((n) => n.startsWith('prete')), 'nothing of it before'); env.now = 5; sound.meet(['bue', 'gesu']); await settle(); await settle();
  assert.deepEqual([...env.dirs].filter((d) => d.startsWith('voices')).sort(), ['voices/bue', 'voices/gesu', 'voices/prete']); const step1 = LINE + 0.12;
  assert.deepEqual(lines(env).map(([n]) => n), ['brothers', 'name_bue', 'versus', 'name_gesu']); lines(env).forEach(([, t], i) => assert.ok(Math.abs(t - 5 - i * step1) < 2e-3, `${i}: ${t}`)); const n = env.asked.length, four = env.played.slice(-4);
  sound.meet(null); env.now = 6; sound.scene('fight'); sound.hear(first(['bue', 'gesu'])); await settle(); await settle(); assert.deepEqual(env.asked.slice(n).filter((x) => x !== 'tune'), [], 'they are here already');
  assert.equal(times(env, 'tune'), 1); assert.ok(env.asked.indexOf('tune') > Math.max(...['bue', 'gesu'].map((id) => env.asked.findLastIndex((x) => x.startsWith(`${id}_`)))), 'the file of the music of where they fight, once, after their voices'); assert.deepEqual(lines(env).at(-1), ['round_1', 6]); for (const { node } of four) assert.ok(node.stopped <= 6.031, 'his new line cuts the one before, and what of it was still to come');
  for (const late of [(x) => x.meet(null), (x) => { x.scene('fight'); x.hear({ ...first(), events: [] }); }]) {
    let let_go; const gate = new Promise((r) => { let_go = r; }), slow = browser(); slow.slow = (x) => (x.startsWith('prete') ? gate : null); const other = make(slow, { herald: PRIEST }); other.touch(); other.meet(['bue', 'gesu']); await settle(); late(other); let_go(); await settle(); await settle(); assert.deepEqual(lines(slow), []);
  }
  let let_go; const gate = new Promise((r) => { let_go = r; }), slow = browser(), again = make(slow, { herald: PRIEST }), two = ['babbo', 'bue']; slow.slow = (x) => (x.startsWith('prete') ? gate : null); again.touch(); again.meet(two); await settle(); again.meet(null); again.scene('fight'); again.hear(first(two)); again.scene('pause'); again.scene('menu');
  again.meet(two); await settle(); let_go(); await settle(); await settle(); assert.deepEqual(lines(slow).map(([x]) => x), ['brothers', 'name_babbo', 'versus', 'name_bue'], 'a page opened twice before he is here: once');
});
test('the announcer has the names of the two who fight and nobody else\'s: they come first of all that is asked for, stay for a rematch, and are let go with the voices of who does not fight any more', async () => {
  const env = browser(), sound = make(env, { herald: PRIEST }), last = (n) => lines(env).slice(-n).map(([x]) => x), named = (all) => all.filter((n) => n.includes('prete_name_')).map((n) => n.split('_').at(-1)), asked = () => named(env.asked), here = () => named(sound.now.voices).sort();
  sound.load(); sound.touch(); await calm(); assert.deepEqual(asked(), [], 'nobody fights yet');
  const play = async (two, winner) => { // from the page before the fight to its end: he says who they are, and who has won
    env.now += 30; sound.meet(two); await calm(); assert.deepEqual(last(4), ['brothers', `name_${two[0]}`, 'versus', `name_${two[1]}`]); sound.meet(null); sound.scene('fight'); const s = first(two); sound.hear(s); await calm(); assert.deepEqual(here(), [...new Set(two)].sort());
    env.now += 30; sound.hear({ ...more(s, { type: 'matchEnd' }), phase: 'matchEnd', result: { winner } }); assert.deepEqual(last(3), ['has_won', `name_${two[winner]}`, 'perfect']);
  };
  await play(['babbo', 'gesu'], 1); assert.deepEqual(asked(), ['babbo', 'gesu']); assert.deepEqual(env.asked.filter((n) => /^(prete|babbo|gesu)_/.test(n)).slice(0, 4), ['prete_name_babbo', 'prete_name_gesu', 'prete_brothers', 'prete_versus'], 'what he says first');
  await play(['babbo', 'gesu'], 0); assert.deepEqual(asked(), ['babbo', 'gesu'], 'a rematch');
  sound.scene('menu'); await play(['bue', 'gesu'], 0); assert.deepEqual(asked(), ['babbo', 'gesu', 'bue'], 'against another'); sound.scene('menu'); await play(['bue', 'bue'], 1); assert.deepEqual(asked(), ['babbo', 'gesu', 'bue'], 'his double');
  sound.scene('menu'); await play(['babbo', 'bue'], 0); assert.deepEqual(asked(), ['babbo', 'gesu', 'bue', 'babbo'], 'he had been let go'); assert.equal(env.asked.filter((n) => n === 'prete_versus').length, 1, 'the rest of him stays');
  // left half way on a slow line: the name that was still on its way holds nobody up, and is not kept for who does not fight
  let let_go; const gate = new Promise((r) => { let_go = r; }); env.slow = (n) => (n === 'prete_name_asinello' ? gate : null); sound.scene('menu'); env.now += 30; const n = lines(env).length; sound.meet(['asinello', 'gesu']); await calm(); assert.equal(lines(env).length, n, 'it waits for the name'); sound.meet(null); sound.scene('fight'); sound.hear(first(['asinello', 'gesu'])); await calm(); sound.scene('menu');
  await play(['giuseppe', 'gesu'], 0); let_go(); await calm(); assert.deepEqual(here(), ['gesu', 'giuseppe']); sound.scene('menu'); await play(['asinello', 'gesu'], 0); assert.equal(asked().filter((x) => x === 'asinello').length, 2, 'asked for again');
});
test('the last blow: the music and who is speaking go down to a third, he is no reason to turn the K.O. down; the music comes back in twenty ticks', async () => {
  const env = browser(), { sound, s } = await fight(env, { herald: PRIEST }), [, , effects, tune] = env.out, near = (x, y, d = 0.02) => assert.ok(Math.abs(x - y) < d, `${x}, not ${y}`), ko = (hitstop, phaseTicks, ...events) => sound.hear({ ...more(s, ...events), phase: 'ko', roundWinner: 0, hitstop, phaseTicks });
  env.now = 20; sound.hear(more(s, swing('regalo'))); const shout = env.played.at(-1).node.to.gain, n = env.played.length; near(effects.gain.at(20.3), DUCK.effects);
  env.now = 20.3; ko(14, 0, hit('H', { combo: 3 }), { type: 'ko', loser: 1 }, { type: 'roundEnd', winner: 0 }); assert.deepEqual(env.names().slice(n).map((x) => x.replace(/_[ab\d]$/, '')), ['hit_heavy'], 'the blow and nothing else');
  near(tune.gain.at(20.45), 1 / 3); near(shout.at(20.45), 1 / 3); assert.ok(effects.gain.at(21.3) > 0.95); env.now = 20.7; ko(1, 0); assert.equal(env.played.length, n + 1);
  env.now = 20.75; ko(0, 1); assert.deepEqual(env.names().slice(n + 1), ['ko', env.names()[n + 2], 'prete_ko'], 'all of it together'); assert.match(env.names()[n + 2], /^gesu_ko/); near(tune.gain.at(21.4), 1 / 3);
  env.now = 21.4; ko(0, 40); near(tune.gain.at(22), 1 / 3); env.now = 21.42; ko(0, 41); near(tune.gain.at(21.42 + 1 / 3), 1, 0.05);
});
test('who is dizzy hears all of it as through a wall, the music at half, and the stars that he knocks off as bright as ever; it opens in six ticks, and when the match is left', async () => {
  const env = browser(), { sound, s } = await fight(env), [out, , effects, tune] = env.out, { frequency } = env.veil, f = s.fighters[1], near = (x, y, d) => assert.ok(Math.abs(x - y) < d, `${x}, not ${y}`);
  const at = (action, stun = 120, actionTick = 0) => sound.hear({ ...more(s), phase: 'fight', fighters: [s.fighters[0], { ...f, action, stun, actionTick }] }); assert.equal(effects.to, env.veil); assert.equal(env.veil.to, out); assert.equal(frequency.at(1), 24000);
  env.now = 10; at('dizzy'); near(frequency.at(10.2), 800, 5); near(tune.gain.at(10.2), 0.5, 0.01); const n = env.played.length;
  env.now = 10.5; at('dizzy', 115); env.now = 10.6; at('dizzy', 110); at('dizzy', 110); assert.deepEqual(env.played.slice(n).map((p) => [p.name, +(12 * Math.log2(p.rate)).toFixed(6), p.node.to === out]), [['menu_move', 1, true], ['menu_move', 2, true]]);
  env.now = 11; at('idle'); assert.ok(frequency.at(11.1) > 0.9 * 24000); near(tune.gain.at(12), 1, 0.01); env.now = 13; at('dizzy'); env.now = 13.5; sound.scene('menu'); near(frequency.at(14), 24000, 5);
});
test('the announcer waits for a phrase to end, but not with the K.O.; under him the rest is lower, and under the K.O. it is not', async () => {
  const LASTS = 93 / SECOND, env = browser(), { sound, s } = await fight(env, { herald: PRIEST }), [, , effects] = env.out, db = (t) => 20 * Math.log10(effects.gain.at(t)), last = () => sound.hear({ ...more(s, { type: 'ko', loser: 1 }, { type: 'roundEnd', winner: 0 }), phase: 'ko', roundWinner: 0 });
  env.now = 10; last(); assert.deepEqual(lines(env).at(-1), ['ko', 10]); assert.ok(db(10.5) > -0.5, 'nothing is turned down'); const n = lines(env).length;
  env.now = 20; sound.hear({ ...more(s, { type: 'matchEnd' }), phase: 'matchEnd', result: { winner: 0 } }); assert.ok(spoken(env).some((x) => x.startsWith('babbo_win'))); const [[what, when]] = lines(env).slice(n); assert.equal(what, 'has_won'); assert.ok(Math.abs(when - 20 - LASTS) < 2e-3, `${when}`);
  assert.ok(db(20 + LASTS + 0.5) < -9 && db(20 + LASTS + 9) > -0.5); env.now = 40; sound.hear({ ...more(s, swing('regalo')), phase: 'fight' }); env.now = 40.2; last(); assert.deepEqual(lines(env).at(-1), ['ko', 40.2], 'over his shout');
});
test('a line is said once while the clock stands still; one with a piece missing is not said, and nothing breaks; SOLO EFFETTI: he is silent, and is not asked for', async () => {
  const env = browser(), { sound, s } = await fight(env, { herald: PRIEST }), ten = { ...more(s), phase: 'fight', timer: 600 }; for (let i = 0; i < 5; i++) sound.hear(ten); assert.equal(lines(env).filter(([n]) => n === 'warn_time').length, 1);
  for (const how of ['missing', 'unread']) {
    const e = browser(how === 'unread' ? { reads: (n, name) => (/prete_versus|babbo_/.test(name) ? new Error('no') : n - 1) } : {}); if (how === 'missing') e.missing = ['prete_versus', ...Object.keys(FRAMES).filter((n) => n.startsWith('babbo_'))];
    const one = make(e, { herald: PRIEST }), m = first(); one.load(); one.touch(); one.meet(['babbo', 'gesu']); await settle(); await settle(); assert.deepEqual(lines(e), []); one.scene('fight'); one.hear(m); await settle(); await settle(); assert.deepEqual(lines(e).map(([n]) => n), ['round_1']); assert.equal(tunes(e).length, 1, how);
    one.hear(more(m, swing('regalo'), hit('H'), { type: 'superflash', idx: 0 })); assert.deepEqual(spoken(e).filter((n) => !n.startsWith('prete')).map((n) => n.split('_')[0]), ['gesu'], how);
  }
  const quiet = browser(), { sound: low } = await fight(quiet, { herald: PRIEST, level: () => 'effects' }); low.meet(['babbo', 'gesu']); await settle(); assert.ok(!quiet.asked.some((n) => /^(prete|babbo|gesu)_/.test(n))); assert.deepEqual(lines(quiet), []);
});
// The voices that only the site has: two cries of Gesù, and his fall. `site(env, how)`: they are there, beside their table, but for what `how` says of a file: 'missing', 'unread', 'broken' by the net, or 'stuck'.
const TABLE = 'https://x.y/m/00/voices.json', REAL = { gesu: { painHeavy: { '01/true_ah': 94, '02/true_oh': 94 }, ko: { '03/true_fall': 94 }, 'moves regalo': { '04/not_his': 94 } } };
function site(env, how = {}, table = JSON.stringify(REAL)) {
  const { get } = env, asked = []; env.get = async (url, ...more) => {
    if (!url.startsWith('https://x.y/m/')) return get(url, ...more);
    const name = url.replace(/.*\/(?=\w+\/)/, '').replace('.m4a', ''), is = how[name.split('/')[1]]; asked.push(name); if (is === 'stuck') return new Promise(() => {}); if (is === 'broken') throw new TypeError('Load failed');
    return is === 'missing' ? new Response('', { status: 404 }) : new Response(name === '00/voices.json' ? table : is === 'unread' ? '<html>' : fileOf(name, 94));
  }; return asked;
}
const blows = (sound, s, env, n = 4) => { const from = spoken(env).length; for (let i = 0; i < n; i++) { env.now += 10; sound.hear(more(s, hit('H'))); } env.now += 10; sound.hear(more(s, { type: 'fall', loser: 1 })); return [...new Set(spoken(env).slice(from))].sort(); };
const MADE = (line) => [`gesu_${line}_1`, `gesu_${line}_2`];

test('the voices that only the site has are heard in the place of the made ones, line by line, and the made ones of those lines are not asked for; who has none is as he was', async () => {
  const env = browser(), asked = site(env), { sound, s } = await fight(env, { real: TABLE }); await calm();
  assert.deepEqual([asked[0], [...asked].sort()], ['00/voices.json', ['00/voices.json', '01/true_ah', '02/true_oh', '03/true_fall']]); const his = env.asked.filter((n) => n.startsWith('gesu_')), all = Object.keys(FRAMES).filter((n) => n.startsWith('gesu_'));
  assert.deepEqual(all.filter((n) => !his.includes(n)).sort(), [...MADE('ko'), ...MADE('painHeavy')]); assert.deepEqual(env.asked.filter((n) => n.startsWith('babbo_')).sort(), Object.keys(FRAMES).filter((n) => n.startsWith('babbo_')).sort());
  assert.deepEqual(blows(sound, s, env), ['01/true_ah', '02/true_oh', '03/true_fall']); assert.equal(tunes(env).length, 1, 'and the music after them');
  const n = env.asked.length, m = asked.length; sound.scene('menu'); sound.scene('fight'); sound.hear(first()); await calm(); assert.deepEqual([env.asked.slice(n), asked.slice(m)], [[], []], 'nothing comes twice');
});
test('of a line whose voices did not come, or cannot be read, the made ones are heard: never silence; one that is there is enough; and what is stuck holds back no other line', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // what the net broke would be asked for again for ever
  const heard = async (how, table) => { const env = browser(), asked = site(env, how, table), { sound, s } = await fight(env, { real: TABLE }); await calm(); return [blows(sound, s, env), asked.length]; };
  assert.deepEqual(await heard({ true_ah: 'missing' }), [['02/true_oh', '03/true_fall'], 4]);
  for (const no of ['missing', 'unread', 'broken']) assert.deepEqual((await heard({ true_ah: no, true_oh: no }))[0], ['03/true_fall', ...MADE('painHeavy')], no);
  assert.deepEqual(await heard({ true_ah: 'missing', true_oh: 'missing', true_fall: 'missing' }).then(([names]) => [names.filter((n) => n.startsWith('gesu_painHeavy')), names.filter((n) => n.startsWith('gesu_ko')).length]), [MADE('painHeavy'), 1]);
  assert.deepEqual((await heard({ true_fall: 'stuck', true_ah: 'missing', true_oh: 'missing' }))[0], MADE('painHeavy'), 'his fall is on its way still, as one of the made ones could be');
  for (const [how, table] of [[{ 'voices.json': 'missing' }], [{ 'voices.json': 'broken' }], [{}, '<html>'], [{}, '{}']]) { const [names, n] = await heard(how, table); assert.deepEqual([names.slice(-2), names.length, n > 0], [MADE('painHeavy'), 3, true], table); }
});
test('their table is asked for once while it is on its way, and again at the next match if it did not come; without its address nothing of it is asked for', async () => {
  const env = browser(), how = { 'voices.json': 'missing' }, asked = site(env, how), sound = make(env, { real: TABLE }), two = ['babbo', 'gesu'], tables = () => asked.filter((n) => n === '00/voices.json').length; sound.load(); sound.touch(); sound.meet(two); sound.meet(null); sound.scene('fight'); sound.hear(first(two)); await calm();
  assert.equal(tables(), 1); delete how['voices.json']; sound.scene('menu'); sound.scene('fight'); const s = first(two); sound.hear(s); await calm(); assert.equal(tables(), 2); assert.deepEqual(blows(sound, s, env), ['01/true_ah', '02/true_oh', '03/true_fall']);
  const bare = browser(), none = site(bare); await fight(bare); await calm(); assert.deepEqual(none, []);
});
test('whole matches of all of them with everything on: no error, one voice at a time, every line of the announcer is said, and no file is asked for that there is not', async () => {
  for (const [i, a] of ROSTER_ORDER.entries()) {
    const env = browser(), chars = [a, ROSTER_ORDER[(i + 1) % 6]], s = createMatch({ chars, cpu: ['parroco', 'parroco'], seed: 5 + i }), sound = make(env, { herald: PRIEST }); sound.load(); sound.touch(); sound.scene('fight'); const ends = {};
    for (let t = 0; t < 30000 && !s.result; t++) {
      env.now = t / 60; step(s, [0, 1].map((k) => cpuInput(s, k))); const n = env.played.length; sound.hear(s); if (t < 3) { await settle(); await settle(); } const due = lineOf(s); if (due && t > 3) assert.equal(sound.now.said.filter((l) => l.startsWith('prete')).at(-1), `prete ${due.say.join(' ')}`, `at ${env.now}`);
      for (const { name, node, rate } of env.played.slice(n)) { const who = name.split('_')[0]; if (!chars.includes(who)) continue; assert.ok(!(ends[who]?.end > env.now) || ends[who].node.stopped <= env.now + 0.031, `${name} at ${env.now}`); ends[who] = { end: env.now + 93 / SECOND / rate, node }; }
    }
    assert.ok(s.result, a); assert.deepEqual(env.asked.filter((n) => !(n in FRAMES)), []); assert.equal(tunes(env).length, 1); const said = spoken(env); assert.ok(chars.every((id) => said.some((n) => n.startsWith(id))), said.join()); assert.ok(said.length > 10);
  }
});

test('the files: every piece and every voice is there, as long as it is said to be, and none is there for nothing; each place has a piece of its own; 1.6 MB a piece, 420 KB of voices for two fighters, the announcer no more than they in one match', () => {
  const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []), size = (f) => fs.statSync(f).size;
  assert.deepEqual(list('assets/music'), RADIO.map(({ piece }) => `${piece.file}.m4a`).sort()); assert.deepEqual(list('assets/voices'), [...Object.keys(VOICES), ...(Object.keys(HERALD).length ? ['prete'] : [])].sort());
  for (const { file, loop: [from, to], gain } of Object.values(MUSIC)) { const f = `assets/music/${file}.m4a`; assert.ok(size(f) <= 1.6e6, f); assert.ok(from > 0 && to > from && to <= ((framesOf(fs.readFileSync(f)) - 1) * 1024) / 48000 && gain > 0 && gain <= 1, file); }
  for (const { piece: { file, gain } } of RADIO) { const f = `assets/music/${file}.m4a`; assert.ok(size(f) <= 1.6e6, f); assert.ok(gain > 0 && gain <= 1, file); }
  const { menu, ...places } = MUSIC; assert.deepEqual(Object.keys(places).sort(), ['stable', ...Object.keys(PICTURES)].sort()); assert.equal(new Set(Object.values(MUSIC).map((p) => p.file)).size, 6);
  assert.deepEqual(Object.keys(VOICES), HEARD); assert.deepEqual(Object.keys(HERALD).sort(), Object.keys(PRIEST).sort(), 'nobody who can be met is silent');
  const bytes = {};
  for (const [id, { moves = {}, ...rest }] of Object.entries(VOICES)) {
    assert.deepEqual([Object.keys(rest).sort(), Object.keys(moves).sort()], [Object.keys(WORTH).filter((k) => k !== 'moves').sort(), [...Object.values(getChar(id).commands.special), ...(CALLS[getChar(id).carisma.id] ?? [])].sort()], `${id}, all he says`);
    assert.ok(Object.keys(rest).every((k) => k in WORTH) && Object.values(getChar(id).commands.special).every((m) => getChar(id).moves[m]?.kind === 'special'), id); const all = [...Object.values(rest), ...Object.values(moves)].flatMap(Object.entries);
    assert.deepEqual(list(`assets/voices/${id}`), [...new Set(all.map(([n]) => `${n}.m4a`))].sort()); bytes[id] = list(`assets/voices/${id}`).reduce((n, f) => n + size(`assets/voices/${id}/${f}`), 0);
    for (const [name, frames] of all) assert.equal(framesOf(fs.readFileSync(`assets/voices/${id}/${name}.m4a`)), frames, name);
  }
  assert.deepEqual(list('assets/voices/prete'), Object.keys(HERALD).map((n) => `${n}.m4a`).sort()); for (const [name, frames] of Object.entries(HERALD)) { const f = fs.readFileSync(`assets/voices/prete/${name}.m4a`); assert.ok(name in PRIEST, name); assert.equal(framesOf(f), frames, name); bytes.prete = (bytes.prete ?? 0) + f.length; }
  const sum = (all) => all.reduce((a, b) => a + b, 0), most = (all) => sum(all.sort((a, b) => b - a).slice(0, 2)), { prete, ...theirs } = bytes, names = Object.keys(HERALD).filter((n) => n.startsWith('prete_name_')).map((n) => size(`assets/voices/prete/${n}.m4a`));
  const his = prete - sum(names) + most(names), two = most(Object.values(theirs)); assert.ok(his <= 420e3, `${his} bytes of the announcer: what he says to all, and the two longest names`); assert.ok(two <= MOST.made, `${two} bytes for the two with most to say`);
});
test('who leaves the page of how it went does not hear the end of what was said of it: the winner and the announcer stop, and the effects are no longer low', async () => {
  const env = browser(), { sound, s } = await fight(env, { herald: PRIEST }), [, , effects] = env.out; env.now = 10; const n = env.played.length; sound.hear({ ...more(s, { type: 'matchEnd' }), phase: 'matchEnd', result: { winner: 0 } }); sound.scene('quiet');
  const talk = env.played.slice(n).filter((p) => /^(prete|babbo)_/.test(p.name)); assert.equal(talk.length, 4); assert.ok(talk.every((p) => p.node.stopped === undefined), 'he goes on over that page');
  env.now = 11; sound.farewell(); for (const p of talk) { assert.equal(p.node.stopped, 11.03, p.name); assert.equal(p.node.to.gain.at(11.03), 0, 'without a click'); } assert.ok(effects.gain.at(12.5) > 0.99); env.now = 12; sound.farewell(); assert.equal(talk[0].node.stopped, 11.03, 'once');
});
// A line on which every file comes piece by piece, when the test says so: `parts(name)` gives the next ones of who asked for it last.
function slow(env, { ranges = true } = {}) {
  const asks = [], get = async (url, { signal, headers: { Range } = {} } = {}) => {
    const name = url.match(/([\w-]+)\.m4a$/)[1], all = fileOf(name, FRAMES[name]), from = ranges && Range ? Number(Range.match(/^bytes=(\d+)-$/)[1]) : 0, one = { name, Range, given: from, wake: null, stopped: false }; asks.push(one);
    signal?.addEventListener('abort', () => { one.stopped = true; one.wake?.(); });
    const read = async () => { while (!one.stopped && !one.broken && one.upTo === undefined) await new Promise((r) => { one.wake = r; }); if (one.stopped) throw new DOMException('', 'AbortError'); if (one.broken) throw new TypeError('The network connection was lost.'); if (one.given >= all.length) return { done: true }; const value = all.slice(one.given, one.upTo); one.given = one.upTo; if (one.upTo < all.length) one.upTo = undefined; return { done: false, value }; };
    return { ok: true, status: ranges && Range ? 206 : 200, body: { getReader: () => ({ read }) }, arrayBuffer: async () => all.buffer };
  };
  return { asks, get, comes(name, upTo = Infinity) { const one = asks.findLast((x) => x.name === name); one.upTo = Math.min(upTo, fileOf(name, FRAMES[name]).length); one.wake?.(); }, breaks(name) { const one = asks.findLast((x) => x.name === name); one.broken = true; one.wake?.(); } };
}
const music = (net) => net.asks.filter((x) => [PIECE.file, BOTH.menu.file].includes(x.name)).map((x) => x.name);
for (const ranges of [true, false]) test(`a match that waits for something has the line: the music that is on its way is given up, and goes on ${ranges ? 'from the byte where it was' : 'from the beginning, if the server gives no part of a file'}`, async () => {
  const env = browser(), net = slow(env, { ranges }); let free = true; globalThis.AudioContext = env.Audio; const sound = createSound({ level: () => 'yes', get: net.get, music: BOTH, voices: {}, herald: {}, free: () => free });
  sound.load(); sound.touch(); await calm(); assert.deepEqual(music(net), ['pages']); net.comes('pages', 10); await calm(); sound.line(); assert.equal(net.asks.at(-1).stopped, false, 'the line is free');
  free = false; sound.line(); await calm(); assert.equal(net.asks.findLast((x) => x.name === 'pages').stopped, true); sound.line(); await calm(); assert.deepEqual(music(net), ['pages'], 'nothing more is asked for');
  free = true; await calm(); sound.line(); await calm(); assert.deepEqual(music(net), ['pages', 'pages']); assert.equal(net.asks.findLast((x) => x.name === 'pages').Range, 'bytes=10-'); assert.equal(sound.now.music, null);
  net.comes('pages'); await calm(); assert.equal(sound.now.music.piece, 'menu'); assert.equal(env.read.at(-1), 'pages', 'its bytes are whole: the browser can read them'); assert.equal(times(env, 'pages'), 0, 'from this line, no other');
});
test('the net breaks the music off: what came of it stays, and it goes on from there on the same page, after a second, then after two, or at once when the device is back on the net', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const device = windowOf(), env = browser(), net = slow(env); globalThis.AudioContext = env.Audio;
  try {
    const sound = createSound({ level: () => 'yes', get: net.get, music: BOTH, voices: {}, herald: {} }), after = async (ms) => { t.mock.timers.tick(ms); await calm(); return net.asks.filter((x) => x.name === 'pages').map((x) => x.Range ?? 'whole').join(); };
    sound.load(); sound.touch(); await calm(); net.comes('pages', 10); await calm(); net.breaks('pages'); await calm(); assert.equal(sound.waits(null), false, 'nothing is on its way: the rest may come'); assert.equal(await after(999), 'whole'); assert.equal(await after(1), 'whole,bytes=10-');
    net.breaks('pages'); await calm(); assert.equal(await after(1999), 'whole,bytes=10-'); assert.equal(await after(1), 'whole,bytes=10-,bytes=10-'); net.comes('pages', 20); await calm(); net.breaks('pages'); await calm(); device.back(); assert.equal(await after(0), 'whole,bytes=10-,bytes=10-,bytes=20-');
    net.comes('pages'); await calm(); assert.deepEqual([sound.now.music.piece, env.read.at(-1)], ['menu', 'pages']); device.back(); assert.equal((await after(1e6)).split(',').length, 4, 'it is here');
    // the next one is broken off too, and he goes to another page: what he has left is not asked for there
    sound.scene('fight'); sound.hear(first()); await calm(); net.comes('tune', 10); await calm(); net.breaks('tune'); await calm(); sound.scene('quiet'); const n = net.asks.length; await after(1e6); assert.equal(net.asks.length, n);
  } finally { device.close(); }
});
test('the voices that the net does not bring are asked for again in the same match, and only they', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const env = browser(), two = ['babbo', 'gesu'], his = Object.keys(FRAMES).filter((n) => n.startsWith('gesu_')), here = () => sound.now.voices.length; let away = true, asked = 0; globalThis.AudioContext = env.Audio;
  const sound = createSound({ level: () => 'yes', get: async (url, how) => { if (!/gesu_/.test(url)) return env.get(url, how); asked += 1; if (away) throw new TypeError('Load failed'); return env.get(url, how); }, music: { stable: PIECE }, voices: CAST, herald: {} });
  sound.load(); sound.touch(); sound.scene('fight'); sound.hear(first(two)); await calm(); assert.equal(asked, his.length); const others = here(), n = env.asked.length; assert.ok(others > 0); assert.equal(tunes(env).length, 1, 'the music does not wait for them');
  away = false; t.mock.timers.tick(1000); await calm(); assert.deepEqual([asked, here(), env.asked.length], [2 * his.length, others + his.length, n + his.length]); t.mock.timers.tick(1e6); await calm(); assert.equal(asked, 2 * his.length);
});
test('others may go before the music: it does not begin then, but if it has begun it goes on, after it was given up too; and nobody comes between it and them', async () => {
  const env = browser(), net = slow(env); let first = true, match = false; globalThis.AudioContext = env.Audio; const sound = createSound({ level: () => 'yes', get: net.get, music: BOTH, voices: {}, herald: {}, free: (begun) => !match && (begun || !first) });
  sound.load(); sound.touch(); await calm(); sound.line(); await calm(); assert.deepEqual(music(net), []); assert.equal(sound.waits(null), true, 'it is wanted');
  first = false; sound.line(); assert.equal(sound.waits(null), true, 'in the frame in which it has the line too'); await calm(); assert.deepEqual(music(net), ['pages']); net.comes('pages', 10); await calm();
  first = true; sound.line(); await calm(); assert.equal(net.asks.findLast((x) => x.name === 'pages').stopped, false, 'it has begun'); match = true; sound.line(); await calm(); assert.equal(net.asks.findLast((x) => x.name === 'pages').stopped, true, 'a match has the line');
  match = false; sound.line(); await calm(); assert.deepEqual(music(net), ['pages', 'pages']); assert.equal(net.asks.at(-1).Range, 'bytes=10-'); net.comes('pages'); await calm(); assert.equal(sound.now.music.piece, 'menu'); assert.equal(sound.waits(null), false);
});
test('what was given up is asked for again only by who still wants it: a fight has begun, and the music of the pages comes when he is back on one', async () => {
  const env = browser(), net = slow(env), two = ['babbo', 'gesu']; let free = true, level = 'yes'; globalThis.AudioContext = env.Audio; const sound = createSound({ level: () => level, get: net.get, music: BOTH, voices: {}, herald: {}, free: () => free });
  sound.load(); sound.touch(); await calm(); net.comes('pages', 10); await calm(); free = false; sound.line(); sound.scene('quiet'); await calm();
  sound.scene('fight'); free = true; sound.line(); sound.hear(first(two)); await calm(); assert.deepEqual(music(net), ['pages', 'tune']); net.comes('tune'); await calm(); assert.equal(sound.now.music.piece, 'stable');
  sound.scene('menu'); env.now += 1; await calm(); assert.deepEqual(music(net), ['pages', 'tune', 'pages']); assert.equal(net.asks.at(-1).Range, 'bytes=10-'); net.comes('pages'); await calm(); env.now += 1; await calm(); assert.equal(sound.now.music.piece, 'menu');
  // he wants the effects alone: who waited for the line does not take it
  const other = browser(), late = slow(other); globalThis.AudioContext = other.Audio; level = 'yes'; free = false; const quiet = createSound({ level: () => level, get: late.get, music: BOTH, voices: {}, herald: {}, free: () => free });
  quiet.load(); quiet.touch(); await calm(); level = 'effects'; quiet.follow(); free = true; quiet.line(); await calm(); assert.deepEqual(music(late), []);
});
test('the music of a place that he has left gives the line to that of the place where he goes, and goes on from where it was when he is back; alone on the line it goes on, for a rematch', async () => {
  FRAMES.cave = Math.round(3.2 * SECOND); const env = browser(), net = slow(env), last = (n) => net.asks.findLast((x) => x.name === n), many = (n) => net.asks.filter((x) => x.name === n).length; globalThis.AudioContext = env.Audio;
  const sound = createSound({ level: () => 'yes', get: net.get, music: { ...BOTH, grotto: { file: 'cave', loop: [1, 3], gain: 0.3 } }, voices: {}, herald: {}, home: ([, he]) => (he === 'madonna' ? 'grotto' : 'stable') }), turn = async () => { sound.line(); await calm(); env.now += 1; await calm(); };
  sound.load(); sound.touch(); await calm(); net.comes('pages'); await calm(); sound.scene('fight'); const s = first(['babbo', 'bue']); sound.hear(s); await calm(); net.comes('tune', 10); await turn();
  sound.hear({ ...more(s, { type: 'matchEnd' }), result: { winner: 0 } }); sound.scene('quiet'); await turn(); assert.equal(last('tune').stopped, false, 'nobody else wants the line');
  sound.scene('menu'); sound.meet(['babbo', 'madonna']); await calm(); assert.equal(many('cave'), 1); await turn(); assert.deepEqual([last('tune').stopped, last('cave').stopped], [true, false]);
  net.comes('cave'); await calm(); sound.meet(null); sound.scene('fight'); sound.hear(first(['babbo', 'madonna'])); await turn(); assert.equal(sound.now.music.piece, 'grotto'); assert.equal(many('tune'), 1, 'nobody asks for it here');
  sound.scene('menu'); sound.meet(['babbo', 'bue']); await turn(); assert.deepEqual([many('tune'), last('tune').Range], [2, 'bytes=10-']); net.comes('tune'); await calm(); sound.meet(null); sound.scene('fight'); sound.hear(first(['babbo', 'bue'])); await turn(); assert.deepEqual([sound.now.music.piece, many('cave')], ['stable', 1]);
});
test('whether something that is heard in a match of these two is still to come: before it is asked for too, and between the voices and the music; not for who wants no voices', async () => {
  const env = browser(), net = slow(env), two = ['babbo', 'gesu'], of = (n) => net.asks.filter((x) => x.name === n); let level = 'yes'; globalThis.AudioContext = env.Audio; const sound = createSound({ level: () => level, get: net.get, music: { stable: PIECE }, voices: CAST, herald: {} });
  sound.load(); sound.touch(); await calm(); assert.equal(sound.waits(two), true, 'nobody has asked for it yet'); sound.meet(two);
  for (let i = 0; i < 100 && !of('tune').length; i++) { for (const x of net.asks) if (x.upTo === undefined && /^(babbo|gesu)_/.test(x.name)) net.comes(x.name); await settle(); assert.equal(sound.waits(two), true, `${i}: ${net.asks.at(-1).name}`); }
  assert.equal(of('tune').length, 1); await calm(); assert.equal(sound.waits(two), true, 'its music'); net.comes('tune'); await calm(); assert.equal(sound.waits(two), false); assert.equal(sound.waits(['babbo', 'bue']), true); assert.equal(sound.waits(null), false, 'there is no match, and nothing is on its way');
  level = 'effects'; assert.equal(sound.waits(['babbo', 'bue']), false);
});
test('in the page: the match ends, the winner has his say over that page, and is silent once it is left', async () => {
  const env = browser(), e = await boot({ hash: 'seed=1,cpu=off,p1=babbo,p2=babbo', coarse: false, local: new Map(), audio: env.Audio, fetch: async (url) => (String(url).endsWith('.m4a') ? env.get(url) : { ok: true, text: async () => '' }) }), wait = async () => { for (let i = 0; i < 3; i++) await e.settle(); }; e.frame(3); await wait();
  e.key('Enter'); await wait(); e.button('SFIDA').click(); e.button('BOTTE!').click(); await wait(); await e.dressed(); e.button('BOTTE!').click(); e.until(() => e.sb.state.phase === 'fight'); await wait(); const n = env.played.length;
  Object.assign(e.sb.state, { phase: 'finishFail', phaseTicks: RULES.FINISH_FAIL_TICKS - 1, finish: { winner: 0, fatality: 'pacco_regalo', beat: 0, results: [false] } }); e.until(() => e.sb.screen === 'result');
  const talk = env.played.slice(n).filter((p) => /^(prete|babbo)_/.test(p.name)); assert.ok(talk.some((p) => p.name.startsWith('babbo_win'))); assert.ok(talk.every((p) => p.node.stopped === undefined)); e.button('RIVINCITA').click(); for (const p of talk) assert.equal(p.node.stopped, env.now + 0.03, p.name);
});
test('in the page: a match has the piece of the place where it is fought, of who is fought or chosen on the map: its file is asked for on the page before it, and after a rematch it is not asked for again', async () => {
  const env = browser(), e = await boot({ hash: 'seed=1,cpu=off,p1=babbo,p2=madonna', coarse: false, local: new Map(), audio: env.Audio, fetch: async (url) => (String(url).endsWith('.m4a') ? env.get(url) : { ok: true, text: async () => '' }) }), wait = async () => { env.now += 1; for (let i = 0; i < 4; i++) await e.settle(); };
  const pieces = () => env.asked.filter((n) => Object.values(MUSIC).some((p) => p.file === n)), of = (...ids) => ids.map((id) => MUSIC[id].file), fights = async () => { e.button('BOTTE!').click(); e.until(() => e.sb.state.phase === 'fight'); await wait(); return e.sb.sound.music?.piece; };
  await e.map(); e.frame(3); await wait(); e.key('Enter'); e.button('SFIDA').click(); e.button('BOTTE!').click(); assert.equal(e.sb.screen, 'guide'); await wait(); assert.deepEqual(pieces(), of('menu', 'grotto'), 'while he reads'); assert.equal(e.sb.sound.music.piece, 'menu');
  assert.equal(await fights(), 'grotto'); Object.assign(e.sb.state, { phase: 'finishFail', phaseTicks: RULES.FINISH_FAIL_TICKS - 1, finish: { winner: 0, fatality: 'pacco_regalo', beat: 0, results: [false] } }); e.until(() => e.sb.screen === 'result'); await wait();
  e.button('RIVINCITA').click(); await wait(); assert.equal(await fights(), 'grotto'); assert.deepEqual(pieces(), of('menu', 'grotto'));
  e.key('Escape'); e.button('ESCI').click(); await wait(); e.button('SFIDA').click(); e.button(T.place).click(); e.button(T.places.golgotha).click(); assert.equal(e.sb.screen, 'guide'); await wait(); assert.equal(await fights(), 'golgotha'); assert.deepEqual(pieces(), of('menu', 'grotto', 'golgotha'));
});
test('in the page: SUONO has three words, and they are kept; the pause stops the music and going on starts it again; who goes away leaves silence', async () => {
  const words = T.sounds.map((w) => `${T.sound}: ${w}`), env = browser(), local = new Map();
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false, local, audio: env.Audio, fetch: async (url) => (String(url).endsWith('.m4a') ? env.get(url) : { ok: true, text: async () => '' }) }); e.frame(3); await e.settle(); for (const [i, kept] of [[0, 'effects'], [1, 'no'], [2, 'yes']]) { e.button(words[i]).click(); assert.equal(local.get('sb-sound'), kept); assert.ok(e.buttons().includes(words[(i + 1) % 3])); }
  for (let i = 0; i < 3; i++) await e.settle(); const menu = () => env.names().filter((n) => n === MUSIC.menu.file).length; assert.equal(e.sb.sound.music.piece, 'menu');
  e.key('Enter'); e.button('SFIDA').click(); e.button('INDIETRO').click(); e.doc.visibilityState = 'hidden'; e.doc.fire('visibilitychange'); assert.equal(e.sb.sound.state, 'suspended'); e.doc.visibilityState = 'visible'; e.doc.fire('visibilitychange'); assert.deepEqual([e.sb.sound.state, menu()], ['running', 1], 'from page to page, the same');
  await e.map(); e.button('SCALA SANTA').click(); assert.deepEqual([e.sb.screen, e.sb.sound.state, menu()], ['rung', 'running', 1], 'on the road too'); e.button('AVANTI').click(); assert.equal(e.sb.screen, 'guide'); for (let i = 0; i < 3; i++) await e.settle(); assert.ok(e.sb.sound.voices.some((v) => v.startsWith('babbo ')), 'they come while he reads'); e.button('BOTTE!').click(); assert.equal(e.sb.sound.music, null); e.until(() => e.sb.state.phase === 'fight'); env.now += 1; for (let i = 0; i < 3; i++) await e.settle(); assert.equal(e.sb.sound.music.piece, 'stable');
  e.key('Escape'); assert.equal(e.sb.sound.state, 'suspended'); e.key('Enter'); e.frame(2); assert.equal(e.sb.sound.state, 'running'); assert.ok(e.sb.sound.music);
  e.key('Escape'); e.button('ESCI').click(); assert.deepEqual([e.sb.sound.music, e.sb.sound.state], [null, 'running']);
  for (let i = 0; i < 3; i++) await e.settle(); assert.deepEqual([e.sb.sound.music.piece, menu()], ['menu', 2]);
});
