import { SOUNDS } from '../data/sounds.js';
import { dice } from '../render/dice.js';
import { cuesOf } from './cues.js';

// Plays the sounds of a match. It never makes anybody wait: a sound that is not here, or that the browser cannot read, is silence, and one asked for while the browser
// keeps us silent is not played later.
const RATE = 48000, FRAME = 1024; // samples: of the files
export const LOUD = 1.68;    // the files are 4.5 dB lower than the sounds were made, because AAC raises their peaks
const OVER = -3, HELD = 20; // dB, and to one: what goes over there is held down, one strong blow a little, three sounds together a lot
const OWN = 10 ** ((0.6 * -OVER * (1 - 1 / HELD)) / 20); // the gain that the compressor of a browser adds by itself, for these numbers (Web Audio, "makeup gain")
export const TOP = 0.92;     // after the limiter: it lets the first instant of three strong sounds together through, 0.64 dB over full scale (measured in CI)
const LOOSE = 0.05;   // how much faster or slower a sound that is heard often may go

// Where every sound goes in: the gain, and a limiter, so that no mix goes over full scale.
export function desk(ctx) {
  const into = ctx.createGain(), limit = ctx.createDynamicsCompressor(), top = ctx.createGain();
  into.gain.value = LOUD / OWN; top.gain.value = TOP;
  for (const [k, v] of Object.entries({ threshold: OVER, knee: 0, ratio: HELD, attack: 0.001, release: 0.1 })) limit[k].value = v;
  into.connect(limit); limit.connect(top); top.connect(ctx.destination);
  return into;
}

// `wanted()`: whether the player wants to hear anything. `get`: a promise of the answer of the server for an address.
export function createSound({ wanted, get = (url) => fetch(url), roll = dice(7) }) {
  const files = new Map(), ready = new Map(), last = new Map(), heard = []; // by name: the bytes, what was read of them; by sound: the variant played last
  let ctx = null, out = null, broken = false; // `out`: the switch

  // The encoder puts a frame of silence before the sound, and the file says to skip it. Who obeys gives back at least a frame less than the file has; who does not, all of them, and we skip it.
  const startOf = (buffer, frames) => (Math.round((buffer.duration * RATE) / FRAME) >= frames ? FRAME / RATE : 0);
  const read = (name, frames) => files.get(name).then((data) => data && ctx.decodeAudioData(data)).then((buffer) => { if (buffer) ready.set(name, { buffer, from: startOf(buffer, frames) }); }).catch(() => { /* silence */ });
  const all = Object.values(SOUNDS).flatMap(Object.entries);

  const sound = {
    // Asks for the files, once.
    load() {
      if (files.size || !wanted()) return;
      for (const [name] of all) files.set(name, get(new URL(`../../assets/sfx/${name}.m4a`, import.meta.url).href).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
      if (ctx) for (const [name, frames] of all) read(name, frames);
    },
    // To be called from every touch and key: a browser lets a page be heard only from there, and an iPhone takes that back after a call.
    touch() {
      if (broken || !wanted() || ctx?.state === 'running') return;
      if (!ctx) {
        try {
          ctx = new globalThis.AudioContext(); out = ctx.createGain(); out.connect(desk(ctx));
        } catch { broken = true; return; }
        if (files.size) for (const [name, frames] of all) read(name, frames);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => { /* at the next touch */ });
    },
    // The player has changed his mind: from his touch.
    follow() { if (out) out.gain.value = wanted() ? 1 : 0; sound.load(); sound.touch(); },
    // What happened in this tick.
    hear(state) {
      if (ctx?.state !== 'running' || !wanted()) return;
      for (const { id, rate, loose } of cuesOf(state)) {
        const names = Object.keys(SOUNDS[id]).filter((n) => ready.has(n)), fresh = names.filter((n) => n !== last.get(id)), from = fresh.length ? fresh : names; // never the same twice in a row
        if (!from.length) continue;
        const name = from[Math.floor(roll() * from.length)], { buffer, from: start } = ready.get(name), node = ctx.createBufferSource();
        node.buffer = buffer; node.playbackRate.value = rate * (loose ? 1 + LOOSE * (2 * roll() - 1) : 1);
        node.connect(out); node.start(0, start); last.set(id, name); heard.push(name); if (heard.length > 100) heard.shift();
      }
    },
    // for the tests, and to know what a browser does with the files: `late` are those with the silence of the encoder still in them
    get now() { return { state: ctx?.state ?? null, ready: [...ready.keys()], late: [...ready].filter(([, r]) => r.from > 0).map(([n]) => n), heard: [...heard] }; },
  };
  return sound;
}
