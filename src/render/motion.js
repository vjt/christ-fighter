import { rigOf } from '../data/rigs/index.js';
import { createCut } from './cut.js';
import { getMove } from '../sim/moves.js';
import { blend, blendPlanted, easeInOut, easeOut, poseFor, sunk } from './poses.js';
import { lay, settle } from './rigs.js';

// Ticks to slide from the last pose into the first one of an action. Attacks, the jump squat and the
// getup are not here: their own timeline starts from the last pose.
const SLIDE = {
  idle: 6, walkF: 5, walkB: 5, crouch: 5, jump: 4, hitstun: 2, blockstun: 2, knockdown: 3, down: 4, ko: 4,
  risorge: 10, dizzy: 8, win: 10, nail1: 7, nail2: 7, crucified: 8,
};
// When he lands his hips go on down as fast as he fell, his knees stop them and bring them up again, all in a tick for each HEAVY of his health: who can take more is heavier.
const HEAVY = 70;
const UPRIGHT = new Set(['idle', 'walkF', 'walkB']);
const ON_FEET = new Set([...UPRIGHT, 'crouch', 'hitstun', 'blockstun', 'dizzy', 'finished', 'win', 'nail1', 'nail2']);

// What the simulation does not say: the pose each fighter was in when its action began, and when it
// landed. Reads the state, never writes it. Everything is counted in ticks, so the frame rate does not matter.
export function createMotion() {
  const cut = createCut();
  let mem = [];

  return {
    pose(state, f, char, { win = false } = {}) {
      if (cut(state)) mem = [];
      const rig = rigOf(char);
      const m = (mem[f.idx] ??= { action: null, from: null, last: null, bare: null, since: 0, over: 0, soft: false, y: 0, vy: 0, fell: 0, high: 0, landed: -Infinity });
      const action = win ? 'win' : f.action;
      // How long there is for that in what he does now: a blow and a new jump begin at once, so until the blow is out, or his feet are off the floor. Who lands in the middle of a blow, or on his back, does not come down on his knees.
      const takes = action === 'attack' ? getMove(f)?.startup : action === 'jumpsquat' ? char.stats.jumpSquat : ON_FEET.has(action) ? Infinity : 0;
      // Out of a blow in the air his feet are still `high`: down to them he comes at once, and has bent so much less to do.
      if (m.y > 0 && f.y === 0) { m.bare = settle(rig, m.last, { floor: 0 }); Object.assign(m, { landed: f.actionTick < takes ? state.tick : -Infinity, fell: -m.vy, high: m.last.root.dy - m.bare.root.dy }); }
      const all = char.stats.hp / HEAVY, since = state.tick - m.landed, s = since / all, gives = s < 1 && f.y === 0 && f.actionTick < takes;
      if (action !== m.action || f.moveId !== m.moveId || f.actionTick < m.actionTick) {
        const leaves = action === 'jump' && m.action === 'jumpsquat'; // the squat and the jump are one movement, all of it in poses.js
        if (!leaves) { m.from = (gives && m.bare) || m.last; m.since = state.tick; }
        const slides = SLIDE[action] || 0; m.over = leaves ? 0 : gives && UPRIGHT.has(action) ? Math.max(slides, all - since) : slides; m.soft = gives;
      }
      Object.assign(m, { action, moveId: f.moveId, actionTick: f.actionTick, y: f.y, vy: f.vy });

      const target = win ? rig.poses[char.wins ?? 'win'] : poseFor(f, char, state.tick, m.from);
      const mix = f.y === 0 && ON_FEET.has(action) ? blendPlanted : blend;
      const u = (state.tick - m.since) / m.over;
      let pose = m.from && u < 1 ? mix(rig, m.from, target, (m.soft ? easeInOut : easeOut)(u)) : target;
      m.bare = null;
      if (gives) {
        m.bare = pose;
        pose = sunk(rig, pose, rig.poses[char.ducks ?? 'crouch'], ((m.fell * all * s * (1 - s) ** 3) / (char.stats.h / 200) - m.high * (1 - s)) * (1 - f.actionTick / takes));
      }
      m.last = lay(rig, pose, { floor: -Math.max(0, f.y - (f.on ?? 0)) / ((char.stats.h / 200) * (f.scale ?? 1)) });
      return m.last;
    },
  };
}
