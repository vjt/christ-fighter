import { MUSIC } from '../data/music.js';
import { SOUNDS } from '../data/sounds.js';
import { HERALD, VOICES } from '../data/voices.js';
import { dice } from '../render/dice.js';
import { cuesOf } from './cues.js';
import { lineOf, meeting } from './herald.js';
import { SPEAKS, voicesOf, WORTH } from './shouts.js';

// Plays the sounds of the game: the effects, the music, the voices of the two who fight and of who announces them. It never makes anybody wait: a sound that is not here, or that the browser cannot
// read, is silence, and one asked for while the browser keeps us silent is not played later.
const RATE = 48000, FRAME = 1024; // samples: of the files
export const LOUD = 1.68;    // the files are 4.5 dB lower than the sounds were made, because AAC raises their peaks
const OVER = -3, HELD = 20; // dB, and to one: what goes over there is held down, one strong blow a little, three sounds together a lot
const OWN = 10 ** ((0.6 * -OVER * (1 - 1 / HELD)) / 20); // the gain that the compressor of a browser adds by itself, for these numbers (Web Audio, "makeup gain")
export const TOP = 0.92;     // after the limiter: it lets the first instant of three strong sounds together through, 0.64 dB over full scale (measured in CI)
const LOOSE = 0.05;   // how much faster or slower a sound that is heard often may go
const PLACE = 'stable'; // where one fights: the only place, until there are others
const FADE = 2, LEAVE = 0.3, CUT = 0.03; // seconds: the end of the music with the match, as long as its banner, and when one goes elsewhere; what is interrupted
export const DUCK = { effects: 10 ** (-10 / 20), music: 10 ** (-6 / 20) }; // how much is left of them while somebody speaks
const GAP = 0.12; // seconds: between the pieces of a line of the announcer
const DOWN = 0.02, BACK = 0.25; // seconds: how fast they go down, how softly they come back (two thirds of the way in each)

// Where every sound goes in: the gain, and a limiter, so that no mix goes over full scale.
export function desk(ctx) {
  const into = ctx.createGain(), limit = ctx.createDynamicsCompressor(), top = ctx.createGain();
  into.gain.value = LOUD / OWN; top.gain.value = TOP;
  for (const [k, v] of Object.entries({ threshold: OVER, knee: 0, ratio: HELD, attack: 0.001, release: 0.1 })) limit[k].value = v;
  into.connect(limit); limit.connect(top); top.connect(ctx.destination);
  return into;
}

// A piece of music from its lead-in on, and then round and round between its two points: never the whole file. Returns its node, and its gain.
export function begin(ctx, into, buffer, { loop: [from, to], gain }) {
  const node = ctx.createBufferSource(), volume = ctx.createGain();
  Object.assign(node, { buffer, loop: true, loopStart: from, loopEnd: to }); volume.gain.value = gain;
  node.connect(volume); volume.connect(into); node.start(0, 0);
  return { node, volume };
}

// `level()`: what the player wants to hear: 'yes', everything, 'effects', nothing else, or 'no'. `get`: a promise of the answer of the server for an address.
export function createSound({ level, get = (url) => fetch(url), roll = dice(7), music = MUSIC, voices = VOICES, herald = HERALD }) {
  const ready = new Map(), last = new Map(), heard = [], live = new Set(); // the effects by name, and the variant of each sound played last; everything that is playing
  let ctx = null, broken = false, asked = false, where = 'menu', held = false, asleep = false;
  let out = null, more = null, effects = null, tune = null; // the switch of all, that of the music and the voices; what is turned down while somebody speaks
  let match = null; // { chars, over }
  let cast = new Map(); // by character, for the two who fight: his voices that are here, by name
  let priest = null, pieces = null, coming = null; // the pieces of the announcer that are here; a promise that those who are to come have come; and the same for all the voices
  let waiting = null, uttered = null; // the two of whom he will say who they are, when he can; his last line of this match
  const speaking = [null, null, null], said = []; // by fighter, and the announcer: { what, speaks, end, nodes, volume }
  let moved = null; // the last sound of a move on a page: { nodes, volume }
  const song = { id: null, coming: null, on: null, silent: Promise.resolve() }; // the piece that is here, or on its way: only one; `on`: while it is heard; `silent`: when the last one has ended

  // What a file holds, as soon as it is here and the browser lets us read it: null if it is missing, or if it cannot.
  let open; const opened = new Promise((r) => { open = r; });
  const read = async (path, first = opened) => {
    try { const r = await get(new URL(`../../assets/${path}.m4a`, import.meta.url).href), data = r.ok ? await r.arrayBuffer() : null; await first; return data && await ctx.decodeAudioData(data); } catch { return null; }
  };
  // The encoder puts a frame of silence before the sound, and the file says to skip it. Who obeys gives back at least a frame less than the file has; who does not, all of them, and we skip it.
  const startOf = (buffer, frames) => (Math.round((buffer.duration * RATE) / FRAME) >= frames ? FRAME / RATE : 0);
  const keep = async (into, dir, name, frames) => { const buffer = await read(`${dir}/${name}`); if (buffer) into.set(name, { buffer, from: startOf(buffer, frames) }); };

  // One of the variants that are here, but for the one heard last; null if there is none.
  function pick(id, names, from) {
    const here = names.filter((n) => from.has(n)), fresh = here.filter((n) => n !== last.get(id)), some = fresh.length ? fresh : here;
    if (!some.length) return null;
    const name = some[Math.floor(roll() * some.length)]; last.set(id, name); return { name, ...from.get(name) };
  }
  function play({ buffer, from }, into, rate, at = 0) {
    const node = ctx.createBufferSource(); node.buffer = buffer; node.playbackRate.value = rate; node.connect(into); node.start(at, from);
    live.add(node); node.onended = () => live.delete(node); return node;
  }
  function cut({ nodes, volume: { gain } }) { const now = ctx.currentTime; gain.setValueAtTime(1, now); gain.linearRampToValueAtTime(0, now + CUT); for (const node of nodes) node.stop(now + CUT); }
  const note = (name) => { heard.push(name); if (heard.length > 100) heard.shift(); };
  const loosely = () => 1 + LOOSE * (2 * roll() - 1);

  // While somebody speaks the rest is lower, until the last of them is done.
  function duck() {
    const now = ctx.currentTime, end = Math.max(...speaking.map((v) => (v?.speaks ? v.end : 0)));
    for (const [{ gain }, low] of [[effects, DUCK.effects], [tune, DUCK.music]]) {
      gain.cancelScheduledValues(now);
      if (end > now) gain.setTargetAtTime(low, now, DOWN);
      gain.setTargetAtTime(1, Math.max(now, end), BACK);
    }
  }
  // One voice at a time for each: what is worth more interrupts him, the rest is not said.
  function say({ idx, what, move, odds }, state) {
    const id = state.fighters[idx].charId, group = what === 'moves' ? voices[id]?.moves?.[move] : voices[id]?.[what], now = ctx.currentTime, on = speaking[idx]?.end > now ? speaking[idx] : null;
    if (!group || (on && WORTH[on.what] >= WORTH[what]) || (odds < 1 && roll() >= odds)) return;
    const voice = pick(`${id} ${what} ${move}`, Object.keys(group), cast.get(id) ?? new Map()); if (!voice) return;
    if (on) cut(on);
    const own = ctx.createGain(), rate = SPEAKS.has(what) ? 1 : loosely(); own.connect(more);
    const nodes = [play(voice, own, rate)]; speaking[idx] = { what, speaks: SPEAKS.has(what), nodes, volume: own, end: now + (voice.buffer.duration - voice.from) / rate };
    if (on || SPEAKS.has(what)) duck();
    remember(`${id} ${voice.name}`);
  }
  const remember = (what) => { said.push(what); if (said.length > 100) said.shift(); };
  // The announcer has a mouth of his own, and his new line cuts the one before. A line with a piece missing is not said.
  function tell({ say: names, waits, last: end }) {
    const line = names.map((n) => priest?.get(`prete_${n}`)); if (!line.every(Boolean)) return;
    const now = ctx.currentTime, own = ctx.createGain(); own.connect(more); if (speaking[2]?.end > now) cut(speaking[2]);
    let at = waits ? Math.max(now, ...speaking.slice(0, 2).map((v) => (v?.speaks ? v.end : 0))) : now;
    const nodes = line.map((one) => { const node = play(one, own, 1, at); at += one.buffer.duration - one.from + GAP; return node; });
    speaking[2] = { what: 'line', speaks: !end, nodes, volume: own, end: at - GAP }; duck(); remember(`prete ${names.join(' ')}`);
  }

  // The piece of where he is: that of the pages, or that of the place of the fight, until it is over.
  const place = () => (where === 'menu' ? 'menu' : match && !match.over ? PLACE : null);
  // Only one piece is here at a time: another is read when this one has ended, and has been let go.
  async function tuneIn() {
    const id = place(), piece = music[id]; if (!piece || song.on || level() !== 'yes') return;
    if (song.id !== id) { const gone = song.coming?.then(() => {}); Object.assign(song, { id, coming: read(`music/${piece.file}`, Promise.all([opened, gone, song.silent])) }); }
    const buffer = await song.coming; if (song.id !== id) return;
    if (!buffer) { song.id = null; return; } // it is asked for again the next time
    if (place() === id && !song.on && level() === 'yes') song.on = { ...begin(ctx, tune, buffer, piece), since: ctx.currentTime };
  }
  // The voices of the announcer, once, and of these two: what is not here is asked for, and those of who does not fight any more are let go.
  function gather(chars) {
    if (!priest) { priest = new Map(); pieces = Promise.all(Object.entries(herald).map(([name, frames]) => keep(priest, 'voices/prete', name, frames))); }
    const ids = [...new Set(chars)].filter((id) => voices[id]), before = cast, all = [coming, pieces];
    cast = new Map(ids.map((id) => [id, before.get(id) ?? new Map()]));
    for (const id of ids) if (!before.has(id)) {
      const into = cast.get(id), { moves = {}, ...rest } = voices[id];
      for (const [name, frames] of new Map([...Object.values(rest), ...Object.values(moves)].flatMap(Object.entries))) all.push(keep(into, `voices/${id}`, name, frames)); // one file may be good for two things
    }
    coming = Promise.all(all);
  }
  // For the two who fight, once they do: first their voices, then the music, which is ten times as big. Nobody waits for either.
  async function bring() {
    const mine = match; if (level() !== 'yes') return;
    if (!mine) { tuneIn(); return; }
    gather(mine.chars); await coming; if (match === mine) tuneIn();
  }
  function endMusic(seconds) {
    if (!song.on) return;
    const { node, volume: { gain } } = song.on, now = ctx.currentTime, end = now + (ctx.state === 'running' && !asleep ? seconds : 0); song.on = null; // if time stands still, the end would be heard when it goes on again
    song.silent = new Promise((r) => { node.onended = () => { node.buffer = null; r(); }; });
    gain.setValueAtTime(gain.value, now); gain.linearRampToValueAtTime(0, end); node.stop(end);
  }
  const turn = () => { if (out) { out.gain.value = level() === 'no' ? 0 : 1; more.gain.value = level() === 'yes' ? 1 : 0; } };
  // In a pause time itself stops, for all that is heard, and so it does while nobody can see the page: then it goes on from there.
  function settle() {
    if (where === 'pause' || held) { if (!asleep) { asleep = true; ctx.suspend().catch(() => { /* it is silent already */ }); } return; }
    if (ctx.state !== 'running' || asleep) { asleep = false; ctx.resume().catch(() => { /* at the next touch */ }); }
  }

  const sound = {
    // Asks for the effects, once.
    load() {
      if (asked || level() === 'no') return;
      asked = true; for (const [name, frames] of Object.values(SOUNDS).flatMap(Object.entries)) keep(ready, 'sfx', name, frames);
      if (!match) bring();
    },
    // To be called from every touch and key: a browser lets a page be heard only from there, and an iPhone takes that back after a call.
    touch() {
      if (broken || level() === 'no') return;
      if (!ctx) {
        try {
          ctx = new globalThis.AudioContext(); out = ctx.createGain(); more = ctx.createGain(); effects = ctx.createGain(); tune = ctx.createGain();
          out.connect(desk(ctx)); more.connect(out); effects.connect(out); tune.connect(more); turn();
        } catch { broken = true; return; }
        open(); ctx.resume().catch(() => { /* at the next touch */ }); // also while nobody can see the page: then it may start by itself when he does
      }
      settle();
    },
    // Where the player is: 'fight', 'pause', 'menu', or 'quiet', a page without music.
    scene(name) {
      if (name === where) return;
      const away = name === 'menu' || name === 'quiet', left = where === 'pause' && away; where = name;
      if (left) { for (const node of live) node.stop(); live.clear(); speaking.fill(null); } // he has gone away: what was cut in two by the pause does not end now
      if (away) match = null;
      if (song.id !== place()) endMusic(left ? 0 : LEAVE);
      if (left && ctx) duck();
      if (ctx && level() !== 'no') settle();
      if (name === 'menu' && asked) bring();
    },
    // Nobody can see the page (true), or somebody can again.
    hold(on) { if (on !== held) { held = on; if (ctx && level() !== 'no') settle(); } },
    // What is heard of a press on a page: one of PRESSES (cues.js). One move after another cuts the one before.
    press(id) {
      if (ctx?.state !== 'running' || asleep || level() === 'no') return;
      const one = pick(id, Object.keys(SOUNDS[id]), ready); if (!one) return;
      const volume = ctx.createGain(); volume.connect(effects); const node = play(one, volume, 1); note(one.name);
      if (id === 'menu_move') { if (live.has(moved?.nodes[0])) cut(moved); moved = { nodes: [node], volume }; }
    },
    // These two are about to fight: the page before it is open, and their voices have the time to come. The announcer says who they are, as soon as he is here; null: that page is closed, and it is too late.
    async meet(chars) {
      waiting = chars; if (!chars || level() !== 'yes') return;
      gather(chars); await pieces; if (waiting === chars && ctx?.state === 'running' && !asleep && level() === 'yes') tell(meeting(chars));
    },
    // The player has changed his mind: from his touch.
    follow() { turn(); sound.load(); sound.touch(); bring(); },
    // What happened in this tick.
    hear(state) {
      if (state.tick === 1) { waiting = uttered = null; match = { chars: state.fighters.map((f) => f.charId), over: false }; bring(); }
      if (match && state.events.some((e) => e.type === 'matchEnd')) { match.over = true; endMusic(FADE); }
      if (ctx?.state !== 'running' || level() === 'no') return;
      for (const { id, rate, loose } of cuesOf(state)) {
        const one = pick(id, Object.keys(SOUNDS[id]), ready); if (!one) continue;
        play(one, effects, rate * (loose ? loosely() : 1)); note(one.name);
      }
      if (level() !== 'yes') return;
      for (const v of voicesOf(state)) say(v, state);
      const line = lineOf(state), words = line?.say.join(); if (line && words !== uttered) { uttered = words; tell(line); } // the clock may stand still for some ticks
    },
    // for the tests, and to know what a browser does with the files: `late` are those with the silence of the encoder still in them
    get now() {
      return {
        state: ctx?.state ?? null, ready: [...ready.keys()], late: [...ready].filter(([, r]) => r.from > 0).map(([n]) => n), heard: [...heard],
        voices: [...cast, ['prete', priest ?? new Map()]].flatMap(([id, all]) => [...all.keys()].map((n) => `${id} ${n}`)), said: [...said], music: song.on ? { piece: song.id, at: ctx.currentTime - song.on.since } : null,
      };
    },
  };
  return sound;
}
