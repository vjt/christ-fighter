import { HERALD, VOICES } from '../data/voices.js';
import { createEye, lineOf, meeting, PIECES } from './herald.js';
import { linesOf, SPEAKS, voicesOf, WORTH } from './shouts.js';

// Who speaks: the two who fight, and who announces them. It comes when somebody is about to (player.js): of all this the first page has only the names of the files, in the list that a deploy writes (data/stored.js).
const GAP = 0.12; // seconds: between the pieces of a line of the announcer

// `table()`: a promise of the voices that are not in the repository and only the site has (tools/voices.mjs --real), or of null if it did not come; without it there are none: { id: { line: { file: frames } } }, with some of
// the lines (linesOf) of some of them. They are heard in the place of the made ones, which are asked for only if of a line none of them came: whoever has a line is never silent for them.
// What it has of the player: `keep(into, dir, name, frames)` asks for a file, `pick`, `play`, `cut`, `roll` and `loosely` are his, `duck(end)` turns the rest down until then, `mouth()` is a new gain where voices go, `time()` the clock.
export function createSpeech({ keep, pick, play, cut, roll, loosely, duck, mouth, time, table = null }, voices = VOICES, herald = HERALD) {
  // Of one who speaks, by name: his voices that are here, and a promise for each of those that are on their way.
  const newcomer = () => ({ here: new Map(), coming: new Map() }), priest = newcomer(); // the announcer
  let cast = new Map(); // by character: the two who fight, each with his name as the announcer says it
  let real = {}, known = !table, learning = null; // the lines of `table`; whether they are here, or there are none; the promise of them
  let uttered = null, eye = createEye(); // his last line of this match; who looks at it for him
  const speaking = [null, null, null], said = []; // by fighter, and the announcer: { what, speaks, end, nodes, volume }
  const remember = (what) => { said.push(what); if (said.length > 100) said.shift(); };
  const lower = () => duck(Math.max(...speaking.map((v) => (v?.speaks ? v.end : 0)))); // until the last of them is done

  // Asks for the files that are not here and not on their way. A promise that these have come, or will not.
  function ask({ here, coming }, dir, files) {
    for (const [name, frames] of files) if (!here.has(name) && !coming.has(name)) { // one file may be good for two things
      const one = keep(here, dir, name, frames).then(() => { if (coming.get(name) === one) coming.delete(name); }); coming.set(name, one);
    }
    return Promise.all(files.map(([name]) => coming.get(name)));
  }
  // The voices of one who fights, line by line.
  const bring = (id, him) => Promise.all(Object.entries(linesOf(voices[id])).map(([line, files]) => {
    const made = () => ask(him, `voices/${id}`, Object.entries(files)), own = real[id]?.[line]; if (!own) return made();
    return ask(him, '..', Object.entries(own)).then(() => (cast.get(id) !== him || Object.keys(own).some((name) => him.here.has(name)) ? null : made()));
  }));
  const learn = () => (learning ??= table().then((all) => { if (all) { real = all; known = true; } else learning = null; })); // what did not come is asked for again the next time
  // The files of these pieces of the announcer, as `ask` wants them.
  const files = (pieces) => pieces.map((n) => [`prete_${n}`, herald[`prete_${n}`]]).filter(([, frames]) => frames);
  // One piece of his, where it is `here` or `coming`: a name is with the voices of who has it.
  const piece = (n, where) => [priest, ...cast.values()].map((one) => one[where].get(`prete_${n}`)).find(Boolean);
  // One voice at a time for each: what is worth more interrupts him, the rest is not said.
  function say({ idx, what, move, odds }, state) {
    const id = state.fighters[idx].charId, line = what === 'moves' ? `moves ${move}` : what, group = linesOf(voices[id])[line], now = time(), on = speaking[idx]?.end > now ? speaking[idx] : null, speaks = SPEAKS.has(what);
    if (!group || (on && WORTH[on.what] >= WORTH[what]) || (odds < 1 && roll() >= odds)) return;
    const one = (files) => pick(`${id} ${what} ${move}`, Object.keys(files), cast.get(id)?.here ?? new Map()), voice = one(real[id]?.[line] ?? {}) ?? one(group); if (!voice) return;
    if (on) cut(on);
    const own = mouth(), rate = speaks ? 1 : loosely(), nodes = [play(voice, own, rate)]; speaking[idx] = { what, speaks, nodes, volume: own, end: now + (voice.buffer.duration - voice.from) / rate };
    if (on || speaks) lower();
    remember(`${id} ${voice.name}`);
  }
  // The announcer has a mouth of his own, and his new line cuts the one before. A line with a piece missing is not said.
  function tell({ say: names, waits, last }) {
    const line = names.map((n) => piece(n, 'here')); if (!line.every(Boolean)) return;
    const now = time(), own = mouth(); if (speaking[2]?.end > now) cut(speaking[2]);
    let at = waits ? Math.max(now, ...speaking.slice(0, 2).map((v) => (v?.speaks ? v.end : 0))) : now;
    const nodes = line.map((one) => { const node = play(one, own, 1, at); at += one.buffer.duration - one.from + GAP; return node; });
    speaking[2] = { what: 'line', speaks: !last, nodes, volume: own, end: at - GAP }; lower(); remember(`prete ${names.join(' ')}`);
  }

  return {
    // The names of these two, the rest of what the announcer says, and their voices: what is not here is asked for, and that of who does not fight any more is let go, his name with it. A promise that all of it has come.
    gather(chars) {
      const two = new Map([...new Set(chars)].map((id) => [id, cast.get(id) ?? newcomer()])); cast = two;
      const names = [...two].map(([id, him]) => ask(him, 'voices/prete', files([`name_${id}`]))), rest = ask(priest, 'voices/prete', files(PIECES));
      const theirs = () => Promise.all([...two].filter(([id, him]) => cast.get(id) === him).map(([id, him]) => bring(id, him))); // others may have come meanwhile
      return Promise.all([...names, rest, known ? theirs() : learn().then(theirs)]);
    },
    // The match is over, or left. What of it has not come yet nobody waits for any more: at the next one it is asked for again.
    leave() { for (const { coming } of [priest, ...cast.values()]) coming.clear(); },
    // Who is about to fight, as soon as the words for it are here: unless it is too late (`still`).
    async greet(chars, still) { const line = meeting(chars); await Promise.all(line.say.map((n) => piece(n, 'coming'))); if (still()) tell(line); },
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
