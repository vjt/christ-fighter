import { getChar } from '../../data/roster.js';

// Germano's: what he takes makes him angrier, guarded or not. When he has had enough he hits harder, walks faster and shouts louder, for a while.
const of = (f) => getChar(f.charId).carisma.params;
export default {
  init(f) { f.carisma = { rage: 0, on: 0 }; },
  onRoundStart(state, f) { f.carisma = { rage: 0, on: 0 }; },
  onStruck(state, f, damage, blocked) {
    const c = f.carisma, { full, guarded, ticks } = of(f); if (c.on > 0 || f.hp === 0) return;
    c.rage = Math.min(full, c.rage + (blocked ? guarded : damage));
    if (c.rage === full) { c.rage = 0; c.on = ticks; state.events.push({ type: 'carisma', idx: f.idx }); }
  },
  onTick(state, f) { if (f.carisma.on > 0) f.carisma.on -= 1; },
  deals: (state, f) => (f.carisma.on > 0 ? of(f).deals : 100),
  hurry: (state, f) => (f.carisma.on > 0 ? of(f).hurry : 0),
  gauge: (state, f) => { const { rage, on } = f.carisma, { full, ticks } = of(f); return on > 0 ? { full: ticks, now: on, lit: true } : { full, now: rage }; },
  formOf: (state, f, move) => (f.carisma.on > 0 && move.projectile.forms?.big ? 'big' : null),
};
