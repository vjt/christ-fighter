import { STAGE } from '../sim/constants.js';
import { getMove } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { solve } from './rig.js';

// While the game stands still for a command grab, the one who is taken is drawn in the hands of the other, off the
// floor, or in her coils, where he stands (`held`: he is drawn between the parts of her tail). The simulation knows nothing of it: he stays where he was, and flies from there when time goes on.
const LIFT = 30, SEIZE = 5, SWING = 6; // units; ticks to pull him in, and to bring him down again for the throw
const smooth = (t) => t * t * (3 - 2 * t);

// Where a fighter holds somebody in the pose of a move: how far in front of him, and how high.
function holdOf(char, name) {
  const rig = rigOf(char), pose = rig.poses[name], k = char.stats.h / 200;
  if (pose.tail) return { x: pose.tail.at[0] * k, up: 0 };
  const hands = solve(rig, pose, k).filter((s) => /^arm._l$/.test(s.id));
  return { x: hands.reduce((sum, s) => sum + s.x2, 0) / hands.length, up: LIFT };
}

// Who is drawn, and where: `actors` as they are, but for the one who is held.
export function inHands(state, actors) {
  return actors.map((f) => {
    const att = state.fighters[1 - f.idx], move = att.action === 'attack' ? getMove(att) : null;
    if (!move || !move.grab || att.moveConnect !== 'hit' || state.hitstop === 0 || f.action !== 'knockdown' || f.actionTick > 0) return f;
    const since = move.hitstop - state.hitstop, much = smooth(Math.min(1, since / SEIZE, state.hitstop / SWING));
    const hold = holdOf(getChar(att.charId), move.pose), at = Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, att.x + att.facing * hold.x));
    return { ...f, action: 'hitstun', actionTick: since, x: f.x + (at - f.x) * much, y: hold.up * much, held: true };
  });
}
