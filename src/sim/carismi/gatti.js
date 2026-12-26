import { getChar } from '../../data/roster.js';

// Margherita's: the cat on her shoulder strikes who stays near for too long, by itself. There is one, and the one that runs is the same: `away`, how long until it is back; `near`, for how long he has been there.
const of = (f) => getChar(f.charId).carisma.params;
const CALM = new Set(['idle', 'walkF', 'walkB', 'crouch', 'blockstun']);
export default {
  init(f) { f.carisma = { near: 0, away: 0 }; },
  onRoundStart(state, f) { f.carisma = { near: 0, away: 0 }; },
  onTick(state, f) {
    const c = f.carisma, { within, patience, back } = of(f);
    if (state.bodies.some((b) => b.owner === f.idx)) { c.near = 0; c.away = back; return; }
    if (c.away > 0) { c.away -= 1; return; }
    c.near = Math.abs(state.fighters[1 - f.idx].x - f.x) <= within ? Math.min(patience, c.near + 1) : 0;
  },
  calls: (state, f) => (f.carisma.near === of(f).patience && CALM.has(f.action) ? of(f).paw : null),
  lacks: (state, f) => f.carisma.away > 0,
  gauge: (state, f) => { const { back } = of(f), now = back - f.carisma.away; return { full: back, now, lit: now === back }; },
};
