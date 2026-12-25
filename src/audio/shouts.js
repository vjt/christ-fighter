import { getChar } from '../data/roster.js';
import { strikeOf } from '../sim/moves.js';
import { HEAVY } from './cues.js';

// What each of the two would say of what happens in a match. Pure, as the cues: whether he says it (`odds`), and what he was saying before, is for the player to know.
// A voice is { idx, what, move, odds }: `what` is a group of data/voices.js, `move` the special for `moves`.
const SOMETIMES = 1 / 3; // a cry at every quick blow would be a machine gun
const LOW = 0.3;         // of his health: under it the bar is red
const GOOD = 3;          // the blow of a combo that makes him proud

// Who may interrupt whom, in the same mouth: only what is worth more. `SPEAKS`: the rest is turned down while it lasts; not for a cry, and not for the last one either.
export const WORTH = { attackLight: 0, attackHeavy: 0, painLight: 1, painHeavy: 1, moves: 2, super: 3, strong: 3, hurt: 3, win: 3, ko: 4 };
export const SPEAKS = new Set(['moves', 'super', 'strong', 'hurt', 'win']);
export const CALLS = { sbrocco: ['sbrocco'] };
// The lines of one who fights, each with its files, by one name: those of a special are `moves <the special>`.
export const linesOf = ({ moves = {}, ...rest } = {}) => ({ ...rest, ...Object.fromEntries(Object.entries(moves).map(([move, files]) => [`moves ${move}`, files])) });

// A cry of the attack or of the pain, by how strong the blow is.
const cry = (idx, what, move) => (strikeOf(move).hitstop < HEAVY ? { idx, what: `${what}Light`, odds: SOMETIMES } : { idx, what: `${what}Heavy`, odds: 1 });
const moveOf = (state, idx, id) => getChar(state.fighters[idx].charId).moves[id];

const SAYS = {
  swing(e, state) {
    const move = moveOf(state, e.idx, e.move);
    if (move.kind === 'super' || move.still) return []; // the flash says it; who stands still is silent
    return [move.kind === 'special' ? { idx: e.idx, what: 'moves', move: e.move } : cry(e.idx, 'attack', move)];
  },
  carisma: (e) => [{ idx: e.idx, what: 'moves', move: 'sbrocco' }],
  superflash: (e) => [{ idx: e.idx, what: 'super' }],
  hit(e, state) {
    if (e.blocked || e.armored) return [];
    const f = state.fighters[e.defender], low = LOW * getChar(f.charId).stats.hp, fell = f.hp < low && f.hp + e.damage >= low;
    if (state.events.some((x) => x.type === 'ko' && x.loser === e.defender)) return []; // the last blow: nobody speaks until he falls
    return [fell ? { idx: e.defender, what: 'hurt' } : cry(e.defender, 'pain', moveOf(state, e.attacker, e.move)), ...(e.combo === GOOD ? [{ idx: e.attacker, what: 'strong' }] : [])];
  },
  fall: (e) => [{ idx: e.loser, what: 'ko' }], // when he flies, not with the blow (cues.js)
  matchEnd: (e, { result }) => (result.winner === null ? [] : [{ idx: result.winner, what: 'win' }]),
};

// The voices of a tick, no more than one each: the one that is worth most.
export function voicesOf(state) {
  const best = [null, null];
  for (const e of state.events) for (const v of SAYS[e.type]?.(e, state) ?? []) if (!best[v.idx] || WORTH[v.what] > WORTH[best[v.idx].what]) best[v.idx] = { move: null, odds: 1, ...v };
  return best.filter((v) => v && !state.fighters[v.idx].wood); // the dummy of the lessons has no voice
}
