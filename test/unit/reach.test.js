import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { strikes } from '../../src/sim/moves.js';
import { hurtbox } from '../../src/sim/boxes.js';
import { newFight, place, run, runCollect } from '../helpers/sim.js';

// The width of a body decides how close two can stand. From there every ground attack and every string must
// still reach, on both sides, in the open and with the opponent against the wall.
const PAIRS = ROSTER_ORDER.flatMap((a) => ROSTER_ORDER.map((b) => [a, b]));
const BUTTONS = ['LIGHT', 'HEAVY', 'LOW_LIGHT', 'LOW_HEAVY'];
const closest = (chars) => (getChar(chars[0]).stats.w + getChar(chars[1]).stats.w) / 2;
const hits = (ev) => ev.filter((e) => e.type === 'hit');

// fighter 0 attacks; `side` 1: he is on the left
function each(chars, check) {
  for (const side of [1, -1]) {
    for (const corner of [false, true]) {
      const wall = side > 0 ? STAGE.WALL_R : STAGE.WALL_L, at = corner ? wall : 480;
      const start = () => { const s = place(newFight({ chars }), at - side * closest(chars), at); run(s, 1); return s; }; // they turn to face each other
      check(start, side, `${chars.join(' on ')}, ${side > 0 ? 'from the left' : 'from the right'}${corner ? ', corner' : ''}`);
    }
  }
}

for (const chars of PAIRS) {
  test(`${chars.join(' on ')}: every ground attack reaches at the closest distance`, () => {
    each(chars, (start, side, why) => {
      for (const own of [0, IN.DOWN]) {
        for (const his of [0, IN.DOWN]) {
          for (const button of BUTTONS) {
            const s = start(); run(s, 2, own, his);
            const [f0, f1] = s.fighters;
            const ev = runCollect(s, 1, IN[button] | own, his), m = getChar(chars[0]).moves[f0.moveId], id = f0.moveId;
            // a high punch goes over a head that is lower than it
            const over = m.hitbox.y >= hurtbox(f1, getChar(chars[1])).t;
            ev.push(...runCollect(s, 30, own, his));
            assert.equal(hits(ev).length > 0, !over, `${why}: ${id}${his ? ' on a crouching one' : ''}`);
          }
        }
      }
    });
  });
  test(`${chars.join(' on ')}: the string and the cancel hold from the closest distance`, () => {
    each(chars, (start, side, why) => {
      const { moves } = getChar(chars[0]), string = [], ev = [];
      for (let id = 'L1'; id; id = moves[id].chain) string.push([id, string.length + 1]);
      let s = start();
      for (let i = 0; i < 8 * string.length + 24; i++) ev.push(...runCollect(s, 1, i % 8 === 0 && i < 8 * string.length ? IN.LIGHT : 0));
      assert.ok(string.length >= 2);
      assert.deepEqual(hits(ev).map((e) => [e.move, e.combo]), string, why);
      // the specials that the computer ends a string with, and the one ahead, but for what is thrown over the head of who stands near, for what strikes nobody, and for who calls another one, who takes his time to come
      const { commands: { special }, ai } = getChar(chars[0]), ways = { n: 0, f: side > 0 ? IN.RIGHT : IN.LEFT, u: IN.UP, b: side > 0 ? IN.LEFT : IN.RIGHT };
      for (const way of new Set([...(moves[special.f].projectile?.vy || !strikes(moves[special.f]) || moves[special.f].helper ? [] : 'f'), ...(ai.route ?? []).filter((x) => x in ways)])) {
        s = start();
        const two = [...runCollect(s, 1, IN.LIGHT), ...runCollect(s, 5), ...runCollect(s, 1, IN.SPECIAL | ways[way]), ...runCollect(s, 30)];
        assert.deepEqual(hits(two).map((e) => [e.move, e.combo]), [['L1', 1], [special[way], 2]], `${why}, ${way}`);
      }
    });
  });
}

// COLPO is the first button anybody presses: on his feet it must reach who crouches, whoever he is. Only the guard stops it.
for (const chars of PAIRS) {
  test(`${chars.join(' on ')}: the standing COLPO lands on who crouches, and his guard holds it`, () => {
    each(chars, (start, side, why) => {
      for (const guard of [0, side > 0 ? IN.RIGHT : IN.LEFT]) {
        const s = start(); run(s, 2, 0, IN.DOWN | guard);
        const got = hits([...runCollect(s, 1, IN.LIGHT, IN.DOWN | guard), ...runCollect(s, 30, 0, IN.DOWN | guard)]);
        assert.deepEqual(got.map((e) => [e.move, e.blocked]), [[getChar(chars[0]).commands.stand.light, !!guard]], `${why}${guard ? ', guarding' : ''}`);
      }
    });
  });
}

test('Giuseppe: wherever his string lands from, his super goes after it', () => {
  for (const foe of ROSTER_ORDER) for (const side of [1, -1]) {
    let landed = 0;
    for (let d = closest(['giuseppe', foe]); d < 220; d++) {
      const x = 480 - side * Math.floor(d / 2), s = run(place(newFight({ chars: ['giuseppe', foe] }), x, x + side * d), 1), got = [];
      s.fighters[0].meter = RULES.METER_MAX;
      for (let i = 0; i < 160; i++) {
        const button = i % 6 !== 0 || got.includes('bottega') ? 0 : got.includes('L3') ? IN.SUPER : IN.LIGHT;
        got.push(...hits(runCollect(s, 1, button)).map((e) => e.move));
      }
      if (got.slice(0, 3).join() !== 'L1,L2,L3') continue;
      landed += 1; assert.equal(got[3], 'bottega', `on ${foe}, side ${side}, from ${d}`);
    }
    assert.ok(landed > 20, `${foe}: ${landed}`);
  }
});
