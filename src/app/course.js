import { getChar } from '../data/roster.js';
import { LESSONS, WORDS } from '../data/lessons.js';
import { IN, RULES } from '../sim/constants.js';
import { initCarisma } from '../sim/carismi/index.js';
import { backBit, forwardBit } from '../sim/fighter.js';
import { startRound } from '../sim/match.js';
import { isFallen } from '../sim/moves.js';

// CATECHISMO, without its page (lessons.js): what each lesson sets, what the dummy presses, and how one sees that a thing was done. All of it from outside the match: before every tick `play` looks at what
// the last one has left, the events and the two fighters, never at what is pressed.
export const TIMES = 3;          // done right so often, one goes on
const STEPS = 15, KNEELS = 10;   // ticks: less than that is a tap
const PRAISE = 100;              // ticks from the last time to the next lesson: the priest is read
const FIRST = 90, REST = 50;     // ticks before the dummy strikes, and from one blow of its to the next
const ROOM = 12;                 // units between the two when it strikes
const SAID = 31;                 // the tick of a fight in which the word that begins it is gone (render/hud.js)

const UP = new Set(['idle', 'walkF', 'walkB']);
// He has come to tick `n` of this in this very tick: while everything stands still for a blow it is not another time.
const reached = ({ me, was }, action, n) => me.action === action && me.actionTick >= n && !(was.action === action && was.tick >= n);
// The blows of his that touched it, by their moves: 1 if one of them is what is asked for, -1 if they are all something else, 0 if there is none.
function struck({ me, events }, wanted) {
  const all = events.filter((e) => e.type === 'hit' && e.attacker === me.idx).map((e) => wanted(getChar(me.charId).moves[e.move], e));
  return all.length ? (all.some(Boolean) ? 1 : -1) : 0;
}
const limb = (low) => (look) => struck(look, (m, e) => !e.blocked && m.kind === 'normal' && !m.air && (m.height === 'low') === low);

// By the id of a lesson. `look`: { state, me, him }, and for `saw` { events, was, up, asked } too, for `dummy` { since }.
//   saw(look)    of the tick that has just gone by: 1, it was done; -1, something was done in its place; 0
//   asks(char)   the things that are asked for, one after the other, each TIMES; if there is more than the one thing
//   set(look)    what the state needs, before every tick
//   dummy(look)  what the dummy presses; if it does anything
//   own          it is another one for every fighter
const LESSON = {
  walk: { saw: (look) => +(reached(look, 'walkF', STEPS) || reached(look, 'walkB', STEPS)) },
  jump: { saw: ({ me, was }) => +(me.action === 'jump' && was.action === 'jumpsquat') },
  crouch: { saw: (look) => +(look.up && reached(look, 'crouch', KNEELS)) },
  guard: {
    saw({ events, me }) { const all = events.filter((e) => e.type === 'hit' && e.defender === me.idx); return all.length ? (all.some((e) => e.blocked) ? 1 : -1) : 0; },
    dummy({ state, me, him, since }) {
      if (state.tick < since || him.action === 'attack' || isFallen(me)) return 0;
      const near = (getChar(me.charId).stats.w + getChar(him.charId).stats.w) / 2 + ROOM;
      return Math.abs(me.x - him.x) > near ? forwardBit(him) : IN.HEAVY;
    },
  },
  punch: { saw: limb(false) },
  kick: { saw: limb(true) },
  throw: { saw: (look) => struck(look, (m) => m.kind === 'throw'), dummy: ({ state, him }) => IN.DOWN | backBit(state, him) }, // it guards, and does not walk
  special: {
    own: true, asks: ({ commands: { special } }) => Object.keys(special),
    saw({ events, me, asked }) { // two of them strike nobody: it is enough that it comes out
      const { commands: { special } } = getChar(me.charId), did = events.find((e) => e.type === 'swing' && e.idx === me.idx && Object.values(special).includes(e.move));
      return did ? (did.move === special[asked] ? 1 : -1) : 0;
    },
    set({ me }) { if (me.action !== 'attack') initCarisma(me); }, // the cat of Margherita is back at once, or what is asked for could not come out; and it strikes nobody by itself
  },
  super: { own: true, saw: ({ events, me }) => +events.some((e) => e.type === 'superflash' && e.idx === me.idx), set: faith },
  fatality: {
    own: true, saw: ({ events }) => (events.some((e) => e.type === 'fatality') ? 1 : events.some((e) => e.type === 'finishBeat' && !e.ok) ? -1 : 0),
    set({ state, him }) { state.wins = [1, 0]; if (state.phase === 'fight' && him.hp > 0) him.hp = 1; }, // whatever lands wins the match
  },
  free: { saw: () => 0, set: faith },
};
function faith({ me }) { if (me.action !== 'attack') me.meter = RULES.METER_MAX; }

// How the lesson is written down once it is learned: some are of one fighter.
export const markOf = (id, char) => (LESSON[id].own ? `${id}:${char}` : id);

// When a round that is over begins again: what one has just seen is seen to its end, and the match never gets to its own.
const LASTS = { ko: RULES.KO_TICKS, fatality: RULES.FATALITY_TICKS, finishFail: RULES.FINISH_FAIL_TICKS };
// Both in their places, in the middle of a fight, with none of the words that begin one. Another `round` is a cut for who draws it.
function anew(state) {
  startRound(state);
  Object.assign(state, { phase: 'fight', phaseTicks: SAID, round: state.round === 1 ? 2 : 1, finish: null, result: null });
}

// The lessons `todo`, by their ids, of a match that has just been made, and free practice after them. `learned(id)`: called when one is done.
export function createCourse(state, todo, learned = () => {}) {
  const [me, him] = state.fighters, char = getChar(me.charId), ids = [...todo, 'free'];
  let at = 0, part = 0, count = 0, times = 0, praise = 0; // `part`: which of the things that are asked for; `count`: how often it was done; `times`: how often any of them was; `praise`: ticks left of it
  let since = FIRST, up = true, was = { action: 'idle', tick: 0 }, said = { say: 'says', i: 0 }, turn = 0, cut = false; // `since`: the tick from which the dummy may strike; `up`: he has been on his feet since the last time
  const lesson = () => LESSON[ids[at]], asks = () => lesson().asks?.(char) ?? [null];
  him.wood = WORDS.dummy; anew(state);
  function next() {
    at = Math.min(at + 1, ids.length - 1); part = count = times = praise = 0; since = state.tick + FIRST; said = { say: 'says', i: 0 }; turn += 1;
  }
  function judge(look) {
    const right = praise ? 0 : lesson().saw(look); if (!right) return;
    turn += 1;
    if (right < 0) { said = { say: 'bad', i: said.i + 1, did: look.events.find((e) => e.type === 'swing' && e.idx === me.idx)?.move }; return; }
    said = { say: 'good', i: times }; times += 1; count += 1; up = false;
    if (count < TIMES) return;
    if (part + 1 < asks().length) { part += 1; count = 0; } else { praise = PRAISE; learned(ids[at]); }
  }
  return {
    // Before every tick: gives what the dummy presses in it.
    play() {
      judge({ state, me, him, was, up, events: state.events, asked: asks()[part] }); was = { action: me.action, tick: me.actionTick };
      if (UP.has(me.action)) up = true;
      if (him.action === 'attack') since = state.tick + REST;
      if (praise && state.phase === 'fight' && !(praise -= 1)) next();
      const lasts = state.phase === 'ko' && ids[at] === 'fatality' ? Infinity : LASTS[state.phase]; // that K.O. goes on to the finisher
      if (state.phase !== 'fight' && (cut || state.phaseTicks >= lasts - 1)) anew(state);
      cut = false;
      // Nothing of this is a match: the clock is full, nobody sees stars, and a wound is gone with the combo.
      state.timer = RULES.ROUND_TICKS; state.wins = [0, 0];
      for (const f of state.fighters) { f.shock = 0; if (!f.comboHits && f.hp > 0) f.hp = getChar(f.charId).stats.hp; }
      lesson().set?.({ state, me, him });
      return (state.phase === 'fight' && lesson().dummy?.({ state, me, him, since })) || 0;
    },
    // On to the next one, whatever is going on.
    skip() { next(); cut = true; },
    // What is to be read now. `turn`: another number when any of it is another; `say` and `i`: which of the words of the lesson, `did`: the move that he did in place of the one asked for;
    // `move`: the one asked for, by its id.
    get now() {
      const id = ids[at], ask = asks()[part], { commands } = char;
      return {
        turn, id, count, part, parts: asks().length, ask, ...said, words: LESSONS.find((l) => l.id === id) ?? WORDS.free,
        move: ask ? commands.special[ask] : id === 'super' ? commands.super : null,
      };
    },
  };
}
