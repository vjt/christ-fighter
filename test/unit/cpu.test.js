import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, IN_DIRS, IN_ACTIONS } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { hashState } from '../../src/sim/hash.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { cpuInput, pick, press } from '../../src/ai/cpu.js';
import { AI_DEFAULT, CPU_LEVELS } from '../../src/ai/levels.js';
import { newFight, place, simulateMatch } from '../helpers/sim.js';

function play(seed, n, onEvents) {
  const s = newFight({ cpu: [null, 'parroco'], seed });
  for (let i = 0; i < n; i++) { step(s, [0, cpuInput(s, 1)]); onEvents?.(s.events); }
  return s;
}

test('the computer hurts a passive opponent', () => {
  let dmg = 0;
  play(1, 3600, (ev) => { for (const e of ev) if (e.type === 'hit' && e.defender === 0) dmg += e.damage; });
  assert.ok(dmg >= 500, `${dmg}`);
});
test('same seed, same hash; seeds differ', () => {
  assert.equal(hashState(play(2, 1000)), hashState(play(2, 1000)));
  const h = new Set([1, 2, 3].map((sd) => hashState(play(sd, 1000))));
  assert.ok(h.size > 1);
});
test('only legal input bits', () => {
  const s = newFight({ cpu: [null, 'parroco'] });
  for (let i = 0; i < 2000; i++) {
    const bits = cpuInput(s, 1);
    assert.equal(bits & ~(IN_DIRS | IN_ACTIONS), 0);
    step(s, [0, bits]);
  }
});

test('the tokens of a plan are button presses, seen from the fighter', () => {
  const s = newFight(), [f0, f1] = s.fighters;
  const bits = {
    L: IN.LIGHT, H: IN.HEAVY, K: IN.LOW_LIGHT, KH: IN.LOW_HEAVY, cU: IN.DOWN | IN.HEAVY,
    n: IN.SPECIAL, f: IN.SPECIAL | IN.RIGHT, u: IN.SPECIAL | IN.UP, b: IN.SPECIAL | IN.LEFT,
  };
  for (const [token, want] of Object.entries(bits)) assert.equal(press(s, f0, token), want, token);
  assert.equal(press(s, f1, 'f'), IN.SPECIAL | IN.LEFT); assert.equal(press(s, f1, 'b'), IN.SPECIAL | IN.RIGHT);
  assert.throws(() => press(s, f0, 'x'));
});
test('a list of one takes no roll', () => {
  const s = newFight(), before = JSON.stringify(s.rng);
  assert.equal(pick(s, ['n']), 'n'); assert.equal(JSON.stringify(s.rng), before);
  assert.ok(['n', 'b'].includes(pick(s, ['n', 'b']))); assert.notEqual(JSON.stringify(s.rng), before);
});
test('who has no plan of his own has the plan of all', () => {
  assert.deepEqual(Object.keys(getChar('babbo').ai), ['far', 'vsProjectile', 'nearSpecial']);
  const plans = [AI_DEFAULT, ...ROSTER_ORDER.map((id) => getChar(id).ai)].flatMap((ai) => [ai.near, ai.close?.near]).filter(Boolean); assert.ok(plans.length > 5);
  for (const near of plans) assert.equal(near.reduce((sum, [, share]) => sum + share, 0), 100);
});
test('La Madonna: body to body she punches more than she kicks, from farther she kicks', () => {
  const { close } = getChar('madonna').ai, punches = (apart) => {
    let punch = 0, kick = 0;
    for (let seed = 1; seed <= 600; seed++) { const s = place(newFight({ chars: ['madonna', 'asinello'], cpu: ['parroco', null], seed }), 400, 400 + apart), bits = cpuInput(s, 0) & IN_ACTIONS; if (bits === IN.LIGHT) punch += 1; if (bits === IN.LOW_LIGHT || bits === IN.LOW_HEAVY) kick += 1; }
    assert.ok(punch + kick > 100, `${punch} and ${kick}`); return punch / (punch + kick);
  };
  const near = punches(close.within - 1), far = punches(close.within + 40); assert.ok(near > 0.45, `${near}`); assert.ok(far < 0.35, `${far}`);
});
test('Giuseppe plays with his tools, and his matches end', () => {
  const started = {};
  for (let seed = 1; seed <= 5; seed++) {
    for (const chars of [['giuseppe', 'babbo'], ['babbo', 'giuseppe']]) {
      const idx = chars.indexOf('giuseppe');
      let last = null;
      const watch = (s) => { const { moveId } = s.fighters[idx]; if (moveId && moveId !== last) started[moveId] = (started[moveId] || 0) + 1; last = moveId; };
      assert.ok(simulateMatch({ chars, seed, watch }).ticks > 0);
    }
  }
  for (const move of ['martello', 'chiodo', 'pialla', 'sega', 'bottega']) assert.ok(started[move] >= 1, `${move}: ${JSON.stringify(started)}`);
});
test('what the other one holds and does not show is not known: with his stick down, or down and back, he is thrown as often', () => {
  for (const [level, { throwPct }] of Object.entries(CPU_LEVELS)) {
    const throws = (held) => { let n = 0; for (let seed = 1; seed <= 300; seed++) { const s = place(newFight({ chars: ['gesu', 'babbo'], cpu: [null, level], seed }), 700, 784); step(s, [held, 0]); n += cpuInput(s, 1) === (IN.LIGHT | IN.LOW_LIGHT); } return n; };
    const [low, shut, stands] = [IN.DOWN, IN.DOWN | IN.LEFT, 0].map(throws); assert.equal(low, shut, level); assert.ok(Math.abs(low - 3 * throwPct) <= 30, `${level}: ${low} of 300, and throwPct is ${throwPct}`); assert.equal(stands, 0, level);
  }
});
test('nobody jumps out of a throw that has begun: he is taken, and gets free as often as his level does', () => {
  for (const chars of ROSTER_ORDER.map((id) => ['babbo', id])) {
    let taken = 0, free = 0; const half = (getChar(chars[0]).stats.w + getChar(chars[1]).stats.w) / 2;
    for (let seed = 1; seed <= 60; seed++) {
      const s = place(newFight({ chars, cpu: [null, 'inquisitore'], seed }), 780, 780 + half + 10), [, o] = s.fighters; cpuInput(s, 1); Object.assign(o.ai, { until: s.tick + 8, hold: 0 }); // he has just decided to stand
      for (let t = 0; t < 20; t++) { step(s, [t === 0 ? IN.LIGHT | IN.LOW_LIGHT : 0, cpuInput(s, 1)]); taken += s.events.filter((e) => e.type === 'held').length; free += s.events.filter((e) => e.type === 'letGo').length; }
    }
    assert.equal(taken, 60, chars[1]); assert.ok(free >= 24 && free <= 48, `${chars[1]}: free ${free} of 60, and techPct is ${CPU_LEVELS.inquisitore.techPct}`);
  }
});
test('a nail in the way is jumped', () => {
  const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 300, 700), [, b] = s.fighters;
  s.hazards.push({ owner: 0, move: 'chiodo', x: b.x - 60, y: 0, w: 24, h: 14, life: 600 });
  assert.equal(cpuInput(s, 1), IN.UP | IN.LEFT);
  // too far ahead, behind him, or his own: he walks or throws, and never jumps for it
  for (const [x, owner] of [[b.x - 120, 0], [b.x + 60, 0], [b.x - 60, 1]]) {
    const jumps = Array.from({ length: 200 }, () => { b.ai.until = 0; Object.assign(s.hazards[0], { x, owner }); return cpuInput(s, 1); }).filter((bits) => bits & IN.UP);
    assert.ok(jumps.length < 40, `${x} ${owner}: ${jumps.length}`); // jumpPct is 8
  }
});
