import { HERALD, VOICES } from '../data/voices.js';
import { createEye, lineOf, meeting } from './herald.js';
import { SPEAKS, voicesOf, WORTH } from './shouts.js';

// Who speaks: the two who fight, and who announces them. It comes when somebody is about to (player.js): none of it is on the first page.
const GAP = 0.12; // seconds: between the pieces of a line of the announcer

// What it has of the player: `keep(into, dir, name, frames)` asks for a file, `pick`, `play`, `cut`, `roll` and `loosely` are his, `duck(end)` turns the rest down until then, `mouth()` is a new gain where voices go, `time()` the clock.
export function createSpeech({ keep, pick, play, cut, roll, loosely, duck, mouth, time }, voices = VOICES, herald = HERALD) {
  let cast = new Map(); // by character, for the two who fight: his voices that are here, by name
  let priest = null, pieces = null, coming = null; // the pieces of the announcer that are here; a promise that those who are to come have come; and the same for all the voices
  let uttered = null, eye = createEye(); // his last line of this match; who looks at it for him
  const speaking = [null, null, null], said = []; // by fighter, and the announcer: { what, speaks, end, nodes, volume }
  const remember = (what) => { said.push(what); if (said.length > 100) said.shift(); };
  const lower = () => duck(Math.max(...speaking.map((v) => (v?.speaks ? v.end : 0)))); // until the last of them is done

  // One voice at a time for each: what is worth more interrupts him, the rest is not said.
  function say({ idx, what, move, odds }, state) {
    const id = state.fighters[idx].charId, group = what === 'moves' ? voices[id]?.moves?.[move] : voices[id]?.[what], now = time(), on = speaking[idx]?.end > now ? speaking[idx] : null, speaks = SPEAKS.has(what);
    if (!group || (on && WORTH[on.what] >= WORTH[what]) || (odds < 1 && roll() >= odds)) return;
    const voice = pick(`${id} ${what} ${move}`, Object.keys(group), cast.get(id) ?? new Map()); if (!voice) return;
    if (on) cut(on);
    const own = mouth(), rate = speaks ? 1 : loosely(), nodes = [play(voice, own, rate)]; speaking[idx] = { what, speaks, nodes, volume: own, end: now + (voice.buffer.duration - voice.from) / rate };
    if (on || speaks) lower();
    remember(`${id} ${voice.name}`);
  }
  // The announcer has a mouth of his own, and his new line cuts the one before. A line with a piece missing is not said.
  function tell({ say: names, waits, last }) {
    const line = names.map((n) => priest?.get(`prete_${n}`)); if (!line.every(Boolean)) return;
    const now = time(), own = mouth(); if (speaking[2]?.end > now) cut(speaking[2]);
    let at = waits ? Math.max(now, ...speaking.slice(0, 2).map((v) => (v?.speaks ? v.end : 0))) : now;
    const nodes = line.map((one) => { const node = play(one, own, 1, at); at += one.buffer.duration - one.from + GAP; return node; });
    speaking[2] = { what: 'line', speaks: !last, nodes, volume: own, end: at - GAP }; lower(); remember(`prete ${names.join(' ')}`);
  }

  return {
    // The voices of the announcer, once, and of these two: what is not here is asked for, and those of who does not fight any more are let go.
    gather(chars) {
      if (!priest) { priest = new Map(); pieces = Promise.all(Object.entries(herald).map(([name, frames]) => keep(priest, 'voices/prete', name, frames))); }
      const ids = [...new Set(chars)].filter((id) => voices[id]), before = cast, all = [coming, pieces];
      cast = new Map(ids.map((id) => [id, before.get(id) ?? new Map()]));
      for (const id of ids) if (!before.has(id)) {
        const into = cast.get(id), { moves = {}, ...rest } = voices[id];
        for (const [name, frames] of new Map([...Object.values(rest), ...Object.values(moves)].flatMap(Object.entries))) all.push(keep(into, `voices/${id}`, name, frames)); // one file may be good for two things
      }
      coming = Promise.all(all); return coming;
    },
    // Who is about to fight, as soon as the announcer is here: unless it is too late (`still`).
    async greet(chars, still) { await pieces; if (still()) tell(meeting(chars)); },
    begin() { uttered = null; eye = createEye(); },
    hear(state) {
      for (const v of voicesOf(state)) say(v, state);
      const now = time(), due = lineOf(state), line = eye(state, due || speaking.some((v) => v?.speaks && v.end > now)) ?? due, words = line?.say.join();
      if (line && words !== uttered) { uttered = words; tell(line); } // the clock may stand still for some ticks
    },
    hush() { speaking.fill(null); },
    get now() { return { voices: [...cast, ['prete', priest ?? new Map()]].flatMap(([id, all]) => [...all.keys()].map((n) => `${id} ${n}`)), said: [...said] }; },
  };
}
