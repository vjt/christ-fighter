import { HUMANOID, poseOf } from '../../data/rigs/humanoid.js';
import { getChar } from '../../data/roster.js';
import { createCut } from '../cut.js';
import { colorOf } from '../palette.js';
import { tool } from '../props.js';
import germano from './germano.js';
import mario from './mario.js';
import { ownPoses } from './poses.js';

// What a fighter has of his own, in a file of his: his tools, what he throws and what he leaves on the floor go into the tables of props.js, where the others are. All of it comes with a fight,
// his poses too (late.js). A file gives, if there is any:
//   paints(color)                       paints all that is his, when he comes on the stage. `color`: that of who plays him
//   over(ctx, view, state, one, calm)   what is seen on him or beside him, in every frame. `one`: one of the cast (figures/cast.js)
//   leaves(e, state, form, calm)        what stays where a blow of his lands (`hit`) or where he lets go of what he throws (`launch`), or null: { draw(ctx, view, it, age, { cast, calm }), lasts, … }. `form`: that of what had flown (sim/projectiles.js)
//   takes(e, p, color)                  what one sees in place of it when the blow lands on him, or null. `p`: what has struck him, if it flew or lay there, `color`: that of who threw it
//   ends(p, state)                      what is left of a thing of his that flew or lay there and is gone, but has struck nobody, or null
Object.assign(HUMANOID.poses, ownPoses(poseOf));
export const OWN = { germano, mario };

export function createOwn({ calm = () => false } = {}) {
  const cut = createCut(); let left = [], there = [], struck = []; // what is left of things; those that there were in the last frame: who strikes with one is told by the match when it is gone; and those that have struck since
  const ownOf = (state, idx) => OWN[state.fighters[idx].charId], stays = (it, state) => { if (it) left.push({ ...it, born: state.tick }); }, all = (state) => [...state.projectiles, ...state.hazards];
  const flown = (state, { attacker, move, x }) => there.filter((p) => p.owner === attacker && p.move === move && !all(state).includes(p) && !struck.includes(p)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; // what has struck
  const enter = (state) => { if (!cut(state)) return; left = []; there = []; struck = []; for (const f of state.fighters) if (OWN[f.charId]) { OWN[f.charId].paints(colorOf(state, f.idx)); for (const { prop, snaps } of Object.values(getChar(f.charId).moves)) for (const name of [prop, snaps]) if (name) tool(name); } };
  return {
    note(e, state) {
      enter(state); const who = { hit: e.attacker, launch: e.idx }[e.type]; if (who === undefined) return;
      const p = e.type === 'hit' ? flown(state, e) : undefined; if (p) struck.push(p);
      stays((e.type === 'hit' && ownOf(state, e.defender)?.takes?.(e, p, colorOf(state, who))) || ownOf(state, who)?.leaves(e, state, p?.form, calm()), state);
    },
    // Over the bodies, for both of those who draw them.
    draw(ctx, view, state, cast) {
      enter(state);
      const now = all(state); for (const p of there) if (!now.includes(p) && !struck.includes(p)) stays(ownOf(state, p.owner)?.ends?.(p, state), state);
      there = now; struck = [];
      for (const one of cast) if (!one.gone) OWN[one.f.charId]?.over(ctx, view, state, one, calm());
      left = left.filter((it) => state.tick - it.born < it.lasts); for (const it of left) it.draw(ctx, view, it, state.tick - it.born, { cast, calm: calm() });
    },
  };
}
