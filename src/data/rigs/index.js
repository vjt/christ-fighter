import { HUMANOID } from './humanoid.js';
import { SERPENT } from './serpent.js';

// Every skeleton. A character names his own (`rig`).
export const RIGS = { humanoid: HUMANOID, serpent: SERPENT };
export const rigOf = (char) => RIGS[char.rig];
