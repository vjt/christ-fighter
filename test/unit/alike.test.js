import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { newFight, run } from '../helpers/sim.js';

// The two players are treated alike. Each match is played twice, with the same hands: once as it is, and once with the two changed over, either only who is player 1 and who is player 2,
// or the right and the left of the stage too, as a mirror shows it.
const SIDES = [[IN.LEFT, IN.RIGHT], [IN.SW_LEFT, IN.SW_RIGHT]];
const mirrored = (bits) => SIDES.reduce((b, [l, r]) => (b & ~(l | r)) | (b & l ? r : 0) | (b & r ? l : 0), bits);
// Somebody who holds a direction for a while, presses often, and throws more than anybody would.
function hands(dice) {
  const DIRS = [0, IN.LEFT, IN.RIGHT, IN.LEFT, IN.RIGHT, IN.DOWN, IN.UP | IN.LEFT, IN.UP | IN.RIGHT, IN.DOWN | IN.LEFT, IN.DOWN | IN.RIGHT];
  const PRESSES = [[0.05, IN.LIGHT | IN.LOW_LIGHT], [0.04, IN.LIGHT], [0.03, IN.LOW_LIGHT], [0.02, IN.HEAVY], [0.02, IN.LOW_HEAVY], [0.03, IN.SPECIAL], [0.01, IN.SPECIAL | IN.SW_LEFT], [0.01, IN.SPECIAL | IN.SW_RIGHT], [0.01, IN.SPECIAL | IN.SW_UP], [0.01, IN.SUPER]];
  let dir = 0, left = 0;
  return () => { if (left-- <= 0) { left = 5 + Math.floor(dice() * 25); dir = DIRS[Math.floor(dice() * DIRS.length)]; } let r = dice(); return dir | (PRESSES.find(([share]) => (r -= share) < 0)?.[1] ?? 0); };
}
const lcg = (seed) => () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x80000000;
// All that can be seen of a fighter and of what he has thrown, as it is or in the mirror.
const seen = (s, i, m) => { const { idx, x, vx, facing, jumpDir, held, buf, ai, ...rest } = s.fighters[i], side = (v) => (m ? -v + 0 : v), at = (v) => (m ? STAGE.W - v : v); return JSON.stringify([rest, at(x), side(vx), side(facing), [...s.projectiles, ...s.hazards, ...s.bodies].filter((p) => p.owner === i).map((p) => [at(p.x), p.y, p.life ?? p.tick, p.form]), s.doubles.filter((d) => d.owner === i).map((d) => [side(d.dx), d.life])]); };

for (const m of [false, true]) test(`every fighter against every other, twice, with the two changed over${m ? ' and the stage in a mirror' : ''}: the same match, tick by tick`, () => {
  const dice = lcg(12345); let ticks = 0, held = 0, supers = 0;
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (let n = 0; n < 6; n++) {
    const p = newFight({ chars: [a, b] }), q = newFight({ chars: [b, a] }), one = hands(dice), other = hands(dice), x = STAGE.WALL_L + Math.floor(dice() * 1300), y = x + 120 + Math.floor(dice() * 80);
    const put = (s, i, at, facing) => Object.assign(s.fighters[i], { x: at, facing, meter: RULES.METER_MAX }); put(p, 0, x, 1); put(p, 1, y, -1);
    if (m) { put(q, 1, STAGE.W - x, -1); put(q, 0, STAGE.W - y, 1); } else { put(q, 1, x, 1); put(q, 0, y, -1); }
    for (let t = 0; t < 1500 && p.phase === 'fight'; t++) {
      const [i, j] = [one(), other()]; step(p, [i, j]); step(q, m ? [mirrored(j), mirrored(i)] : [j, i]); ticks += 1;
      for (const e of p.events) { held += e.type === 'held'; supers += e.type === 'superflash'; }
      for (const k of [0, 1]) assert.equal(seen(q, 1 - k, m), seen(p, k, false), `${a} and ${b}, match ${n}, tick ${t}: ${p.fighters.map((f) => f.moveId || f.action)}`);
      assert.equal(q.phase, p.phase);
    }
  }
  assert.ok(ticks > 200_000 && held > 100 && supers > 100, `${[ticks, held, supers]}`);
});

test('two who call their doubles on the same tick: where they stand is one roll for both', () => {
  const stands = new Set(); for (let seed = 1; seed <= 20; seed++) {
    const p = newFight({ chars: ['gesu', 'gesu'], seed }), q = newFight({ chars: ['gesu', 'gesu'], seed }); Object.assign(p.fighters[0], { x: 500, facing: 1 }); Object.assign(p.fighters[1], { x: 1100, facing: -1 }); Object.assign(q.fighters[1], { x: STAGE.W - 500, facing: -1 }); Object.assign(q.fighters[0], { x: STAGE.W - 1100, facing: 1 });
    step(p, [IN.SPECIAL | IN.LEFT, IN.SPECIAL | IN.RIGHT]); step(q, [IN.SPECIAL | IN.LEFT, IN.SPECIAL | IN.RIGHT]); run(p, 20); run(q, 20); assert.equal(p.doubles.length, 4); for (const k of [0, 1]) assert.equal(seen(q, 1 - k, true), seen(p, k, false), `seed ${seed}`); stands.add(p.doubles.filter((d) => d.owner === 0).map((d) => d.dx).join());
  }
  assert.equal(stands.size, 3);
});

// The three ways in which they were not.
const changed = (chars, set, inputs, ticks) => [0, 1].map((i) => { const s = newFight({ chars: i ? [...chars].reverse() : chars }), a = s.fighters[i], b = s.fighters[1 - i]; set(a, b); for (let t = 0; t < ticks; t++) step(s, i ? [0, inputs(t)] : [inputs(t), 0]); return [a, b, s]; });
test('a super on the tick on which the other begins to get up; a blow at the wall, on who takes off; a roll into the corner where somebody stands', () => {
  for (const [a] of changed(['giuseppe', 'gesu'], (a, b) => { Object.assign(a, { x: 700, facing: 1, meter: RULES.METER_MAX }); Object.assign(b, { x: 800, facing: -1, action: 'down', actionTick: RULES.DOWN_TICKS - 1 }); }, (t) => (t ? 0 : IN.SUPER), 12)) assert.equal(a.moveId, 'bottega');
  const push = changed(['gesu', 'gesu'], (a, b) => { Object.assign(b, { x: STAGE.WALL_R, facing: -1, action: 'hitstun', stun: 20, vx: 5, struck: true, comboHits: 1 }); Object.assign(a, { x: STAGE.WALL_R - 100, facing: 1, action: 'attack', moveId: 'ascensione', actionTick: 3 }); }, () => 0, 1); assert.equal(push[0][0].x, push[1][0].x);
  for (const [a, b] of changed(['asinello', 'madonna'], (a, b) => { Object.assign(a, { x: STAGE.WALL_R - 160, facing: 1 }); Object.assign(b, { x: STAGE.WALL_R, facing: 1, action: 'attack', moveId: 'K2' }); }, (t) => (t ? 0 : IN.SPECIAL | IN.RIGHT), 40)) { assert.equal(b.x, STAGE.WALL_R); assert.ok(a.x < b.x); }
});
test('two who overlap are parted as far the one as the other, wherever they are', () => {
  for (const [l, r] of [[700, 757], [700, 756], [843, 900]]) { const s = newFight({ chars: ['giuseppe', 'giuseppe'] }), [a, b] = s.fighters; a.x = l; b.x = r; run(s, 1); assert.equal(l - a.x, b.x - r); assert.ok(a.x < l); }
});
