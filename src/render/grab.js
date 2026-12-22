import { RULES, STAGE } from '../sim/constants.js';
import { getMove } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { createCut } from './cut.js';
import { solve } from './rig.js';

// While the game stands still for a command grab, the one who is taken is drawn in the hands of the other, off the
// floor, or in her coils, where he stands (`held`: he is drawn between the parts of her tail). The simulation knows nothing of it: he stays where he was, and flies from there when time goes on.
const LIFT = 30, SEIZE = 5, SWING = 6; // units; ticks to pull him in, and to bring him down again for the throw
const HEAVE = 12;                      // units he is off the floor at the end of the hold of a throw
const smooth = (t) => t * t * (3 - 2 * t);

// Where a fighter holds somebody in the pose of a move: how far in front of him, and how high.
function holdOf(char, move) {
  const rig = rigOf(char), pose = rig.poses[move.pose], k = char.stats.h / 200;
  if (pose.tail) return { x: pose.tail.at[0] * k, up: 0 };
  const hands = solve(rig, pose, k).filter((s) => (move.by ? s.id === move.by : /^arm._l$/.test(s.id)));
  return { x: hands.reduce((sum, s) => sum + s.x2, 0) / hands.length, up: move.kind === 'throw' ? HEAVE : LIFT };
}
// Where the taken one of a throw is: at the hands, but no nearer than the two bodies can stand.
function reach(att, f, move) {
  const own = getChar(att.charId), hold = holdOf(own, move), x = Math.max(hold.x, (own.stats.w + getChar(f.charId).stats.w) / 2);
  return { at: Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, att.x + att.facing * x)), up: hold.up };
}

// Who is drawn, and where: `actors` as they are, but for the one who is held.
export function inHands(state, actors) {
  return actors.map((f) => {
    const att = state.fighters[1 - f.idx], held = f.action === 'held';
    if (held && f.moveId) return { ...f, action: 'attack', actionTick: getMove(f).startup }; // he who takes: in the middle of his blow, as long as he holds
    const move = held || att.action === 'attack' ? getMove(att) : null;
    if (held || (move?.kind === 'throw' && att.moveConnect === 'hit' && state.hitstop > 0 && f.action === 'knockdown' && f.actionTick === 0)) {
      const { at, up } = reach(att, f, move), ticks = held ? f.actionTick : RULES.HOLD_TICKS + move.hitstop - state.hitstop;
      const near = smooth(Math.min(1, ticks / SEIZE)), last = held ? 1 : smooth(Math.min(1, state.hitstop / SWING)), high = smooth(Math.min(1, ticks / RULES.HOLD_TICKS));
      return { ...f, action: 'hitstun', actionTick: ticks, x: f.x + (at - f.x) * near * last, y: up * high * last, held: true };
    }
    if (!move || !move.grab || att.moveConnect !== 'hit' || state.hitstop === 0 || f.action !== 'knockdown' || f.actionTick > 0) return f;
    const since = move.hitstop - state.hitstop, much = smooth(Math.min(1, since / SEIZE, state.hitstop / SWING));
    const hold = holdOf(getChar(att.charId), move), at = Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, att.x + att.facing * hold.x));
    return { ...f, action: 'hitstun', actionTick: since, x: f.x + (at - f.x) * much, y: hold.up * much, held: true };
  });
}

// The same from one frame to the next: who gets free is not at once where the simulation has him, he goes the rest of the way in SWING ticks.
export function createHands() {
  const cut = createCut(); let off = [null, null], tick = 0;
  return (state, actors) => {
    if (cut(state)) off = [null, null];
    const gone = state.tick - tick; tick = state.tick;
    return inHands(state, actors).map((f, i) => {
      if (state.fighters[f.idx].action === 'held') { off[i] = { x: f.x - actors[i].x, y: f.y - actors[i].y, left: SWING }; return f; }
      if (!off[i] || f.held || (off[i].left -= gone) <= 0) { off[i] = null; return f; }
      const much = smooth(off[i].left / SWING); return { ...f, x: f.x + off[i].x * much, y: f.y + off[i].y * much };
    });
  };
}
