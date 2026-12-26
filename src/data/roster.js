import babbo from './characters/babbo.js';
import gesu from './characters/gesu.js';
import giuseppe from './characters/giuseppe.js';
import asinello from './characters/asinello.js';
import bue from './characters/bue.js';
import madonna from './characters/madonna.js';
import germano from './characters/germano.js';
import mario from './characters/mario.js';
import margherita from './characters/margherita.js';
import padrepio from './characters/padrepio.js';
import { GLORY } from './glory.js';
import { throwOf } from './throw.js';

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
}

const withAll = (c) => ({ ...c, moves: { ...c.moves, throw: throwOf(c.stats.w, c.hold), glory: { ...GLORY, pose: c.wins ?? GLORY.pose } } }); // the moves that everybody has

// Every fighter; ROSTER_ORDER is who the player can meet.
export const ROSTER = deepFreeze(Object.fromEntries(Object.entries({ babbo, gesu, giuseppe, asinello, bue, madonna, germano, mario, margherita, padrepio }).map(([id, c]) => [id, withAll(c)])));
export const ROSTER_ORDER = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna', 'germano', 'mario', 'margherita', 'padrepio'];
// Scala Santa: from who loses most to a person to who loses least, as measured on PARROCO (docs/balance.md). Who comes new and is level there
// with another goes after him if he is harder on INQUISITORE; who has a place keeps it. Who is not in ROSTER_ORDER yet is not on it.
export const LADDER_ORDER = ['asinello', 'gesu', 'babbo', 'giuseppe', 'mario', 'bue', 'madonna', 'germano', 'margherita', 'padrepio'];
export const ladderOf = (id) => LADDER_ORDER.filter((c) => c !== id && ROSTER_ORDER.includes(c));

export function getChar(id) {
  const c = ROSTER[id];
  if (!c) throw new Error(`unknown character: ${id}`);
  return c;
}
