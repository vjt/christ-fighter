import { getChar } from '../data/roster.js';
import { RULES } from './constants.js';

// What a fighter carries with him for a while, and what each of these does. How long it still lasts, in ticks, is in `f.status` under the same name; 0: he has it not.
//   every, damage   so much health is gone every so many ticks
//   deals           per cent of the damage of his blows
//   untilBlow       it has no time: it goes with the first blow that lands on somebody, of his or on him
export const STATUS = { poison: { every: 6, damage: 1 }, charged: { deals: 150, untilBlow: true } };
const ALL = Object.entries(STATUS);

export const noStatus = () => Object.fromEntries(ALL.map(([id]) => [id, 0]));

// A new dose restarts the clock, it does not add to the old one.
export function setStatus(f, { id, ticks }) { f.status[id] = ticks; }

// A blow has landed that nobody has guarded: what lasts until then is over. After all the blows of a tick, so that two who strike together are treated alike.
export function endByBlow(f) { for (const [id, { untilBlow }] of ALL) if (untilBlow) f.status[id] = 0; }

// What his blows do with all that he carries, in per cent.
export const dealsOf = (f) => ALL.reduce((pct, [id, { deals = 100 }]) => (f.status[id] > 0 ? (pct * deals) / 100 : pct), 100);

// He has taken too much in too short a time. It becomes less by itself, but not while the blows go on.
// How often who is dizzy has pressed something: the rest is time that went by.
export const pressesOf = (f) => Math.floor((RULES.DIZZY_TICKS - f.stun - f.actionTick) / RULES.DIZZY_PRESS);
export const isShaken = (f) => !f.dazed && f.shock * 100 >= getChar(f.charId).stats.hp * RULES.DIZZY_PCT;
function fade(f) { if (f.shock > 0 && f.comboHits === 0) f.shock -= 1; }

// On the ticks the timer counts. None of them takes the last point, and who is beaten has none.
export function tickStatus(state) {
  state.fighters.forEach(fade);
  for (const f of state.fighters) for (const [id, { every, damage, untilBlow }] of ALL) {
    if (f.status[id] === 0) continue;
    if (f.hp === 0) { f.status[id] = 0; continue; }
    if (untilBlow) continue;
    f.status[id] -= 1;
    if (every && f.status[id] % every === 0 && f.hp > 1) f.hp -= damage;
  }
}
