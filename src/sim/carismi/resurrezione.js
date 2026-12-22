// Gesu rises on the third day: once per match, the first lethal blow is not final.
const RISE_TICKS = 150;

export default {
  init(f) { f.carisma = { used: false, rising: 0 }; },

  // a round can end while he rises (his fish kills the opponent); `used` holds for the whole match
  onRoundStart(state, f) { f.carisma.rising = 0; },

  onLethal(state, f) {
    if (f.carisma.rising > 0) return true; // already on the way up
    if (f.carisma.used) return false;
    f.carisma.used = true;
    f.carisma.rising = RISE_TICKS;
    f.hp = 0;
    f.action = 'risorge'; f.actionTick = 0; f.moveId = null; f.moveConnect = null;
    f.vx = 0; f.vy = 0; f.y = 0; f.stun = 0; f.crouching = false;
    f.comboHits = 0; f.comboMoves = [];
    f.invuln = 180;
    state.events.push({ type: 'resurrection', idx: f.idx, stage: 0 });
    return true;
  },

  onTick(state, f) {
    const c = f.carisma;
    if (c.rising <= 0) return;
    c.rising -= 1;
    const e = RISE_TICKS - c.rising;
    if (e === 30 || e === 60 || e === 90) {
      state.events.push({ type: 'resurrection', idx: f.idx, stage: e / 30 });
    } else if (e === 120) {
      f.hp = 250;
      state.events.push({ type: 'resurrection', idx: f.idx, stage: 4 });
      const o = state.fighters[1 - f.idx];
      if (o.y === 0 && Math.abs(o.x - f.x) <= 200) o.vx = 12 * (Math.sign(o.x - f.x) || -f.facing);
    } else if (e === RISE_TICKS) {
      f.action = 'idle'; f.actionTick = 0;
    }
  },

  timerStopped(state, f) { return f.carisma.rising > 0; },
};
