import { getChar } from '../data/roster.js';

// What the priest who announces the fights says, and when. Pure, as the cues: a line is { say, waits, last }. `say`: its pieces, one after the other, files of data/voices.js without their `prete_`;
// `waits`: it can be said when nobody is speaking; `last`: it is the K.O., and nothing is turned down under it.
const GO = 61;          // the tick of the intro in which the banner says BOTTE! (hud.js)
const TEN = 10 * 60;    // ticks left on the clock

// Before the fight, on the page that comes first.
export const meeting = ([a, b]) => ({ say: ['brothers', `name_${a}`, 'versus', `name_${b}`], waits: true });

// The end of the match. One player: it is said to him. None or two: it is said of the winner. A last round won without a scratch is said too.
function verdict({ result: { winner }, config: { cpu }, fighters }) {
  if (winner === null) return ['go'];
  const { charId, hp } = fighters[winner], men = [0, 1].filter((i) => !cpu[i]), clean = hp === getChar(charId).stats.hp ? ['perfect'] : [];
  return men.length === 1 ? [men[0] === winner ? 'you_win' : 'you_lose', ...clean] : ['has_won', `name_${charId}`, ...clean, 'go'];
}

export function lineOf(state) {
  const { phase, phaseTicks, events, wins, round, timer } = state, find = (type) => events.find((e) => e.type === type), end = find('roundEnd');
  if (find('round')) return { say: [wins[0] === 1 && wins[1] === 1 ? 'round_final' : `round_${round}`] };
  if (phase === 'intro' && phaseTicks === GO) return { say: ['fight'] };
  if (end) return end.winner === null ? { say: ['draw'] } : find('ko') ? { say: ['ko'], last: true } : null;
  if (phase === 'fight' && timer === TEN) return { say: ['warn_time'], waits: true };
  if (phase === 'finish' && phaseTicks === 0) return { say: ['finish'] };
  return find('matchEnd') ? { say: verdict(state), waits: true } : null;
}

// Every piece that may be asked for.
export const PIECES = ['brothers', 'versus', 'round_1', 'round_2', 'round_final', 'fight', 'warn_time', 'finish', 'ko', 'draw', 'you_win', 'you_lose', 'has_won', 'go', 'perfect'];
