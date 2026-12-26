import { HUMANOID, poseOf } from '../../data/rigs/humanoid.js';
import { RIGS } from '../../data/rigs/index.js';
import { getChar } from '../../data/roster.js';
import { overlap } from '../../sim/boxes.js';
import { hazardBox, hazardOf } from '../../sim/hazards.js';
import { projectileBox } from '../../sim/projectiles.js';
import { createCut } from '../cut.js';
import { helperOf, isStriking } from '../../sim/bodies.js';
import { colorOf } from '../palette.js';
import { tool } from '../props.js';
import germano from './germano.js';
import margherita from './margherita.js';
import mario from './mario.js';
import padrepio from './padrepio.js';
import { ownPoses, WAYS } from './poses.js';

// What a fighter has of his own, in a file of his: his tools, what he throws and what he leaves on the floor go into the tables of props.js, where the others are. All of it comes with a fight,
// his poses too (late.js). A file gives, if there is any:
//   paints(color)                       paints all that is his, when he comes on the stage. `color`: that of who plays him
//   over(ctx, view, state, one, calm)   what is seen on him or beside him, in every frame. `one`: one of the cast (figures/cast.js)
//   leaves(e, state, form, calm)        what stays where a blow of his lands (`hit`), where he lets go of what he throws (`launch`) or where he is when a second body of his comes (`body`), or null: { draw(ctx, view, it, age, { cast, calm }), lasts, … }. `form`: that of what had flown (sim/projectiles.js)
//   takes(e, p, color)                  what one sees in place of it when the blow lands on him, or null. `p`: what has struck him, if it flew, lay or ran there, `color`: that of who threw it
//   ends(p, state)                      what is left of a thing of his that flew, lay or ran there, or of a second body of his, that is gone, but has struck nobody, or null
//   eats(p, hole, color)                what one sees of a thing of the other one, `p`, that has gone into what he left there; `color`: that of who threw it
Object.assign(HUMANOID.poses, ownPoses(poseOf));
// Gesù has the bones and the poses of all, and his own way to hold his arms in them: his guard is that of Wing Chun, and no elbow of his is ever up with the hand hanging from it.
const armed = (pose, [armF_u, armF_l, armB_u, armB_l]) => ({ ...pose, angles: { ...pose.angles, armF_u, armF_l, armB_u, armB_l } });
for (const [id, ways] of Object.entries(WAYS)) RIGS[id] = { ...HUMANOID, poses: { ...HUMANOID.poses, ...Object.fromEntries(Object.entries(ways).map(([name, arms]) => [name, armed(HUMANOID.poses[name], arms)])) } };
export const OWN = { germano, margherita, mario, padrepio };

export function createOwn({ calm = () => false } = {}) {
  const cut = createCut(); let left = [], there = [], struck = [], selves = [], seen = 0; // what is left of things; those that there were in the last frame: who strikes with one is told by the match when it is gone; those that have struck since; the second bodies that are drawn as he is, and the tick that they were counted at
  const ownOf = (state, idx) => OWN[state.fighters[idx].charId], stays = (it, state) => { if (it) left.push({ ...it, born: state.tick }); };
  const eaten = (state, p) => (!('vx' in p) ? undefined : state.hazards.find((h) => h.owner !== p.owner && hazardOf(state, h).eats && overlap(projectileBox(p), hazardBox(h)))); // the test that the match makes (sim/projectiles.js)
  const enter = (state) => { if (!cut(state)) return; left = []; there = []; struck = []; selves = []; seen = state.tick; for (const f of state.fighters) if (OWN[f.charId]) { OWN[f.charId].paints(colorOf(state, f.idx)); for (const { prop, snaps } of Object.values(getChar(f.charId).moves)) for (const name of [prop, snaps]) if (name) tool(name); } };
  // The match takes a second body away as soon as it has struck. One that is him again (`pose` in the data of its `helper`) is seen to the end of its blow, and stands still while the two do.
  function others(state) {
    enter(state); const goes = state.hitstop > 0 ? 0 : state.tick - seen; seen = state.tick;
    for (const b of state.bodies) if (helperOf(state, b).pose && !selves.some((s) => s.b === b)) selves.push({ b, owner: b.owner, move: b.move });
    selves = selves.filter((s) => {
      const { startup, active, recovery } = helperOf(state, s.b); if (s.goesOn) { s.tick += goes; return s.tick < startup + active + recovery; }
      Object.assign(s, { x: s.b.x, facing: s.b.facing, tick: s.b.tick }); if (state.bodies.includes(s.b)) return true; return (s.goesOn = isStriking(state, s.b));
    });
    return selves;
  }
  const all = (state) => [...state.projectiles, ...state.hazards, ...state.bodies.filter((b) => !helperOf(state, b).pose), ...others(state)];
  const flown = (state, { attacker, move, x }) => { const now = all(state); return there.filter((p) => p.owner === attacker && p.move === move && !now.includes(p) && !struck.includes(p)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; }; // what has struck
  return {
    others, // for castDoubles (figures/cast.js)
    note(e, state) {
      enter(state); const who = { hit: e.attacker, launch: e.idx, body: e.idx }[e.type]; if (who === undefined) return;
      const p = e.type === 'hit' ? flown(state, e) : undefined; if (p) struck.push(p);
      stays((e.type === 'hit' && ownOf(state, e.defender)?.takes?.(e, p, colorOf(state, who))) || ownOf(state, who)?.leaves(e, state, p?.form, calm()), state);
    },
    // Over the bodies, for both of those who draw them.
    draw(ctx, view, state, cast) {
      enter(state);
      const now = all(state); for (const p of there) if (!now.includes(p) && !struck.includes(p)) { const hole = eaten(state, p); stays(hole ? ownOf(state, hole.owner)?.eats?.(p, hole, colorOf(state, p.owner)) : ownOf(state, p.owner)?.ends?.(p, state), state); }
      there = now; struck = [];
      for (const one of cast) if (!one.gone) OWN[one.f.charId]?.over(ctx, view, state, one, calm());
      left = left.filter((it) => state.tick - it.born < it.lasts); for (const it of left) it.draw(ctx, view, it, state.tick - it.born, { cast, calm: calm() });
    },
  };
}
