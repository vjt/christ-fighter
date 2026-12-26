import { getChar } from '../../data/roster.js';
import resurrezione from './resurrezione.js';
import pacco from './pacco.js';
import testardo from './testardo.js';
import sbrocco from './sbrocco.js';
import panza from './panza.js';
import gatti from './gatti.js';
import stimmate from './stimmate.js';

const CARISMI = { resurrezione, pacco, testardo, sbrocco, panza, gatti, stimmate };

// Calls a Carisma hook of the fighter's character; undefined if it has no such hook.
export function callCarisma(state, f, hook, ...args) {
  const c = CARISMI[getChar(f.charId).carisma.id];
  const fn = c && c[hook];
  return fn ? fn(state, f, ...args) : undefined;
}

// What of his Carisma fills up, for who shows it, or null: { full, now }, and `lit` while it is on.
export const gaugeOf = (state, f) => callCarisma(state, f, 'gauge') ?? null;

// `init` takes only the fighter, it runs before there is a state.
export function initCarisma(f) {
  const c = CARISMI[getChar(f.charId).carisma.id];
  if (c && c.init) c.init(f);
}
