import { HUMANOID } from './humanoid.js';
import { SERPENT } from './serpent.js';

// Every skeleton. A character names his own (`rig`); who holds his arms in another way than all has one under his own name, which comes with a fight (render/own/index.js).
export const RIGS = { humanoid: HUMANOID, serpent: SERPENT };
export const rigOf = (char) => RIGS[char.id] ?? RIGS[char.rig];
