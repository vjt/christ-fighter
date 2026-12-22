import { HERALD, VOICES } from '../data/voices.js';
import { createEye, lineOf, meeting } from './herald.js';
import { SPEAKS, voicesOf, WORTH } from './shouts.js';

// Who speaks: the two who fight, and who announces them. It comes when somebody is about to (player.js): of all this the first page has only the names of the files, in the list that a deploy writes (data/stored.js).
const GAP = 0.12; // seconds: between the pieces of a line of the announcer

// What it has of the player: `keep(into, dir, name, frames)` asks for a file, `pick`, `play`, `cut`, `roll` and `loosely` are his, `duck(end)` turns the rest down until then, `mouth()` is a new gain where voices go, `time()` the clock.
export function createSpeech({ keep, pick, play, cut, roll, loosely, duck, mouth, time }, voices = VOICES, herald = HERALD) {
  // Of one who speaks, by name: his voices that are here, and a promise for each of those that are on their way.
  const newcomer = () => ({ here: new Map(), coming: new Map() }), priest = newcomer(); // the announcer
  let cast = new Map(); // by character: the two who fight
  let uttered = null, eye = createEye(); // his last line of this match; who looks at it for him
  const speaking = [null, null, null], said = []; // by fighter, and the announcer: { what, speaks, end, nodes, volume }
  const remember = (what) => { said.push(what); if (said.length > 100) said.shift(); };
  const lower = () => duck(Math.max(...speaking.map((v) => (v?.speaks ? v.end : 0)))); // until the last of them is done

  // Asks for the files that are not here and not on their way. A promise that all of them have come, or will not.
  function ask({ here, coming }, dir, files) {
    for (const [name, frames] of files) if (!here.has(name) && !coming.has(name)) { // one file may be good for two things
      const one = keep(here, dir, name, frames).then(() => { if (coming.get(name) === one) coming.delete(name); }); coming.set(name, one);
    }
    return Promise.all(coming.values());
  }
  // One voice at a time for each: what is worth more interrupts him, the rest is not said.
  function say({ idx, what, move, odds }, state) {
    const id = state.fighters[idx].charId, group = what === 'moves' ? voices[id]?.moves?.[move] : voices[id]?.[what], now = time(), on = speaking[idx]?.end > now ? speaking[idx] : null, speaks = SPEAKS.has(what);
    if (!group || (on && WORTH[on.what] >= WORTH[what]) || (odds < 1 && roll() >= odds)) return;
    const voice = pick(`${id} ${what} ${move}`, Object.keys(group), cast.get(id)?.here ?? new Map()); if (!voice) return;
    if (on) cut(on);
    const own = mouth(), rate = speaks ? 1 : loosely(), nodes = [play(voice, own, rate)]; speaking[idx] = { what, speaks, nodes, volume: own, end: now + (voice.buffer.duration - voice.from) / rate };
    if (on || speaks) lower();
    remember(`${id} ${voice.name}`);
  }
  // The announcer has a mouth of his own, and his new line cuts the one before. A line with a piece missing is not said.
  function tell({ say: names, waits, last }) {
    const line = names.map((n) => priest.here.get(`prete_${n}`)); if (!line.every(Boolean)) return;
    const now = time(), own = mouth(); if (speaking[2]?.end > now) cut(speaking[2]);
    let at = waits ? Math.max(now, ...speaking.slice(0, 2).map((v) => (v?.speaks ? v.end : 0))) : now;
    const nodes = line.map((one) => { const node = play(one, own, 1, at); at += one.buffer.duration - one.from + GAP; return node; });
    speaking[2] = { what: 'line', speaks: !last, nodes, volume: own, end: at - GAP }; lower(); remember(`prete ${names.join(' ')}`);
  }

  return {
    // The voices of the announcer, and of these two: what is not here is asked for, and those of who does not fight any more are let go. A promise that they have come.
    gather(chars) {
      const ids = [...new Set(chars)].filter((id) => voices[id]); cast = new Map(ids.map((id) => [id, cast.get(id) ?? newcomer()]));
      return Promise.all([ask(priest, 'voices/prete', Object.entries(herald)), ...ids.map((id) => {
        const { moves = {}, ...rest } = voices[id]; return ask(cast.get(id), `voices/${id}`, [...Object.values(rest), ...Object.values(moves)].flatMap(Object.entries));
      })]);
    },
    // The match is over, or left. What of it has not come yet nobody waits for any more: at the next one it is asked for again.
    leave() { for (const { coming } of [priest, ...cast.values()]) coming.clear(); },
    // Who is about to fight, as soon as the words for it are here: unless it is too late (`still`).
    async greet(chars, still) { const line = meeting(chars); await Promise.all(line.say.map((n) => priest.coming.get(`prete_${n}`))); if (still()) tell(line); },
    begin() { uttered = null; eye = createEye(); },
    hear(state) {
      for (const v of voicesOf(state)) say(v, state);
      const now = time(), due = lineOf(state), line = eye(state, due || speaking.some((v) => v?.speaks && v.end > now)) ?? due, words = line?.say.join();
      if (line && words !== uttered) { uttered = words; tell(line); } // the clock may stand still for some ticks
    },
    // The last blow: who is speaking is held back, and for him nothing is turned down any more.
    hold(much, soon) { for (const v of speaking) if (v?.end > time()) { v.volume.gain.setTargetAtTime(much, time(), soon); v.speaks = false; } lower(); },
    // Who is speaking stops, and the rest is no longer turned down. `end`: how one of them does, by himself at once.
    hush(end = ({ nodes }) => { for (const node of nodes) node.stop(); }) { const all = speaking.filter(Boolean); if (!all.length) return; all.forEach(end); speaking.fill(null); duck(0); },
    get now() { return { voices: [...cast, ['prete', priest]].flatMap(([id, { here }]) => [...here.keys()].map((n) => `${id} ${n}`)), said: [...said] }; },
  };
}
