import { IN } from '../../src/sim/constants.js';

// A fixed 900-step script for fighter 0 against the parroco, seed 7: walk in, three COLPO, a jump,
// a forward special, block.
export function script() {
  const f = [];
  const push = (n, bits = 0) => { for (let i = 0; i < n; i++) f.push(bits); };
  push(90);                     // the intro
  push(40, IN.RIGHT);           // walk in
  for (let i = 0; i < 3; i++) { push(1, IN.LIGHT); push(14); }
  push(1, IN.UP | IN.RIGHT); push(50);                       // a jump
  push(1, IN.SPECIAL | IN.RIGHT); push(60);                  // a forward special
  push(1, IN.HEAVY); push(30);
  push(90, IN.LEFT);            // block (hold back)
  push(1, IN.LOW_LIGHT); push(20);
  push(1, IN.LOW_HEAVY); push(40);
  while (f.length < 900) f.push(0);
  return f.slice(0, 900);
}
export const CONFIG = { chars: ['babbo', 'gesu'], cpu: [null, 'parroco'], seed: 7 };
