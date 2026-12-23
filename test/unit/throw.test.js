import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { IN, RULES, STAGE, SWIPE_TICKS } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

// PUGNO VELOCE and CALCIO VELOCE together: the throw that takes who guards.
const BOTH = IN.LIGHT | IN.LOW_LIGHT, wide = (id) => getChar(id).stats.w;
const close = (chars, gap = 10, at = 400) => place(newFight({ chars }), at, at + (wide(chars[0]) + wide(chars[1])) / 2 + gap);
// Plays `ticks` ticks; `one` and `other` give the buttons of each, from the tick and the state. What happened: the blows that landed, who was let go, and the moves of the first.
function play(s, ticks, one, other = () => 0) {
  const seen = { hits: [], letGo: 0, moves: [], held: 0 }; let last = null;
  for (let i = 0; i < ticks; i++) {
    step(s, [one(i, s) | 0, other(i, s) | 0]); const [f, o] = s.fighters, now = f.action === 'attack' || f.action === 'held' ? f.moveId : null; // while he holds the other he is still in the throw
    if (now && now !== last) seen.moves.push(now); last = now; if (o.action === 'held') seen.held += 1;
    for (const e of s.events) { if (e.type === 'hit') seen.hits.push(e); if (e.type === 'letGo') seen.letGo += 1; }
  }
  return seen;
}
const at = (when, bits) => (i) => (i === when ? bits : 0);
const thrown = ({ hits }) => hits.filter((e) => e.move === 'throw').length;

for (const id of ROSTER_ORDER) {
  test(`${id}: both buttons within ${RULES.THROW_WINDOW} ticks, in either order, are the throw; later the first blow goes on`, () => {
    for (const [a, b] of [[IN.LIGHT, IN.LOW_LIGHT], [IN.LOW_LIGHT, IN.LIGHT]]) for (const down of [0, IN.DOWN]) for (const gap of [0, 1, 2, 3, 4, 6]) {
      const r = play(close([id, 'babbo']), 60, (i) => down | (i === 0 ? a : 0) | (i === gap ? b : 0));
      assert.equal(thrown(r), gap <= RULES.THROW_WINDOW ? 1 : 0, `gap ${gap}, ${a} then ${b}, down ${down}: ${r.moves}`);
    }
  });
  // A hitstop holds the buffers, not the fingers: presses are told apart by the ticks that have really gone by.
  test(`${id}: a drum on the two buttons is a string, and never a throw that comes from presses far apart`, () => {
    for (const [a, b] of [[IN.LIGHT, IN.LOW_LIGHT], [IN.LOW_LIGHT, IN.LIGHT]]) for (const presses of [2, 3, 4, 5]) for (let gap = 1; gap <= 16; gap++) {
      const r = play(close([id, 'babbo']), presses * gap + 40, (i) => (i % gap === 0 && i / gap < presses ? [a, b][(i / gap) % 2] : 0));
      assert.equal(r.moves.includes('throw'), gap <= RULES.THROW_WINDOW, `${presses} presses, one every ${gap}: ${r.moves}`);
    }
  });
  test(`${id}: it takes him 38 away from body to body, and not 42`, () => {
    for (const [gap, n] of [[38, 1], [42, 0]]) assert.equal(thrown(play(close([id, 'gesu'], gap), 60, at(0, BOTH), () => IN.DOWN)), n, `${gap}`);
  });
}
test('a blow that has missed goes on to its end: the two buttons pressed again are no pair with the press that began it', () => {
  for (const id of ROSTER_ORDER) for (const [button, both, slot] of [[IN.LIGHT, BOTH, 'light'], [IN.LOW_LIGHT, BOTH, 'kickLight'], [IN.HEAVY, IN.HEAVY | IN.LOW_HEAVY, 'heavy'], [IN.LOW_HEAVY, IN.HEAVY | IN.LOW_HEAVY, 'kickHeavy']]) {
    const { commands: { stand }, moves } = getChar(id), { startup, active, recovery } = moves[stand[slot]], total = startup + active + recovery;
    for (let again = RULES.THROW_WINDOW + 1; again < total; again++) assert.deepEqual(play(close([id, 'babbo'], 300), total, (i) => (i === 0 ? button : i === again ? both : 0)).moves, [stand[slot]], `${id} ${slot}, ${again}`);
  }
});
test('a special that came with a quick button, by a motion of the stick, gives way to the throw as the blow of that button does; not one that was there before the two', () => {
  for (const id of ROSTER_ORDER) for (const [a, b] of [[IN.LIGHT, IN.LOW_LIGHT], [IN.LOW_LIGHT, IN.LIGHT]]) for (const swipe of [0, IN.SW_UP, IN.SW_LEFT, IN.SW_RIGHT]) {
    for (const gap of [1, 2, 3, 4]) { const r = play(close([id, 'babbo']), 60, (i) => (i === 0 ? IN.SPECIAL | swipe | a : 0) | (i === gap ? b : 0)); assert.equal(thrown(r), gap <= RULES.THROW_WINDOW ? 1 : 0, `${id}, ${swipe}, ${gap}: ${r.moves}`); }
    for (const [t, u] of [[1, 1], [1, 2], [2, 4]]) { const r = play(close([id, 'babbo']), 12, (i) => (i === 0 ? IN.SPECIAL | swipe : 0) | (i === t ? a : 0) | (i === u ? b : 0)); assert.ok(!r.moves.includes('throw'), `${id}, ${swipe}, ${t} and ${u}: ${r.moves}`); }
  }
});
// On the glass a finger that lands between the two quick buttons presses both, and may be the beginning of a swipe.
test('a swipe that begins on the spot of the throw is the special, until the hands are out; then who misses pays for it, whatever he does with his finger', () => {
  const { startup, active, recovery } = getChar('babbo').moves.throw;
  for (const id of ROSTER_ORDER) for (const [swipe, dir] of [[IN.SW_UP, 'u'], [IN.SW_RIGHT, 'f'], [IN.SW_DOWN, 'n']]) for (let late = 1; late <= SWIPE_TICKS; late++) for (const gap of [10, 300]) {
    const { special } = getChar(id).commands, r = play(close([id, 'babbo'], gap), startup + active + recovery - 1, (i) => (i === 0 ? BOTH : i === late ? IN.SPECIAL | swipe : 0), () => (gap === 10 ? IN.UP : 0)), what = `${id} ${dir}, ${late} ticks later, ${gap} away: ${r.moves}`;
    assert.equal(r.moves[0], 'throw'); assert.equal(thrown(r), 0, what); if (late <= startup) assert.equal(r.moves[1], special[dir], what); else if (late < startup + active + recovery - RULES.BUFFER_TICKS) assert.deepEqual(r.moves, ['throw'], what);
  }
});
test('the second of the two buttons ends a motion of the stick: it is the throw all the same', () => {
  for (const id of ROSTER_ORDER) for (const swipe of [0, IN.SW_UP, IN.SW_LEFT, IN.SW_RIGHT]) { const r = play(close([id, 'babbo']), 60, (i) => (i === 0 ? IN.LIGHT : i === 1 ? IN.SPECIAL | swipe | IN.LOW_LIGHT : 0)); assert.equal(thrown(r), 1, `${id} ${swipe}: ${r.moves}`); }
});
test('a super on the very tick of the hands does not hold up time: he is held as long as anybody, and the computer rolls once', () => {
  const held = (id, tick) => { const s = close(['babbo', id]); s.fighters[1].meter = RULES.METER_MAX; return play(s, 80, at(0, BOTH), at(tick, IN.SUPER)); }, { startup } = getChar('babbo').moves.throw;
  for (const id of ROSTER_ORDER) for (let tick = startup - 1; tick <= startup + 2; tick++) { const r = held(id, tick); if (r.held) assert.equal(r.held, RULES.HOLD_TICKS, `${id}, super on tick ${tick}`); else assert.equal(tick, startup - 1, `${id}: the flash of a super that began before stops the hands`); }
  let free = 0; for (let seed = 1; seed <= 200; seed++) { const s = close(['babbo', 'gesu']); s.config.cpu = [null, 'parroco']; s.rng = createMatch({ chars: ['babbo', 'gesu'], seed }).rng; s.fighters[1].meter = RULES.METER_MAX; free += play(s, 60, at(0, BOTH), (i, m) => (i < startup ? 0 : i === startup ? IN.SUPER : cpuInput(m, 1))).letGo; }
  assert.ok(free >= 30 && free <= 70, `parroco: free ${free} of 200, and techPct is 25`);
});
test('a quick blow alone is as quick as ever', () => {
  const s = close(['babbo', 'gesu']), r = play(s, 30, at(0, IN.LIGHT)); assert.deepEqual(r.hits.map((e) => e.move), [getChar('babbo').commands.stand.light]);
});
test('out of a guard: pressed while he cannot move, it comes on the first free tick', () => {
  const s = close(['babbo', 'gesu']); Object.assign(s.fighters[0], { action: 'blockstun', stun: 5 }); const r = play(s, 60, at(2, BOTH)); assert.deepEqual(r.moves, ['throw']); assert.equal(thrown(r), 1);
});
test('it takes who guards, standing or crouched, and who is behind an armor; not who is in the air, who reels, who gets up', () => {
  const back = IN.RIGHT, on = (set, held = 0) => { const s = close(['babbo', 'giuseppe']); set(s.fighters[1], s); return thrown(play(s, 40, at(0, BOTH), () => held)); };
  const atWall = (s) => place(s, STAGE.WALL_R - (wide('babbo') + wide('giuseppe')) / 2 - 10, STAGE.WALL_R);
  assert.equal(on((o, s) => atWall(s), back), 1); assert.equal(on(() => {}, back | IN.DOWN), 1); assert.equal(on((o) => Object.assign(o, { action: 'blockstun', stun: 4 }), back), 1, 'he has just guarded');
  assert.equal(on(() => {}, back), 0, 'standing with room behind him he walks out of reach: he pays with the ground');
  const s = close(['babbo', 'giuseppe']); Object.assign(s.fighters[1], { action: 'attack', moveId: 'martello', actionTick: 0 }); assert.ok(getChar('giuseppe').moves.martello.armor);
  assert.ok(play(s, 8, at(0, BOTH)).held > 0, 'armor');
  assert.equal(on((o) => Object.assign(o, { action: 'jump', y: 120, vy: 4 })), 0); assert.equal(on((o) => Object.assign(o, { action: 'hitstun', stun: 20 })), 0);
  assert.equal(on((o) => Object.assign(o, { action: 'getup', actionTick: 0 })), 0); assert.equal(on((o) => Object.assign(o, { action: 'blockstun', stun: 20 }), back), 0);
});
const whenHeld = (n) => (i, s) => (s.fighters[1].action === 'held' && s.fighters[1].actionTick === n - 1 ? BOTH : 0);
test(`he gets free with the same two buttons, for ${RULES.HOLD_TICKS} ticks: nobody pays and nobody is hurt`, () => {
  for (const [n, free] of [[1, 1], [RULES.HOLD_TICKS, 1], [RULES.HOLD_TICKS + 1, 0]]) {
    const s = close(['babbo', 'gesu']), [f, o] = s.fighters, before = [f.hp, o.hp, f.meter, o.meter], from = o.x - f.x, r = play(s, 60, at(0, BOTH), whenHeld(n));
    assert.equal(r.letGo, free, `tick ${n}`); assert.equal(thrown(r), 1 - free, `tick ${n}`);
    if (free) { assert.deepEqual([f.hp, o.hp, f.meter, o.meter], before); assert.ok(o.x - f.x > from + 50, 'they part'); }
  }
  const s = close(['babbo', 'gesu']); assert.equal(play(s, 60, at(0, BOTH), (i, m) => (m.fighters[1].action === 'held' ? [IN.LIGHT, 0, 0, 0, 0, IN.LOW_LIGHT][m.fighters[1].actionTick] : 0)).letGo, 0, 'five ticks apart is not together');
  const early = close(['babbo', 'gesu']); assert.equal(play(early, 60, at(0, BOTH), at(4, IN.LIGHT)).letGo, 0, 'what he pressed before does not count');
});
test('two throws on the same tick let go of each other; a blow that lands on that tick is quicker than the hands, on either side', () => {
  const s = close(['babbo', 'gesu']), r = play(s, 60, at(0, BOTH), at(0, BOTH)); assert.deepEqual([r.letGo, r.hits.length], [1, 0]);
  for (const flip of [false, true]) {
    const m = close(['babbo', 'babbo']), [a, b] = flip ? [...m.fighters].reverse() : m.fighters, { startup } = getChar('babbo').moves.throw, jab = getChar('babbo').moves.L1;
    const buttons = (f) => (i) => (f === a ? (i === 0 ? BOTH : 0) : (i === startup - jab.startup ? IN.LIGHT : 0)), t = play(m, 60, buttons(m.fighters[0]), buttons(m.fighters[1]));
    assert.deepEqual(t.hits.map((e) => [e.move, e.attacker]), [['L1', b.idx]], `flip ${flip}`);
  }
});
test('nothing else touches the two while he is held', () => {
  const s = close(['babbo', 'gesu']); play(s, 6, at(0, BOTH)); assert.deepEqual(s.fighters.map((f) => f.action), ['held', 'held']);
  s.projectiles.push({ owner: 0, move: getChar('babbo').commands.special.n, x: s.fighters[1].x, y: 100, vx: 0, vy: 0, g: 0, w: 60, h: 60, life: 5 }); const hp = s.fighters[1].hp; play(s, 4, () => 0); assert.equal(s.fighters[1].hp, hp);
});
test('the time is up while he is held: they let go, and nobody stands there locked', () => {
  for (let left = 5; left <= 16; left++) {
    const s = close(['babbo', 'gesu']); s.timer = left; const r = play(s, left + 3, at(0, BOTH));
    assert.equal(s.phase, 'timeup', `${left} left`); assert.ok(s.fighters.every((f) => f.action !== 'held'), `${left} left`); assert.ok(r.letGo + thrown(r) === 1 || left < 6, `${left} left`);
  }
});
test('at the wall and at the farthest distance nobody ends out of the stage, or too far', () => {
  for (const x of [STAGE.WALL_L, STAGE.WALL_R - 95]) for (const free of [0, 3]) {
    const s = close(['babbo', 'gesu'], 0, x), r = play(s, 90, at(0, BOTH), free ? whenHeld(free) : undefined); assert.equal(r.letGo + thrown(r), 1);
    for (const f of s.fighters) assert.ok(f.x >= STAGE.WALL_L && f.x <= STAGE.WALL_R && f.action !== 'held'); assert.ok(Math.abs(s.fighters[0].x - s.fighters[1].x) <= STAGE.APART);
  }
});
test('the computer throws who only guards crouched, and beats him; the easy one hardly ever does', () => {
  const often = {}; // blows in a minute: the matches of the easy one last longer
  for (const level of ['chierichetto', 'parroco', 'inquisitore']) {
    let blows = 0, ticks = 0;
    for (const id of ROSTER_ORDER) for (const seed of [1, 2]) {
      const s = createMatch({ chars: [id, 'giuseppe'], cpu: [level, null], seed });
      while (s.phase !== 'matchEnd') { const [f, o] = s.fighters; step(s, [cpuInput(s, 0), IN.DOWN | (o.x > f.x ? IN.RIGHT : IN.LEFT)]); ticks += s.phase === 'fight'; blows += s.events.filter((e) => e.type === 'hit' && e.move === 'throw').length; }
      if (level !== 'chierichetto') assert.equal(s.result.winner, 0, `${id}, ${level}, seed ${seed}`);
    }
    often[level] = (blows * 3600) / ticks;
  }
  assert.ok(often.chierichetto * 4 < often.parroco && often.parroco < often.inquisitore, JSON.stringify(often));
});
