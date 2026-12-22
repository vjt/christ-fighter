import { forceOf } from '../sim/moves.js';

// What is heard of what happens in a match. Pure: it does not know who plays it. A cue is { id, rate, loose }: `id` is a sound of data/sounds.js, `rate` how fast it goes (1: as it is),
// `loose`: it is heard many times in a fight, so it goes a little faster or slower each time.
export const HEAVY = 8; // ticks of hitstop: the quick blows of everybody are under it, the strong ones are not
const DAYS = [1, 1.06, 1.12, 1.19]; // the tolls of the Resurrezione go up
const one = (id) => () => [{ id }];

const CUES = {
  hit: (e, state) => [{ id: e.armored ? 'armor_hit' : `${e.blocked ? 'guard' : 'hit'}_${forceOf(e, state) < HEAVY ? 'light' : 'heavy'}`, loose: true }],
  superflash: one('superflash'),
  ko: one('ko'),
  round: one('round_start'),
  matchEnd: one('match_end'),
  resurrection: (e) => [e.stage < DAYS.length ? { id: 'resurrection_day', rate: DAYS[e.stage] } : { id: 'resurrection' }],
  finishBeat: (e) => [{ id: e.ok ? 'finish_good' : 'finish_missed' }],
  fatality: one('fatality'),
  breaker: one('breaker'),
  roundEnd: () => [], // `ko` says it, or the clock
  // No sound of their own yet: a move starts (`idx`, `move`), something leaves his hands, somebody lands or is thrown on the floor, the armor gives way, one is taken, he gets free, he is dizzy, his Trasfigurazione is done, he comes up from a chimney, there are three of him, there is one less
  swing: () => [], launch: () => [], land: () => [], armorBreak: () => [], held: () => [], letGo: () => [], dizzy: () => [], charged: () => [], comeUp: () => [], doubles: () => [], undouble: () => [],
};
// The sounds of the pages: the light goes to another button or another fighter, something is chosen, back, a fight begins.
export const PRESSES = ['menu_move', 'menu_pick', 'menu_back', 'menu_fight'];
// Every sound that may be asked for.
export const IDS = ['hit_light', 'hit_heavy', 'guard_light', 'guard_heavy', 'armor_hit', 'superflash', 'ko', 'round_start', 'match_end', 'resurrection_day', 'resurrection', 'finish_good', 'finish_missed', 'fatality', 'breaker', ...PRESSES];
export const EVENTS = Object.keys(CUES);

// The cues of a tick, each sound once: two blows that land together, or two who fall together, are one sound.
export function cuesOf(state) {
  const all = new Map();
  for (const e of state.events) for (const cue of CUES[e.type]?.(e, state) ?? []) all.set(cue.id, { rate: 1, loose: false, ...cue });
  return [...all.values()];
}
