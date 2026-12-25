import { MUSIC } from '../data/music.js';
import { SOUNDS } from '../data/sounds.js';
import { urlOf } from '../data/url.js';
import { createPatient } from '../app/patient.js';
import { createTries } from '../app/tries.js';
import { dice } from '../render/dice.js';
import { createLate } from '../render/late.js';
import { createEar, cuesOf } from './cues.js';

// Plays the sounds of the game: the effects, the music, the voices of the two who fight and of who announces them. It never makes anybody wait: a sound that is not here, or that the browser cannot
// read, is silence, and one asked for while the browser keeps us silent is not played later.
const RATE = 48000, FRAME = 1024; // samples: of the files
export const LOUD = 1.68;    // the files are 4.5 dB lower than the sounds were made, because AAC raises their peaks
const OVER = -3, HELD = 20; // dB, and to one: what goes over there is held down, one strong blow a little, three sounds together a lot
const OWN = 10 ** ((0.6 * -OVER * (1 - 1 / HELD)) / 20); // the gain that the compressor of a browser adds by itself, for these numbers (Web Audio, "makeup gain")
export const TOP = 0.92;     // after the limiter: it lets the first instant of three strong sounds together through, 0.64 dB over full scale (measured in CI)
const LOOSE = 0.05;   // how much faster or slower a sound that is heard often may go
const LATER = { priority: 'low' }; // how the music is asked for: after all else that is on its way, the pictures too. The browser is told, and holds it back behind them
export const FADE = 2; // seconds: the end of the music with the match, as long as its banner
const LEAVE = 0.3, CUT = 0.03; // the same when one goes elsewhere; what is interrupted
export const DUCK = { effects: 10 ** (-10 / 20), music: 10 ** (-6 / 20) }; // how much is left of them while somebody speaks
const HELD_BACK = 1 / 3, HALF = 1 / 2; // what is left of the music and the voices for the moment of a K.O., and of the music while somebody is dizzy
const MUFFLED = 800, OPENS = 0.033; // Hz: what is heard of all while somebody is dizzy; seconds: it opens again in six ticks, two thirds of the way in each of these
const DOWN = 0.02, BACK = 0.25, AGAIN = 0.11; // seconds: how fast they go down, how softly they come back, and the music after a K.O.: it is there in twenty ticks (two thirds of the way in each)

// Where every sound goes in: the gain, and a limiter, so that no mix goes over full scale.
export function desk(ctx) {
  const into = ctx.createGain(), limit = ctx.createDynamicsCompressor(), top = ctx.createGain();
  into.gain.value = LOUD / OWN; top.gain.value = TOP;
  for (const [k, v] of Object.entries({ threshold: OVER, knee: 0, ratio: HELD, attack: 0.001, release: 0.1 })) limit[k].value = v;
  into.connect(limit); limit.connect(top); top.connect(ctx.destination);
  return into;
}

// A piece of music from its lead-in on, and then round and round between its two points: never the whole file. One without points is heard once. Returns its node, and its gain.
export function begin(ctx, into, buffer, { loop, gain }) {
  const node = ctx.createBufferSource(), volume = ctx.createGain();
  Object.assign(node, { buffer }, loop && { loop: true, loopStart: loop[0], loopEnd: loop[1] }); volume.gain.value = gain;
  node.connect(volume); volume.connect(into); node.start(0, 0);
  return { node, volume };
}

// `level()`: what the player wants to hear: 'yes', everything, 'effects', nothing else, or 'no'. `get`: a promise of the answer of the server for an address, asked for as `how` says.
// `free(begun)`: whether the line is, for what is only heard: to begin, or to go on if it has `begun`. `home(chars)`: where these two fight, a name of the table of the music.
export function createSound({ level, get = (url, how) => fetch(url, how), roll = dice(7), music = MUSIC, voices, herald, real = null, home = () => 'stable', free = () => true, ask = createLate().ask }) {
  const ready = new Map(), coming = new Set(), last = new Map(), heard = [], live = new Set(); // the effects that are here, by name, and those that are on their way; the variant of each sound played last; everything that is playing
  let ctx = null, broken = false, asked = false, where = 'menu', held = false, asleep = false;
  let veil = null, ear = createEar(), rest = 1, until = 0, muffled = false; // what everything goes through but the stars; what is left of the music when nobody speaks; until when somebody does
  let out = null, more = null, effects = null, tune = null; // the switch of all, that of the music and the voices; what is turned down while somebody speaks
  let match = null; // { chars, place, over }
  let speech = null, learning = null, waiting = null; // who speaks (speech.js), when he is here, and the promise of it; the two of whom the announcer will say who they are, when he can
  let pair = []; // whose own effects are wanted: the two who are about to fight, or do
  let served = []; // the two of whom all that is heard in their match is here: their voices and the music, or what came of them
  let moved = null; // the last sound of a move on a page: { nodes, volume }
  const song = { id: null, piece: null, turn: 0, coming: null, reading: null, on: null, silent: Promise.resolve() }; // the piece that is here, or on its way: only one, and of where it is; `reading`: until the browser has read the last one; `on`: while it is heard; `silent`: when the last one has ended
  const files = new Map(); // the files of the music, as they came: by name
  let dial = null; // the radio, from the first press on its page until that is left: { piece, fileOf, begins } (radio.js); without a piece, silence

  // What a file holds, as soon as it is here and the browser lets us read it: null if it is missing, or if it cannot.
  let open; const opened = new Promise((r) => { open = r; });
  const fetched = async (path) => { try { const r = await get(urlOf(`assets/${path}.m4a`)); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } };
  // A voice, or a piece of music: nobody waits for it.
  const tries = createTries(() => serve()), later = createPatient({ get, free, may: () => level() === 'yes', broke: () => { tries.failed(); } }), patient = (path, ...more) => later.bring(path.startsWith('../') ? new URL(`${path}.m4a`, real).href : urlOf(`assets/${path}.m4a`), ...more);
  const table = real && (() => later.bring(real).then((data) => data && JSON.parse(new TextDecoder().decode(data))).catch(() => null)); // `real`: the address of the table of the voices that only the site has, beside which they are (speech.js), or null
  const decoded = async (data) => { try { await opened; return data && await ctx.decodeAudioData(data); } catch { return null; } };
  // The file of a piece stays, a megabyte and a half: when the piece comes back it is read again without the net. One that did not come is asked for again the next time.
  const fileOf = (piece) => { const { file } = piece, wanted = () => piece === asks() || (!!waiting && piece === music[home(waiting)]); if (!files.has(file)) files.set(file, patient(`music/${file}`, wanted, LATER).then((data) => { if (!data) files.delete(file); return data; })); return files.get(file); };
  // The encoder puts a frame of silence before the sound, and the file says to skip it. Who obeys gives back at least a frame less than the file has; who does not, all of them, and we skip it.
  const startOf = (buffer, frames) => (Math.round((buffer.duration * RATE) / FRAME) >= frames ? FRAME / RATE : 0);
  const keep = async (into, dir, name, frames, from = fetched) => { const buffer = await decoded(await from(`${dir}/${name}`)); if (buffer) into.set(name, { buffer, from: startOf(buffer, frames) }); };

  // Asks for the effects that are not here and not on their way: once the pictures are here, and again with every match, for those that did not come, and those of the two who fight.
  function askEffects() {
    if (!asked || level() === 'no') return;
    const wanted = (name) => !name.includes('/') || pair.includes(name.split('/')[0]);
    for (const [name, frames] of Object.values(SOUNDS).flatMap(Object.entries)) if (wanted(name) && !ready.has(name) && !coming.has(name)) { coming.add(name); keep(ready, 'sfx', name, frames).then(() => coming.delete(name)); }
  }

  // One of the variants that are here, but for the one heard last; null if there is none.
  function pick(id, names, from) {
    const here = names.filter((n) => from.has(n)), fresh = here.filter((n) => n !== last.get(id)), some = fresh.length ? fresh : here;
    if (!some.length) return null;
    const name = some[Math.floor(roll() * some.length)]; last.set(id, name); return { name, ...from.get(name) };
  }
  const effect = (id) => (id ? pick(id, Object.keys(SOUNDS[id]), ready) : null);
  function play({ buffer, from }, into, rate, at = 0) {
    const node = ctx.createBufferSource(); node.buffer = buffer; node.playbackRate.value = rate; node.connect(into); node.start(at, from);
    live.add(node); node.onended = () => live.delete(node); return node;
  }
  function cut({ nodes, volume: { gain } }) { const now = ctx.currentTime; gain.setValueAtTime(gain.value, now); gain.linearRampToValueAtTime(0, now + CUT); for (const node of nodes) node.stop(now + CUT); }
  const note = (name) => { heard.push(name); if (heard.length > 100) heard.shift(); };
  const loosely = () => 1 + LOOSE * (2 * roll() - 1);

  // While somebody speaks the rest is lower, until `end`.
  function duck(end, soft = BACK) {
    const now = ctx.currentTime; until = end;
    for (const [{ gain }, low, full] of [[effects, DUCK.effects, 1], [tune, Math.min(DUCK.music, rest), rest]]) {
      gain.cancelScheduledValues(now);
      if (end > now) gain.setTargetAtTime(low, now, DOWN);
      gain.setTargetAtTime(full, Math.max(now, end), soft);
    }
  }
  // The moment of a K.O. and the stars of who is dizzy: until they are over the music is lower, and with the stars all of it is as through a wall.
  function mood(breath, dizzy) {
    const full = breath ? HELD_BACK : dizzy ? HALF : 1, soft = full < rest ? DOWN : AGAIN;
    if (full !== rest) { rest = full; if (breath) speech?.hold(HELD_BACK, DOWN); duck(until, soft); }
    if (dizzy !== muffled) { muffled = dizzy; const { frequency } = veil, now = ctx.currentTime; frequency.cancelScheduledValues(now); frequency.setTargetAtTime(dizzy ? MUFFLED : ctx.sampleRate / 2, now, dizzy ? DOWN : OPENS); }
  }
  const mouth = () => { const own = ctx.createGain(); own.connect(more); return own; };
  // Those who speak, and the voices of these two. If they do not come there is silence, and they are asked for again the next time.
  const learn = () => (learning ??= ask('../audio/speech').then((m) => { speech = m.createSpeech({ keep: (...a) => keep(...a, patient), pick, play, cut, roll, loosely, duck, mouth, time: () => ctx.currentTime, table }, voices, herald); }, () => { learning = null; tries.failed(); }));
  const gather = async (chars) => { await learn(); await speech?.gather(chars); };

  // The piece of where he is: that of the pages, or that of the place of the fight, until it is over; or what the radio asks for.
  const place = () => (where === 'menu' || where === 'radio' ? 'menu' : match && !match.over ? match.place : null), asks = () => (dial ? dial.piece : music[place()]);
  // Only one piece is here at a time: another is read when this one has ended, and has been let go; and only the last that was wanted is read at all. The browser takes
  // what it reads away from us, so it gets a copy of the file.
  async function tuneIn() {
    const piece = asks(), id = dial ? piece?.file : place(); if (!piece || song.on || level() !== 'yes') return;
    if (song.piece !== piece) {
      const turn = song.turn += 1, { silent } = song;
      Object.assign(song, { piece, coming: (dial?.fileOf ?? fileOf)(piece).then(async (data) => {
        if (data) { await silent; await song.reading; } if (!data || song.turn !== turn) return null;
        const buffer = decoded(data.slice(0)); song.reading = buffer.then(() => {}); return buffer; // when it is read, and not what: that would keep it
      }) });
    }
    song.id = id; const mine = song.coming, buffer = await mine; if (song.coming !== mine) return; // two places may have one piece: then it is here. Another was wanted meanwhile: that one goes on
    if (!buffer) { song.id = song.piece = null; return; } // it is asked for again the next time
    if (asks() !== piece || song.on || level() !== 'yes') return;
    song.on = { ...begin(ctx, tune, buffer, piece), since: ctx.currentTime }; dial?.begins(song.on, buffer);
  }
  // What is heard, and what of it was still to come, ends here: all but the music.
  function silence() { for (const node of live) node.stop(); live.clear(); speech?.hush(); }
  // What is heard where he is, and is not here: the effects, and the music of the pages; or for the two who fight, or are about to, first their voices, then the music, which is as big as they are twice
  // and more. Nobody waits for any of it. What the net broke off is asked for again (tries.js), and at once with every page and every match.
  const couple = () => waiting ?? match?.chars ?? null;
  async function serve() {
    askEffects(); const two = couple(); if (level() !== 'yes') return;
    if (!two) { tuneIn(); return; }
    await gather(two); if (couple() !== two) return;
    if (match) tuneIn(); await tuneOf(two); if (couple() === two) served = two; // the music is only read when they fight
  }
  function bring() { tries.end(); serve(); }
  const tuneOf = async (two) => { const piece = music[home(two)]; if (piece) await fileOf(piece); };
  function endMusic(seconds) {
    if (!song.on) return;
    const { node, volume: { gain } } = song.on, now = ctx.currentTime, loud = gain.value, end = now + (ctx.state === 'running' && !asleep ? seconds : 0); song.on = null; // if time stands still, the end would be heard when it goes on again
    song.silent = new Promise((r) => { node.onended = () => { node.buffer = null; r(); }; });
    gain.cancelScheduledValues(now); gain.setValueAtTime(loud, now); gain.linearRampToValueAtTime(0, end); node.stop(end);
  }
  const turn = () => { if (out) { out.gain.value = level() === 'no' ? 0 : 1; more.gain.value = level() === 'yes' ? 1 : 0; } };
  // In a pause time itself stops, for all that is heard, and so it does while nobody can see the page: then it goes on from there.
  function settle() {
    if (where === 'pause' || held) { if (!asleep) { asleep = true; ctx.suspend().catch(() => { /* it is silent already */ }); } return; }
    if (ctx.state !== 'running' || asleep) { asleep = false; ctx.resume().catch(() => { /* at the next touch */ }); }
  }

  const sound = {
    // Whether something of what is heard in a match between these two (null: there is none) is still to come, asked for or not yet, or something else is on its way.
    waits: (two) => !broken && level() === 'yes' && ((two && (served[0] !== two[0] || served[1] !== two[1])) || later.due > 0),
    line: later.line,
    // The pictures are here: from now on the effects are asked for.
    load() {
      if (asked || level() === 'no') return;
      asked = true; bring();
    },
    // To be called from every touch and key: a browser lets a page be heard only from there, and an iPhone takes that back after a call.
    touch() {
      if (broken || level() === 'no') return;
      if (!ctx) {
        try {
          ctx = new globalThis.AudioContext(); out = ctx.createGain(); more = ctx.createGain(); effects = ctx.createGain(); tune = ctx.createGain();
          veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = ctx.sampleRate / 2; // there it lets all through
          out.connect(desk(ctx)); veil.connect(out); more.connect(veil); effects.connect(veil); tune.connect(more); turn();
        } catch { broken = true; return; }
        open(); ctx.resume().catch(() => { /* at the next touch */ }); // also while nobody can see the page: then it may start by itself when he does
      }
      settle();
    },
    // Where the player is: 'fight', 'pause', 'menu', 'radio', that of the menu until he chooses, or 'quiet', a page without music.
    scene(name) {
      if (name === where) return;
      const away = name === 'menu' || name === 'quiet', left = where === 'pause' && away, tuned = !!dial; where = name; dial = null;
      if (left) silence(); // he has gone away: what was cut in two by the pause does not end now
      if (away && match) { match = null; speech?.leave(); if (ctx) mood(false, false); }
      if (tuned || song.piece !== music[place()]) endMusic(left ? 0 : LEAVE);
      if (ctx && level() !== 'no') settle();
      if (name === 'menu' && asked) bring();
    },
    // What the radio is made of (radio.js). `dial(one)`: this has the place of the music of the pages until its page is left.
    radio: { song, files, patient, asks, chosen: () => dial?.piece, off: () => level() !== 'yes', time: () => ctx?.currentTime, dial(one) { endMusic(LEAVE); dial = one; tuneIn(); } },
    // Nobody can see the page (true), or somebody can again.
    hold(on) { if (on !== held) { held = on; if (ctx && level() !== 'no') settle(); } },
    // What is heard of a press on a page: one of PRESSES (cues.js). One move after another cuts the one before.
    press(id) {
      if (ctx?.state !== 'running' || asleep || level() === 'no') return;
      const one = effect(id); if (!one) return;
      const volume = ctx.createGain(); volume.connect(effects); const node = play(one, volume, 1); note(one.name);
      if (id === 'menu_move') { if (live.has(moved?.nodes[0])) cut(moved); moved = { nodes: [node], volume }; }
    },
    // These two are about to fight: the page before it is open, and their voices have the time to come. The announcer says who they are, as soon as he is here; null: that page is closed, and it is too late.
    async meet(chars) {
      const two = chars && [...chars]; waiting = two; if (!two) return; pair = two; // the same two on a page that is opened again are others: only the last page is told
      bring(); if (level() !== 'yes') return;
      await learn(); speech?.greet(two, () => waiting === two && ctx?.state === 'running' && !asleep && level() === 'yes');
    },
    // The page that says how the match went is left: who was still speaking of it stops.
    farewell() { speech?.hush(cut); },
    // The player has changed his mind: from his touch. In a pause time stands still: what he does not want to hear any more would be heard when it goes on, be it in another match.
    follow() { turn(); if (level() === 'no') silence(); else if (level() === 'effects') speech?.hush(); sound.load(); sound.touch(); bring(); },
    // What happened in this tick.
    hear(state) {
      if (state.tick === 1) { const chars = state.fighters.map((f) => f.charId); pair = chars; waiting = null; ear = createEar(); speech?.begin(); match = { chars, place: home(chars), over: false }; bring(); }
      if (match && state.events.some((e) => e.type === 'matchEnd')) { match.over = true; endMusic(FADE); }
      const { falls, breath, dizzy, star } = ear(state), now = falls.length ? { ...state, events: [...state.events, ...falls] } : state;
      if (ctx?.state !== 'running' || level() === 'no') return;
      mood(breath, dizzy); const knocked = star && effect('menu_move'); if (knocked) { play(knocked, out, 2 ** (star / 12)); note(knocked.name); } // a star that falls is as bright as ever
      for (const { id, or, rate, loose } of cuesOf(now)) {
        const one = effect(id) ?? effect(or); if (!one) continue;
        play(one, effects, rate * (loose ? loosely() : 1)); note(one.name);
      }
      if (level() === 'yes') speech?.hear(now);
    },
    // for the tests, and to know what a browser does with the files: `late` are those with the silence of the encoder still in them
    get now() {
      return {
        state: ctx?.state ?? null, ready: [...ready.keys()], late: [...ready].filter(([, r]) => r.from > 0).map(([n]) => n), heard: [...heard],
        voices: [], said: [], ...speech?.now, music: song.on ? { piece: song.id, at: ctx.currentTime - song.on.since } : null,
      };
    },
  };
  return sound;
}
