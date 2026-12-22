import { MUSIC } from '../data/music.js';
import { SOUNDS } from '../data/sounds.js';
import { VOICES } from '../data/voices.js';
import { dice } from '../render/dice.js';
import { cuesOf } from './cues.js';
import { SPEAKS, voicesOf, WORTH } from './shouts.js';

// Plays the sounds of a match: the effects, the music, the voices of the two who fight. It never makes anybody wait: a sound that is not here, or that the browser cannot
// read, is silence, and one asked for while the browser keeps us silent is not played later.
const RATE = 48000, FRAME = 1024; // samples: of the files
export const LOUD = 1.68;    // the files are 4.5 dB lower than the sounds were made, because AAC raises their peaks
const OVER = -3, HELD = 20; // dB, and to one: what goes over there is held down, one strong blow a little, three sounds together a lot
const OWN = 10 ** ((0.6 * -OVER * (1 - 1 / HELD)) / 20); // the gain that the compressor of a browser adds by itself, for these numbers (Web Audio, "makeup gain")
export const TOP = 0.92;     // after the limiter: it lets the first instant of three strong sounds together through, 0.64 dB over full scale (measured in CI)
const LOOSE = 0.05;   // how much faster or slower a sound that is heard often may go
const PLACE = 'stable'; // where one fights: the only place, until there are others
const FADE = 2, CUT = 0.03; // seconds: the end of the music, as long as the banner of the match; a voice that is interrupted
export const DUCK = { effects: 10 ** (-10 / 20), music: 10 ** (-6 / 20) }; // how much is left of them while somebody speaks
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
export function createSound({ level, get = (url) => fetch(url), roll = dice(7), music = MUSIC, voices = VOICES }) {
  const ready = new Map(), last = new Map(), heard = [], live = new Set(); // the effects by name, and the variant of each sound played last; everything that is playing
  let ctx = null, broken = false, asked = false, where = 'menu', asleep = false;
  let out = null, more = null, effects = null, tune = null; // the switch of all, that of the music and the voices; what is turned down while somebody speaks
  let match = null; // { chars, over }
  let cast = new Map(); // by character, for the two who fight: his voices that are here, by name
  const speaking = [null, null], said = []; // by fighter: { what, end, node, volume }
  const song = { id: null, coming: null, on: null }; // the piece that is here, or on its way: only one; `on`: while it is heard

  // What a file holds, as soon as it is here and the browser lets us read it: null if it is missing, or if it cannot.
  let open; const opened = new Promise((r) => { open = r; });
  const read = async (path) => {
    try { const r = await get(new URL(`../../assets/${path}.m4a`, import.meta.url).href), data = r.ok ? await r.arrayBuffer() : null; await opened; return data && await ctx.decodeAudioData(data); } catch { return null; }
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
  function play({ buffer, from }, into, rate) {
    const node = ctx.createBufferSource(); node.buffer = buffer; node.playbackRate.value = rate; node.connect(into); node.start(0, from);
    live.add(node); node.onended = () => live.delete(node); return node;
  }
  const loosely = () => 1 + LOOSE * (2 * roll() - 1);

  // While somebody speaks the rest is lower, until the last of the two is done.
  function duck() {
    const now = ctx.currentTime, end = Math.max(...speaking.map((v) => (v && SPEAKS.has(v.what) ? v.end : 0)));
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
    if (on) { on.volume.gain.setValueAtTime(1, now); on.volume.gain.linearRampToValueAtTime(0, now + CUT); on.node.stop(now + CUT); }
    const own = ctx.createGain(), rate = SPEAKS.has(what) ? 1 : loosely(); own.connect(more);
    const node = play(voice, own, rate); speaking[idx] = { what, node, volume: own, end: now + (voice.buffer.duration - voice.from) / rate };
    if (on || SPEAKS.has(what)) duck();
    said.push(`${id} ${voice.name}`); if (said.length > 100) said.shift();
  }

  // For the two who fight, once they do: first their voices, then the music, which is ten times as big. Nobody waits for either.
  async function bring() {
    const mine = match; if (!mine || level() !== 'yes') return;
    const chars = [...new Set(mine.chars)].filter((id) => voices[id]), before = cast, all = [];
    cast = new Map(chars.map((id) => [id, before.get(id) ?? new Map()])); // the voices of who does not fight any more are let go
    for (const id of chars) if (!before.has(id)) {
      const into = cast.get(id), { moves = {}, ...rest } = voices[id];
      for (const [name, frames] of new Map([...Object.values(rest), ...Object.values(moves)].flatMap(Object.entries))) all.push(keep(into, `voices/${id}`, name, frames)); // one file may be good for two things
    }
    await Promise.all(all);
    const piece = music[PLACE]; if (!piece || match !== mine) return;
    if (song.id !== PLACE) Object.assign(song, { id: PLACE, coming: read(`music/${piece.file}`) });
    const buffer = await song.coming; if (!buffer) { song.id = null; return; } // it is asked for again at the next match
    if (match === mine && !mine.over && !song.on) song.on = { ...begin(ctx, tune, buffer, piece), since: ctx.currentTime };
  }
  function endMusic(seconds) {
    if (!song.on) return;
    const { node, volume: { gain } } = song.on, now = ctx.currentTime, end = now + (ctx.state === 'running' && !asleep ? seconds : 0); song.on = null; // if time stands still, the end would be heard when it goes on again
    gain.setValueAtTime(gain.value, now); gain.linearRampToValueAtTime(0, end); node.stop(end);
  }
  const turn = () => { if (out) { out.gain.value = level() === 'no' ? 0 : 1; more.gain.value = level() === 'yes' ? 1 : 0; } };
  // In a pause time itself stops, for all that is heard: then it goes on from there.
  function settle() {
    if (where === 'pause') { if (!asleep) { asleep = true; ctx.suspend().catch(() => { /* it is silent already */ }); } return; }
    if (ctx.state !== 'running' || asleep) { asleep = false; ctx.resume().catch(() => { /* at the next touch */ }); }
  }

  const sound = {
    // Asks for the effects, once.
    load() {
      if (asked || level() === 'no') return;
      asked = true; for (const [name, frames] of Object.values(SOUNDS).flatMap(Object.entries)) keep(ready, 'sfx', name, frames);
    },
    // To be called from every touch and key: a browser lets a page be heard only from there, and an iPhone takes that back after a call.
    touch() {
      if (broken || level() === 'no') return;
      if (!ctx) {
        try {
          ctx = new globalThis.AudioContext(); out = ctx.createGain(); more = ctx.createGain(); effects = ctx.createGain(); tune = ctx.createGain();
          out.connect(desk(ctx)); more.connect(out); effects.connect(out); tune.connect(more); turn();
        } catch { broken = true; return; }
        open();
      }
      settle();
    },
    // Where the player is: 'fight', 'pause' or 'menu'.
    scene(name) {
      if (name === where) return;
      const left = where === 'pause' && name === 'menu'; where = name;
      if (left) { for (const node of live) node.stop(); live.clear(); speaking.fill(null); } // he has gone away: what was cut in two by the pause does not end now
      if (name === 'menu') { match = null; endMusic(left ? 0 : CUT); }
      if (left && ctx) duck();
      if (ctx && level() !== 'no') settle();
    },
    // The player has changed his mind: from his touch.
    follow() { turn(); sound.load(); sound.touch(); bring(); },
    // What happened in this tick.
    hear(state) {
      if (state.tick === 1) { match = { chars: state.fighters.map((f) => f.charId), over: false }; bring(); }
      if (match && state.events.some((e) => e.type === 'matchEnd')) { match.over = true; endMusic(FADE); }
      if (ctx?.state !== 'running' || level() === 'no') return;
      for (const { id, rate, loose } of cuesOf(state)) {
        const one = pick(id, Object.keys(SOUNDS[id]), ready); if (!one) continue;
        play(one, effects, rate * (loose ? loosely() : 1)); heard.push(one.name); if (heard.length > 100) heard.shift();
      }
      if (level() === 'yes') for (const v of voicesOf(state)) say(v, state);
    },
    // for the tests, and to know what a browser does with the files: `late` are those with the silence of the encoder still in them
    get now() {
      return {
        state: ctx?.state ?? null, ready: [...ready.keys()], late: [...ready].filter(([, r]) => r.from > 0).map(([n]) => n), heard: [...heard],
        voices: [...cast].flatMap(([id, all]) => [...all.keys()].map((n) => `${id} ${n}`)), said: [...said], music: song.on ? { piece: song.id, at: ctx.currentTime - song.on.since } : null,
      };
    },
  };
  return sound;
}
