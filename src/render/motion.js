import { rigOf } from '../data/rigs/index.js';
import { createCut } from './cut.js';
import { blend, blendPlanted, easeOut, poseFor } from './poses.js';
import { lay } from './rigs.js';

// Ticks to slide from the last pose into the first one of an action. Attacks, the jump squat and the
// getup are not here: their own timeline starts from the last pose.
const SLIDE = {
  idle: 6, walkF: 5, walkB: 5, crouch: 5, jump: 4, hitstun: 2, blockstun: 2, knockdown: 3, down: 4, ko: 4,
  risorge: 10, dizzy: 8, win: 10, nail1: 7, nail2: 7, crucified: 8,
};
const LAND_TICKS = 12, LAND_DEPTH = 0.65; // how long and how deep the knees give on landing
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
      const m = (mem[f.idx] ??= { action: null, from: null, last: null, since: 0, y: 0, landed: null });
      const action = win ? 'win' : f.action;
      if (action !== m.action || f.moveId !== m.moveId || f.actionTick < m.actionTick) {
        m.from = m.last; m.since = state.tick;
      }
      if (m.y > 0 && f.y === 0) m.landed = state.tick;
      Object.assign(m, { action, moveId: f.moveId, actionTick: f.actionTick, y: f.y });

      const target = win ? rig.poses[char.wins ?? 'win'] : poseFor(f, char, state.tick, m.from);
      const mix = f.y === 0 && ON_FEET.has(action) ? blendPlanted : blend;
      const u = (state.tick - m.since) / (SLIDE[action] || 0);
      let pose = m.from && u < 1 ? mix(rig, m.from, target, easeOut(u)) : target;
      if (m.landed !== null && UPRIGHT.has(action)) {
        const v = (state.tick - m.landed) / LAND_TICKS;
        if (v < 1) pose = blendPlanted(rig, pose, rig.poses[char.ducks ?? 'crouch'], LAND_DEPTH * (1 - v) * (1 - v));
      }
      m.last = lay(rig, pose, { floor: -Math.max(0, f.y) / ((char.stats.h / 200) * (f.scale ?? 1)) });
      return m.last;
    },
  };
}
