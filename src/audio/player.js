import { MUSIC } from '../data/music.js';
import { SOUNDS } from '../data/sounds.js';
import { urlOf } from '../data/url.js';
import { dice } from '../render/dice.js';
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
const FADE = 2, LEAVE = 0.3, CUT = 0.03; // seconds: the end of the music with the match, as long as its banner, and when one goes elsewhere; what is interrupted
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

// A piece of music from its lead-in on, and then round and round between its two points: never the whole file, but for one that has no points. Returns its node, and its gain.
export function begin(ctx, into, buffer, { loop, gain }) {
  const node = ctx.createBufferSource(), volume = ctx.createGain();
  Object.assign(node, { buffer }, loop && { loop: true, loopStart: loop[0], loopEnd: loop[1] }); volume.gain.value = gain;
  node.connect(volume); volume.connect(into); node.start(0, 0);
  return { node, volume };
}

// `level()`: what the player wants to hear: 'yes', everything, 'effects', nothing else, or 'no'. `get`: a promise of the answer of the server for an address, asked for as `how` says.
// `free(begun)`: whether the line is, for what is only heard: to begin, or to go on if it has `begun`. `home(chars)`: where these two fight, a name of the table of the music.
export function createSound({ level, get = (url, how) => fetch(url, how), roll = dice(7), music = MUSIC, voices, herald, home = () => 'stable', free = () => true }) {
  const ready = new Map(), last = new Map(), heard = [], live = new Set(); // the effects by name, and the variant of each sound played last; everything that is playing
  let ctx = null, broken = false, asked = false, where = 'menu', held = false, asleep = false;
  let veil = null, ear = createEar(), rest = 1, until = 0, muffled = false; // what everything goes through but the stars; what is left of the music when nobody speaks; until when somebody does
  let out = null, more = null, effects = null, tune = null; // the switch of all, that of the music and the voices; what is turned down while somebody speaks
  let match = null; // { chars, place, over }
  let speech = null, learning = null, waiting = null; // who speaks (speech.js), when he is here, and the promise of it; the two of whom the announcer will say who they are, when he can
  let served = []; // the two of whom all that is heard in their match is here: their voices and the music, or what came of them
  let moved = null; // the last sound of a move on a page: { nodes, volume }
  const song = { id: null, piece: null, turn: 0, coming: null, reading: null, on: null, silent: Promise.resolve() }; // the piece that is here, or on its way: only one, and of where it is; `reading`: until the browser has read the last one; `on`: while it is heard; `silent`: when the last one has ended
  const files = new Map(); // the files of the music, as they came: by name
  let dial = null; // the radio, from the first press on its page until that is left: { piece, over }, as `tune` was told, and whether the piece is `lost`: it did not come
  const begun = new Map(), queue = [], onWay = new Map(); // of the voices and the music: what is here of a file that was given up, who waits for the line, and what gives up a file that is on its way, with whether it is wanted still
  let due = 0; // how many of those files are wanted and not here

  // What a file holds, as soon as it is here and the browser lets us read it: null if it is missing, or if it cannot.
  let open; const opened = new Promise((r) => { open = r; });
  const fetched = async (path) => { try { const r = await get(urlOf(`assets/${path}.m4a`)); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } };
  // A voice, or a piece of music. Nobody waits for it, so it waits for what a match waits for: if that begins while it is on its way it is given up, and goes on later from where it was, if
  // it is `wanted` still. So no byte comes twice, and it does not matter how much of it was here.
  async function patient(...one) { due += 1; try { return await inTime(...one); } finally { due -= 1; } }
  async function inTime(path, wanted = () => true, how = {}) {
    for (;;) {
      while (!free(begun.has(path))) await new Promise((r) => { queue.push(r); });
      if (level() !== 'yes' || !wanted()) return null;
      const parts = begun.get(path) ?? [], long = () => parts.reduce((n, p) => n + p.length, 0), size = long(), stop = new AbortController(); begun.delete(path); onWay.set(stop, wanted);
      try {
        const r = await get(urlOf(`assets/${path}.m4a`), { ...how, signal: stop.signal, headers: size ? { Range: `bytes=${size}-` } : {} });
        if (r.status !== 416) { // or there was no more of it
          if (!r.ok) return null;
          if (r.status !== 206) parts.length = 0;
          for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); }
        }
        const all = new Uint8Array(long()); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
        return all.buffer;
      } catch { if (!stop.signal.aborted) return null; begun.set(path, parts); } finally { onWay.delete(stop); }
    }
  }
  const decoded = async (data) => { try { await opened; return data && await ctx.decodeAudioData(data); } catch { return null; } };
  // The file of a piece stays, a megabyte and a half: when the piece comes back it is read again without the net. One that did not come is asked for again the next time, and so is one of the radio, where
  // they are many; and that one is not what comes last on the line: he waits for it.
  const fileOf = (piece) => { const { file } = piece, wanted = () => piece === asks() || (!!waiting && piece === music[home(waiting)]), passing = !!dial; if (!files.has(file)) files.set(file, patient(`music/${file}`, wanted, passing ? {} : LATER).then((data) => { if (!data || passing) files.delete(file); return data; })); return files.get(file); };
  // The encoder puts a frame of silence before the sound, and the file says to skip it. Who obeys gives back at least a frame less than the file has; who does not, all of them, and we skip it.
  const startOf = (buffer, frames) => (Math.round((buffer.duration * RATE) / FRAME) >= frames ? FRAME / RATE : 0);
  const keep = async (into, dir, name, frames, from = fetched) => { const buffer = await decoded(await from(`${dir}/${name}`)); if (buffer) into.set(name, { buffer, from: startOf(buffer, frames) }); };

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
  // Those who speak, and the voices of these two. If they do not come there is silence, and they are asked for again the next time. What speech.js needs and the first page has not is asked for
  // before it, by itself: WebKit asks again for a module that did not come, but not for one that did not come for another (measured in CI).
  const learn = () => (learning ??= Promise.all([import('../data/voices.js'), import('./herald.js'), import('./shouts.js')]).then(() => import('./speech.js')).then((m) => { speech = m.createSpeech({ keep: (...a) => keep(...a, patient), pick, play, cut, roll, loosely, duck, mouth, time: () => ctx.currentTime }, voices, herald); }, () => { learning = null; }));
  const gather = async (chars) => { await learn(); await speech?.gather(chars); };

  // The piece of where he is: that of the pages, or that of the place of the fight, until it is over; on the radio, what he has chosen there.
  const place = () => (where === 'menu' || where === 'radio' ? 'menu' : match && !match.over ? match.place : null), asks = () => (dial ? dial.piece : music[place()]);
  // Only one piece is here at a time: another is read when this one has ended, and has been let go; and only the last that was wanted is read at all. It does not wait for the file of one that
  // nobody wants any more. The browser takes what it reads away from us, so it gets a copy of the file.
  async function tuneIn() {
    const piece = asks(), id = dial ? piece?.file : place(); if (!piece || song.on || level() !== 'yes') return;
    if (dial) dial.lost = false;
    if (song.piece !== piece) {
      const turn = song.turn += 1, { silent } = song;
      Object.assign(song, { piece, coming: fileOf(piece).then(async (data) => {
        await silent; await song.reading; if (song.turn !== turn) return null;
        const buffer = decoded(data?.slice(0)); song.reading = buffer.then(() => {}); return buffer; // when it is read, and not what: that would keep it
      }) });
    }
    song.id = id; const mine = song.coming, buffer = await mine; if (song.coming !== mine) return; // two places may have one piece: then it is here. Another was wanted meanwhile: that one goes on
    if (!buffer) { song.id = song.piece = null; if (dial) dial.lost = true; return; } // it is asked for again the next time
    if (asks() !== piece || song.on || level() !== 'yes') return;
    song.on = { ...begin(ctx, tune, buffer, piece), since: ctx.currentTime }; if (dial) once(song.on, piece, buffer, dial.over);
  }
  // On the radio a piece is heard once. One that goes round has no end: it is heard up to its second point, which is all of it, and goes away while it begins again, as with a match.
  function once(on, { loop, gain }, { duration }, over) {
    const { node, volume, since } = on; on.lasts = loop ? loop[1] + FADE : duration;
    if (loop) { volume.gain.setValueAtTime(gain, since + loop[1]); volume.gain.linearRampToValueAtTime(0, since + on.lasts); node.stop(since + on.lasts); }
    node.onended = () => { node.buffer = null; song.on = null; over(); };
  }
  // What is heard, and what of it was still to come, ends here: all but the music.
  function silence() { for (const node of live) node.stop(); live.clear(); speech?.hush(); }
  // For the two who fight, once they do: first their voices, then the music, which is as big as they are twice and more. Nobody waits for either.
  async function bring() {
    const mine = match; if (level() !== 'yes') return;
    if (!mine) { tuneIn(); return; }
    await gather(mine.chars); if (match !== mine) return;
    tuneIn(); await tuneOf(mine.chars); if (match === mine) served = mine.chars;
  }
  const tuneOf = async (two) => { const piece = music[home(two)]; if (piece) await fileOf(piece); };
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
    // Whether something of what is heard in a match between these two (null: there is none) is still to come, asked for or not yet, or something else is on its way.
    waits: (two) => !broken && level() === 'yes' && ((two && (served[0] !== two[0] || served[1] !== two[1])) || due > 0),
    // At every frame: who waits for the line has it, once it is free for him; if it is for nobody, what is on its way is given up.
    // The music of a place that he has left gives way to what is wanted now, and goes on alone if nothing is: he may come back.
    line() {
      const open = free(true); if (open) for (const go of queue.splice(0)) go();
      for (const [stop, wanted] of onWay) if (!open || (due > 1 && !wanted())) stop.abort();
    },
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
          veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = ctx.sampleRate / 2; // there it lets all through
          out.connect(desk(ctx)); veil.connect(out); more.connect(veil); effects.connect(veil); tune.connect(more); turn();
        } catch { broken = true; return; }
        open(); ctx.resume().catch(() => { /* at the next touch */ }); // also while nobody can see the page: then it may start by itself when he does
      }
      settle();
    },
    // Where the player is: 'fight', 'pause', 'menu', 'radio', where the music of the menu goes on until he chooses, or 'quiet', a page without music.
    scene(name) {
      if (name === where) return;
      const away = name === 'menu' || name === 'quiet', left = where === 'pause' && away, tuned = !!dial; where = name; dial = null;
      if (left) silence(); // he has gone away: what was cut in two by the pause does not end now
      if (away && match) { match = null; speech?.leave(); if (ctx) mood(false, false); }
      if (tuned || song.piece !== music[place()]) endMusic(left ? 0 : LEAVE);
      if (ctx && level() !== 'no') settle();
      if (name === 'menu' && asked) bring();
    },
    // On the page of the radio: this piece from its beginning, once, and then `over()`. Without a piece, silence.
    tune(piece, over) { endMusic(LEAVE); dial = { piece, over, lost: false }; tuneIn(); },
    // What that page shows, null while nothing is chosen: the piece, whether the music is `off` or the piece `lost`, and once it is heard, where it is and how long it lasts, in seconds.
    get radio() { return dial?.piece ? { piece: dial.piece, off: level() !== 'yes', lost: broken || dial.lost, ...(song.on && { at: ctx.currentTime - song.on.since, lasts: song.on.lasts }) } : null; },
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
      const two = chars && [...chars]; waiting = two; if (!two || level() !== 'yes') return; // the same two on a page that is opened again are others: only the last page is told
      gather(two).then(() => waiting === two && tuneOf(two)).then(() => { if (waiting === two) served = two; }); // the file of the place, while he reads this page: after their voices, and read only when they fight
      await learn(); speech?.greet(two, () => waiting === two && ctx?.state === 'running' && !asleep && level() === 'yes');
    },
    // The page that says how the match went is left: who was still speaking of it stops.
    farewell() { speech?.hush(cut); },
    // The player has changed his mind: from his touch. In a pause time stands still: what he does not want to hear any more would be heard when it goes on, be it in another match.
    follow() { turn(); if (level() === 'no') silence(); else if (level() === 'effects') speech?.hush(); sound.load(); sound.touch(); bring(); },
    // What happened in this tick.
    hear(state) {
      if (state.tick === 1) { const chars = state.fighters.map((f) => f.charId); waiting = null; ear = createEar(); speech?.begin(); match = { chars, place: home(chars), over: false }; bring(); }
      if (match && state.events.some((e) => e.type === 'matchEnd')) { match.over = true; endMusic(FADE); }
      const { falls, breath, dizzy, star } = ear(state), now = falls.length ? { ...state, events: [...state.events, ...falls] } : state;
      if (ctx?.state !== 'running' || level() === 'no') return;
      mood(breath, dizzy); const knocked = star && pick('menu_move', Object.keys(SOUNDS.menu_move), ready); if (knocked) { play(knocked, out, 2 ** (star / 12)); note(knocked.name); } // a star that falls is as bright as ever
      for (const { id, rate, loose } of cuesOf(now)) {
        const one = pick(id, Object.keys(SOUNDS[id]), ready); if (!one) continue;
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
