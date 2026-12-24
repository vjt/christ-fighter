import { HUMANOID, poseOf } from '../../data/rigs/humanoid.js';
import { getChar } from '../../data/roster.js';
import { createCut } from '../cut.js';
import { colorOf } from '../palette.js';
import { tool } from '../props.js';
import germano from './germano.js';
import { ownPoses } from './poses.js';

// What a fighter has of his own, in a file of his: his tools, what he throws and what he leaves on the floor go into the tables of props.js, where the others are. All of it comes with a fight,
// his poses too (late.js). A file gives:
//   paints(color)                       paints all that is his, when he comes on the stage. `color`: that of who plays him
//   over(ctx, view, state, one, calm)   what is seen on him or beside him, in every frame. `one`: one of the cast (figures/cast.js)
//   leaves(e, state, form, calm)        what stays where a blow of his lands (`hit`) or where he lets go of what he throws (`launch`), or null: { draw(ctx, view, it, age), lasts, … }. `form`: that of what had flown (sim/projectiles.js)
Object.assign(HUMANOID.poses, ownPoses(poseOf));
export const OWN = { germano };

export function createOwn({ calm = () => false } = {}) {
  const cut = createCut(); let left = [], there = []; // what is left of things, and what flew in the last frame: who strikes with it is told by the match when it is gone
  const enter = (state) => { if (!cut(state)) return; left = []; there = []; for (const f of state.fighters) if (OWN[f.charId]) { OWN[f.charId].paints(colorOf(state, f.idx)); for (const { prop, snaps } of Object.values(getChar(f.charId).moves)) for (const name of [prop, snaps]) if (name) tool(name); } };
  return {
    note(e, state) {
      enter(state); const who = { hit: e.attacker, launch: e.idx }[e.type]; if (who === undefined) return;
      const it = OWN[state.fighters[who].charId]?.leaves(e, state, there.find((p) => p.owner === who && p.move === e.move)?.form, calm()); if (it) left.push({ ...it, born: state.tick });
    },
    // Over the bodies, for both of those who draw them.
    draw(ctx, view, state, cast) {
      enter(state);
      for (const one of cast) if (!one.gone) OWN[one.f.charId]?.over(ctx, view, state, one, calm());
      left = left.filter((it) => state.tick - it.born < it.lasts); for (const it of left) it.draw(ctx, view, it, state.tick - it.born);
      there = [...state.projectiles];
    },
  };
}
