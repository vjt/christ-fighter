import { getChar } from '../data/roster.js';
import { strikeOf } from '../sim/moves.js';
import { pressesOf } from '../sim/status.js';

// What is heard of what happens in a match. Pure: it does not know who plays it. A cue is { id, rate, loose }: `id` is a sound of data/sounds.js, `rate` how fast it goes (1: as it is),
// `loose`: it is heard many times in a fight, so it goes a little faster or slower each time. `or`: what is heard until `id` is here, for a sound that comes with its fighter.
export const HEAVY = 8; // ticks of hitstop: the quick blows of everybody are under it, the strong ones are not
const WHOOSH = 9.6; // ticks: how long that of a strong blow is in its file. It is as long as the start-up, and ends when the blow comes
const up = (n) => 2 ** (n / 12); // `n` half tones
const CLIMB = 8, STARS = 12; // how many quick blows of a chain go up, and how many stars
const DAYS = [1, 1.06, 1.12, 1.19]; // the tolls of the Resurrezione go up
const one = (id) => () => [{ id }];

const CUES = {
  // in a chain the quick blows go up by half a tone each, and the one that ends it is as it is made
  hit(e, state) {
    const light = e.force < HEAVY, clean = !e.blocked && !e.armored, n = clean ? (e.combo ?? 1) - 1 : 0;
    if (clean && getChar(state.fighters[e.attacker].charId).moves[e.move].prop === 'bell') return [{ id: 'hit_bell', or: 'hit_heavy' }];
    return [{ id: e.armored ? 'armor_hit' : `${e.blocked ? 'guard' : 'hit'}_${light ? 'light' : 'heavy'}`, rate: light && n > 0 ? up(Math.min(n, CLIMB - 1)) : 1, loose: !(n > 0) }];
  },
  swing(e, state) {
    const move = getChar(state.fighters[e.idx].charId).moves[e.move];
    return move.kind === 'super' || move.still || !(strikeOf(move).hitstop >= HEAVY) ? [] : [{ id: 'swing_heavy', rate: WHOOSH / (move.startup + (move.helper?.startup ?? 0)), loose: true }];
  },
  land: (e) => (e.thrown ? [{ id: 'body_fall' }] : []), // nothing for one who lands from a jump
  superflash: one('superflash'),
  ko: () => [], // the blow is heard, and that he is beaten when he falls (createEar)
  round: one('round_start'),
  matchEnd: one('match_end'),
  resurrection: (e) => [e.stage < DAYS.length ? { id: 'resurrection_day', or: 'round_start', rate: DAYS[e.stage] } : { id: 'resurrection', or: 'superflash' }],
  finishBeat: (e) => [{ id: e.ok ? 'finish_good' : 'finish_missed' }],
  fatality: one('fatality'),
  breaker: one('breaker'),
  roundEnd: () => [], // `ko` says it, or the clock
  // No sound of their own yet: something leaves his hands, the armor gives way, one is taken, he gets free, he is dizzy (createEar), his Trasfigurazione is done, he comes up from a chimney, there are three of him, there is one less, a cloud is gone, his Carisma is full, a second body comes out
  launch: () => [], armorBreak: () => [], held: () => [], letGo: () => [], dizzy: () => [], charged: () => [], comeUp: () => [], doubles: () => [], undouble: () => [], cleared: () => [], carisma: () => [], body: () => [],
};
// The sounds of the pages: the light goes to another button or another fighter, something is chosen, back, a fight begins.
export const PRESSES = ['menu_move', 'menu_pick', 'menu_back', 'menu_fight'];
// Every sound that may be asked for.
export const IDS = ['hit_light', 'hit_heavy', 'hit_bell', 'guard_light', 'guard_heavy', 'armor_hit', 'swing_heavy', 'body_fall', 'superflash', 'ko', 'round_start', 'match_end', 'resurrection_day', 'resurrection', 'finish_good', 'finish_missed', 'fatality', 'breaker', ...PRESSES];
export const EVENTS = Object.keys(CUES);
CUES.fall = one('ko');

// The cues of a tick, each sound once: two blows that land together, or two who fall together, are one sound.
export function cuesOf(state) {
  const all = new Map();
  for (const e of state.events) for (const cue of CUES[e.type]?.(e, state) ?? []) all.set(cue.id, { rate: 1, loose: false, ...cue });
  return [...all.values()];
}

// What no event says, but the clock of the match. To be shown every tick. It gives:
//   falls   an event for each who is beaten, { type: 'fall', loser }, when the stop of the last blow is over: with it the word of the K.O. is written (comic.js), and it is all said together
//   breath  from that blow until LONG ticks after the word: what plays under it is held back
//   dizzy   somebody sees the stars; `star`: the half tones of the one that he has just knocked off, or 0
const LONG = 40;
export function createEar() {
  let down = [], fell = 0, stars = 0;
  return (state) => {
    const hit = state.events.filter((e) => e.type === 'ko'), ko = state.phase === 'ko'; if (hit.length || !ko) down = hit.map((e) => e.loser);
    const falls = state.hitstop > 0 ? [] : down.map((loser) => ({ type: 'fall', loser })); if (falls.length) { down = []; fell = state.phaseTicks; }
    const f = state.phase === 'fight' ? state.fighters.find((x) => x.action === 'dizzy') : null, n = f ? pressesOf(f) : 0, star = n > stars ? Math.min(n, STARS) : 0; stars = n;
    return { falls, breath: ko && (down.length > 0 || state.phaseTicks - fell < LONG), dizzy: !!f, star };
  };
}
