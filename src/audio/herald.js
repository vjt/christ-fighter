import { reachOf } from '../ai/cpu.js';
import { getChar } from '../data/roster.js';
import { RULES } from '../sim/constants.js';

// What the priest who announces the fights says, and when. Pure, as the cues: a line is { say, waits, last }. `say`: its pieces, one after the other, files of data/voices.js without their `prete_`;
// `waits`: it can be said when nobody is speaking; `last`: it is the K.O., and nothing is turned down under it.
const GO = 61;          // the tick of the intro in which the banner says BOTTE! (hud.js)
const TEN = 10 * 60;    // ticks left on the clock
const QUIET = 10 * 60, RUNS = 3 * 60; // ticks of the clock: without a blow, and walking back from who is too far to strike

// Before the fight, on the page that comes first.
export const meeting = ([a, b]) => ({ say: ['brothers', `name_${a}`, 'versus', `name_${b}`], waits: true });

// The end of the match. One player: it is said to him. None or two: it is said of the winner. A last round won without a scratch is said too: between two people in place of the leave he takes.
function verdict({ result: { winner }, config: { cpu }, fighters }) {
  if (winner === null) return ['go'];
  const { charId, hp } = fighters[winner], men = [0, 1].filter((i) => !cpu[i]), clean = hp === getChar(charId).stats.hp;
  return men.length === 1 ? [men[0] === winner ? 'you_win' : 'you_lose', ...(clean ? ['perfect'] : [])] : ['has_won', `name_${charId}`, clean ? 'perfect' : 'go'];
}

export function lineOf(state) {
  const { phase, phaseTicks, events, wins, round, timer } = state, find = (type) => events.find((e) => e.type === type), end = find('roundEnd');
  if (find('round')) return { say: [wins[0] === 1 && wins[1] === 1 ? 'round_final' : `round_${round}`] };
  if (phase === 'intro' && phaseTicks === GO) return { say: ['fight'] };
  if (find('fall')) return state.roundWinner === null ? { say: ['draw'] } : { say: ['ko'], last: true }; // with the word, not with the blow (cues.js)
  if (end && !find('ko')) return end.winner === null ? { say: ['draw'] } : null;
  if (phase === 'fight' && timer === TEN) return { say: ['warn_time'], waits: true };
  if (phase === 'finish' && phaseTicks === 0) return { say: ['finish'] };
  return find('matchEnd') ? { say: verdict(state), waits: true } : null;
}

// What he says to who does not fight, each once a round: that nobody has struck for a while, and that a person is running away; a computer that walks back gives room. Never over somebody (`busy`), nor
// when the time is nearly over. To be shown every tick of a match: if it misses some it begins to count again.
export function createEye() {
  let since = 0, clock = 0, back = [0, 0]; const said = new Set();
  return ({ phase, timer, events, fighters, config: { cpu } }, busy) => {
    if (events.some((e) => e.type === 'round')) said.clear();
    if (phase !== 'fight' || events.some((e) => e.type === 'hit')) since = timer;
    if (timer === clock) return null;
    if (clock - timer !== 1) { since = timer; back = [0, 0]; }
    clock = timer; back = fighters.map((f, i) => (phase === 'fight' && !cpu[i] && f.action === 'walkB' && Math.abs(f.x - fighters[1 - i].x) > reachOf(fighters[1 - i], f) ? back[i] + 1 : 0));
    const [, what] = [[since - timer >= QUIET, 'warn_idle'], [Math.max(...back) >= RUNS, 'warn_run']].find(([due, w]) => due && !said.has(w)) ?? []; if (!what || busy || timer <= TEN) return null;
    said.add(what); return { say: [what] };
  };
}

// Every piece that may be asked for. A round that nobody wins makes one more, up to the most there can be.
export const PIECES = ['brothers', 'versus', ...Array.from({ length: RULES.MAX_ROUNDS }, (_, i) => `round_${i + 1}`), 'round_final', 'fight', 'warn_time', 'warn_idle', 'warn_run', 'finish', 'ko', 'draw', 'you_win', 'you_lose', 'has_won', 'go', 'perfect'];
