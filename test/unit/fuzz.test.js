import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { hashState } from '../../src/sim/hash.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';

const PHASES = ['intro', 'fight', 'ko', 'timeup', 'finish', 'fatality', 'finishFail', 'matchEnd'];

function allIntegers(v, path = 'state') {
  if (typeof v === 'number') assert.ok(Number.isInteger(v), `${path} = ${v}`);
  else if (Array.isArray(v)) v.forEach((x, i) => allIntegers(x, `${path}[${i}]`));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) allIntegers(v[k], `${path}.${k}`);
  else assert.notEqual(v, undefined, `${path} is undefined`);
}

const { LEFT, RIGHT, UP, DOWN } = IN;
const STICK = [0, LEFT, RIGHT, LEFT, RIGHT, DOWN, DOWN | LEFT, DOWN | RIGHT, UP, UP | LEFT, UP | RIGHT];
const PRESSES = [IN.LIGHT, IN.LIGHT, IN.HEAVY, IN.LOW_LIGHT, IN.LOW_HEAVY, IN.LIGHT | IN.LOW_LIGHT, IN.HEAVY | IN.LOW_HEAVY, IN.SUPER, IN.SPECIAL,
  ...[IN.SW_LEFT, IN.SW_RIGHT, IN.SW_UP, IN.SW_DOWN].map((way) => IN.SPECIAL | way)];

// A hand that knows nothing of the game: it holds the stick somewhere for 3 to 27 ticks and presses about ten times a
// second; at times it mashes one button, at times it rests. A stick that changes on every tick never walks, crouches
// or guards. One time in three it pushes toward the side where the other one started: two hands that only wander meet
// too seldom for a string to go to its end.
function hand(next, ahead) {
  const sticks = [...STICK, ...Array(6).fill(ahead)];
  let stick = 0, left = 0, mash = 0, rest = false;
  const any = () => PRESSES[next(PRESSES.length)];
  return () => {
    if (left-- <= 0) {
      const mood = next(12);
      rest = mood === 0; mash = mood > 7 ? any() : 0;
      stick = rest ? 0 : sticks[next(sticks.length)];
      left = rest ? 300 : mash ? 80 : 3 + next(25); // as long as the longest string
    }
    if (rest) return 0;
    if (mash) return stick | (left % 5 === 0 ? mash : 0);
    return stick | (next(6) === 0 ? any() : 0);
  };
}

const PAIRS = ROSTER_ORDER.flatMap((a) => ROSTER_ORDER.map((b) => [a, b]));
const RUNS = [1, 2, 3, 4, 5];
// A match lasts about 7000 ticks: a run plays about two pairs in three, and each run begins a fifth of the list further
// on, so that together they play every pair about three times, however many the fighters.
const TICKS = 4500 * PAIRS.length;
const seen = { moves: new Set(), actions: new Set(), phases: new Set(), pairs: new Set() };

function fuzz(seed) {
  let x = seed >>> 0, n = Math.floor((RUNS.indexOf(seed) * PAIRS.length) / RUNS.length);
  const next = (k) => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return Math.floor((x / 2 ** 32) * k); };
  const hands = [hand(next, RIGHT), hand(next, LEFT)], another = () => createMatch({ seed: n, chars: PAIRS[n++ % PAIRS.length] });
  let s = another();
  for (let i = 1; i <= TICKS; i++) {
    step(s, [hands[0](), hands[1]()]);
    seen.phases.add(s.phase); seen.pairs.add(s.config.chars.join(' '));
    for (const f of s.fighters) {
      const { hp } = getChar(f.charId).stats;
      seen.actions.add(f.action);
      if (f.moveId) seen.moves.add(`${f.charId} ${f.moveId}`); for (const b of s.bodies) if (b.owner === f.idx) seen.moves.add(`${f.charId} ${b.move}`);
      assert.ok(f.hp >= 0 && f.hp <= hp, `hp ${f.hp}`);
      assert.ok(f.x >= STAGE.WALL_L && f.x <= STAGE.WALL_R, `x ${f.x}`);
      assert.ok(f.y >= 0, `y ${f.y}`);
      assert.ok(f.meter >= 0 && f.meter <= 1000, `meter ${f.meter}`);
    }
    assert.ok(PHASES.includes(s.phase), s.phase);
    if (i % 500 === 0) allIntegers(s);
    if (s.phase === 'matchEnd') s = another();
  }
  return hashState(s);
}

for (const seed of RUNS) {
  test(`fuzz seed ${seed}: invariants hold and the run is reproducible`, () => {
    assert.equal(fuzz(seed), fuzz(seed));
  });
}

test('the five runs have been everywhere: every pair, every move of everybody, every state of a fighter, every phase', () => {
  assert.deepEqual(PAIRS.map((p) => p.join(' ')).filter((p) => !seen.pairs.has(p)), []);
  const moves = ROSTER_ORDER.flatMap((id) => Object.keys(getChar(id).moves).map((m) => `${id} ${m}`));
  assert.deepEqual(moves.filter((m) => !seen.moves.has(m)), []);
  const actions = ['idle', 'walkF', 'walkB', 'crouch', 'jumpsquat', 'jump', 'attack', 'hitstun', 'blockstun', 'knockdown', 'down', 'getup', 'risorge', 'dizzy'];
  assert.deepEqual(actions.filter((a) => !seen.actions.has(a)), []);
  assert.deepEqual(PHASES.filter((p) => !seen.phases.has(p)), []);
});
