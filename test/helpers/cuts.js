import { createPuppet, FREE, guardOf } from '../../src/render/figures/solid/puppet.js';
import { MODELS } from '../../src/render/figures/solid/models/index.js';
import { getChar } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { createMotion } from '../../src/render/motion.js';
import { RULES } from '../../src/sim/constants.js';
import { newFight, place, run } from './sim.js';

// What cuts a blow: a hit, one that throws him down, a throw. And how many ticks after it are looked at.
const CUTS = {
  hit: [20, (f) => Object.assign(f, { action: 'hitstun', actionTick: 0, moveId: null, stun: 20 })],
  fall: [20, (f) => Object.assign(f, { action: 'knockdown', actionTick: 0, moveId: null, vy: 9, vx: -4 * f.facing, y: f.y || 1 })],
  throw: [20 + RULES.HOLD_TICKS, (f, o) => { for (const [x, moveId] of [[f, null], [o, 'throw']]) Object.assign(x, { action: 'held', actionTick: 0, moveId, vx: 0 }); }],
};
// The body of `who` through every move of his, both ways: to the end, and cut in every `step`th tick. What comes after a cut is the same whenever it was: it is looked at to the end once. Gives his puppet, and `play(show)`,
// which calls `show(where)` after each tick that is drawn; without a `where` he only stands, before a blow.
export function inEveryMove(who, model, step = 1) {
  const c = getChar(who), puppet = createPuppet(model, MODELS[who]);
  function play(show) {
    // One more blow, to the end or cut in its tick `at`. Whether it was there to be cut.
    function fight(id, facing, how, at) {
      const s = place(newFight({ chars: [who, who] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f, o] = s.fighters, motion = createMotion();
      const next = (where) => { run(s, 1); const p = motion.pose(s, f, c); puppet.pose(bonesOf(c, p, 1, f.y / (c.stats.h / 200)), p, (p.flip ? -1 : 1) * f.facing, { cut: !FREE.has(f.action), held: guardOf(f.action) }); show(where); };
      next(); next(); Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: c.moves[id].air ? 90 : 0 });
      for (let i = 1; i <= at; i++) next(`${id}, facing ${facing}, tick ${i}`); if (!how || f.action !== 'attack') return false;
      const [ticks, cut] = CUTS[how]; cut(f, o); for (let i = 1; i <= (at === 1 ? 160 : ticks); i++) next(`${id}, facing ${facing}, ${how} at ${at}, ${i} later`);
      return true;
    }
    for (const facing of [1, -1]) for (const id of Object.keys(c.moves)) { fight(id, facing, null, 120); for (const how of Object.keys(CUTS)) for (let at = 1; fight(id, facing, how, at);) at += step; }
  }
  return { puppet, play };
}
