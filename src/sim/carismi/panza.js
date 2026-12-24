import { getChar } from '../../data/roster.js';

// Mario's: what is thrown at him sinks into his belly, as long as he stands or comes forward. The share of the damage that is left, per cent.
export default {
  shrugs: (state, f) => (f.y === 0 && (f.action === 'idle' || f.action === 'walkF') ? getChar(f.charId).carisma.params.share : undefined),
};
