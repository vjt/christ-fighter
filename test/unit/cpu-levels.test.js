import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, IN_DIRS, RULES } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { CPU_LEVELS } from '../../src/ai/levels.js';
import { getChar } from '../../src/data/roster.js';
import { isActionable } from '../../src/sim/fighter.js';
import { hashState } from '../../src/sim/hash.js';
import { nextRandom } from '../../src/sim/rng.js';
import { newFight, place, simulateMatch, tap, HP } from '../helpers/sim.js';

const ORDERS = [['babbo', 'gesu'], ['gesu', 'babbo']];

test('every match ends', () => {
  let n = 0;
  for (const seed of [1, 2, 3]) {
    for (const chars of ORDERS) {
      for (const cpu of [['parroco', 'parroco'], ['inquisitore', 'chierichetto']]) {
        const r = simulateMatch({ chars, cpu, seed });
        assert.ok(r.ticks > 0); n += 1;
      }
    }
  }
  assert.equal(n, 12);
});

test('the levels are ordered', () => {
  let strong = 0, total = 0;
  for (let seed = 1; seed <= 10; seed++) {
    for (const chars of [ORDERS[0]]) {
      for (const strongSide of [0, 1]) {
        const cpu = strongSide === 0 ? ['inquisitore', 'chierichetto'] : ['chierichetto', 'inquisitore'];
        const r = simulateMatch({ chars, cpu, seed });
        total += 1;
        if (r.winner === strongSide) strong += 1;
      }
    }
  }
  assert.ok(strong >= 16, `inquisitore won ${strong} of ${total}`);
});

// The defender is a cpu level; the attacker presses COLPO every 30 ticks from 100 units, at the first
// tick on which the defender is free to react (an attack it can see coming).
function blocks(level) {
  const s = createMatch({ chars: ['babbo', 'gesu'], cpu: [null, level], seed: 7 });
  while (s.phase !== 'fight') step(s, [0, 0]);
  const [f0, f1] = s.fighters;
  const free = (f) => f.action === 'idle' || f.action === 'walkF' || f.action === 'walkB' || f.action === 'crouch';
  let blocked = 0, presses = 0, next = 0;
  for (let t = 0; presses < 40 && t < 20000; t++) {
    let a = 0;
    if (t >= next && free(f1)) {
      f0.x = 400; f1.x = 500; f0.hp = HP(s, 0); f1.hp = HP(s, 1); f1.carisma.used = true;
      f0.action = 'idle'; f0.actionTick = 0; f0.stun = 0; f0.moveId = null; f0.vx = 0; f0.comboHits = 0;
      a = IN.LIGHT; presses += 1; next = t + 30;
    }
    step(s, [a, cpuInput(s, 1)]);
    for (const e of s.events) if (e.type === 'hit' && e.attacker === 0 && e.blocked) blocked += 1;
  }
  assert.equal(presses, 40);
  return blocked;
}
test('it blocks', () => {
  const hi = blocks('inquisitore'), lo = blocks('chierichetto');
  assert.ok(hi >= 20, `inquisitore blocked ${hi} of 40`);
  assert.ok(lo <= 13, `chierichetto blocked ${lo} of 40`);
});

test('same seed, same final hash', () => {
  const a = simulateMatch({ seed: 5 }), b = simulateMatch({ seed: 5 });
  assert.equal(hashState(a.state), hashState(b.state));
  assert.equal(a.ticks, b.ticks);
});

// How many times out of 100 a computer that only guards has guarded, against what `attack(state, tick)` presses.
function guarded(level, x, attack, setUp = () => {}) {
  let n = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = place(newFight({ cpu: [null, level], seed }), 400, x), [a, b] = s.fighters;
    b.carisma.used = true; setUp(a);
    cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; // nothing but the guard
    let hit = null;
    for (let t = 0; t < 120 && !hit; t++) { tap(s, attack(a, b, t), cpuInput(s, 1)); hit = s.events.find((e) => e.type === 'hit'); }
    assert.ok(hit, `seed ${seed}: it never landed`);
    if (hit.blocked) n += 1;
  }
  return n / 2;
}
const near = (got, want) => assert.ok(Math.abs(got - want) <= 8, `${got}%, the level says ${want}`);
test('one attack, one roll: a super is guarded as often as the level says, whatever it freezes', () => {
  for (const level of ['parroco', 'inquisitore']) {
    near(guarded(level, 560, (a, b, t) => (t === 0 ? IN.SUPER : 0), (a) => { a.meter = 1000; }), CPU_LEVELS[level].blockPct);
  }
});
test('who has chosen to guard begins nothing of his own before his guard is up, also when he has just to decide what to do', () => {
  for (const level of Object.keys(CPU_LEVELS)) {
    let n = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = place(newFight({ cpu: [null, level], seed }), 400, 480), [, b] = s.fighters;
      cpuInput(s, 1); tap(s, IN.HEAVY); b.ai.until = 0; let bits = cpuInput(s, 1); if (b.ai.caught) continue;
      n += 1; while (s.tick < b.ai.blockFrom) { assert.equal(bits & ~IN_DIRS, 0, `${level}, seed ${seed}`); tap(s, 0, bits); bits = cpuInput(s, 1); }
      assert.ok(bits & IN.RIGHT, 'the guard');
    }
    assert.ok(n > 0, level);
  }
});
test('nobody walks into a blow that he has not seen, however far it gets: who is hit by a Raglio has seen it, and has not guarded', () => {
  for (const level of Object.keys(CPU_LEVELS)) {
    let hits = 0, guards = 0;
    for (let apart = 200; apart <= 300; apart += 5) for (let seed = 1; seed <= 30; seed++) {
      const s = place(newFight({ chars: ['asinello', 'babbo'], cpu: [null, level], seed }), 400, 400 + apart), [, b] = s.fighters; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = IN.LEFT; // he only walks at him
      for (let t = 0, hit = null; t < 20 && !hit; t++) { tap(s, t ? 0 : IN.SPECIAL, cpuInput(s, 1)); hit = s.events.find((e) => e.type === 'hit'); if (hit?.blocked) guards += 1; else if (hit) { hits += 1; assert.ok(b.ai.seen === 'raglio' && b.ai.caught, `${level}, ${apart}`); } }
    }
    assert.ok(hits > 0 && guards > 0, `${level}: ${hits} and ${guards}`);
  }
});
test('who can do nothing at the end of his move is struck before he can guard, as often as the level says, and by nobody who would come too late', () => {
  const struck = (level, apart, left, nail = null, [id, move] = nail === null ? ['madonna', 'strisciata'] : ['giuseppe', 'H']) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = place(newFight({ chars: [id, 'gesu'], cpu: [null, level], seed }), 400, 400 + apart), [a, b] = s.fighters, m = getChar(id).moves[move]; b.carisma.used = true;
      cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; if (nail !== null) s.hazards.push({ owner: 0, move: 'chiodo', x: b.x - nail, y: 0, w: 24, h: 14, life: 600 }); Object.assign(a, { action: 'attack', moveId: move, moveConnect: 'block', actionTick: m.startup + m.active + m.recovery - left }); // nothing but the guard and the answer
      for (let t = 0, hit = null; t < 30 && !hit; t++) { tap(s, IN.LEFT, cpuInput(s, 1)); hit = s.events.find((e) => e.type === 'hit'); if (hit) { assert.equal(hit.blocked, false, `${level}, seed ${seed}`); n += 1; } }
    }
    return n / 2;
  };
  for (const [level, { punishPct }] of Object.entries(CPU_LEVELS)) { near(struck(level, 90, 14), punishPct); near(struck(level, 160, 14), punishPct); assert.deepEqual([struck(level, 90, 4), struck(level, 400, 14)], [0, 0], level); }
  // a nail stops him where he would have to walk on it, and only there: not when he gets to the other one from where he is, nor behind the other one
  const { punishPct } = CPU_LEVELS.inquisitore; near(struck('inquisitore', 90, 14, 60), punishPct); near(struck('inquisitore', 160, 14, 200), punishPct); assert.equal(struck('inquisitore', 160, 14, 60), 0);
});
test('an attack from the air is guarded too, as often as one from the ground', () => {
  const jumpIn = (a, b, t) => (t === 0 ? IN.UP | IN.RIGHT
    : a.action === 'jump' && a.vy < -4 && Math.abs(a.x - b.x) < 130 && !a.airAttackUsed ? IN.HEAVY : 0);
  for (const level of ['parroco', 'inquisitore']) near(guarded(level, 660, jumpIn), CPU_LEVELS[level].blockPct);
});
test('a blow that landed is followed at once, as often as the level says', () => {
  // L'Asinello: his blows are so short that no level but the hardest would decide again before the end of one
  const goesOn = (level) => {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = place(newFight({ chars: ['asinello', 'babbo'], cpu: [level, null], seed }), 400, 480), [a] = s.fighters;
      tap(s, IN.LIGHT); assert.equal(a.moveId, 'L1');
      while (a.moveId === 'L1') tap(s, cpuInput(s, 0));
      if (a.moveId === 'L2') n += 1;
    }
    return n / 2;
  };
  for (const level of ['chierichetto', 'parroco']) near(goesOn(level), CPU_LEVELS[level].chainPct);
});
test('a blow that the armor of the other took is followed too, by whoever has not chosen to guard: and the next one breaks it', () => {
  for (const level of ['parroco', 'inquisitore']) {
    let n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = place(newFight({ chars: ['gesu', 'giuseppe'], cpu: [level, null], seed }), 400, 480), [a, b] = s.fighters; let broke = false;
      tap(s, IN.LIGHT, IN.HEAVY); while (a.moveId === 'L1') tap(s, cpuInput(s, 0));
      assert.equal(b.armorUsed, 1); if (a.moveId !== 'L2') continue;
      n += 1; while (a.moveId === 'L2') { tap(s); broke ||= s.events.some((e) => e.type === 'armorBreak'); } assert.ok(broke, `seed ${seed}`);
    }
    near(n / 2, (CPU_LEVELS[level].chainPct * (100 - CPU_LEVELS[level].blockPct)) / 100);
  }
});
test('no super on somebody it cannot touch', () => {
  const supers = (action) => {
    let n = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = place(newFight({ cpu: ['inquisitore', null], seed }), 400, 500), [a, o] = s.fighters;
      a.meter = 1000; o.action = action;
      if (cpuInput(s, 0) & IN.SUPER) n += 1;
    }
    return n;
  };
  assert.ok(supers('idle') > 40); assert.equal(supers('getup'), 0, 'it would land when he is up: but he is given room');
  for (const action of ['knockdown', 'down', 'risorge']) assert.equal(supers(action), 0, action);
});
test('who has an answer of his own to what is thrown presses it when he is free to, and guards if he is not; one roll for each thing', () => {
  for (const [level, least, most] of [['inquisitore', 36, 60], ['chierichetto', 1, 20]]) {
    let answers = 0, guards = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = place(newFight({ chars: ['gesu', 'babbo'], cpu: [null, level], seed }), 400, 700), [, b] = s.fighters; tap(s, IN.SPECIAL, 0); while (!s.projectiles.length) step(s, [0, 0]);
      Object.assign(b, { action: 'hitstun', stun: 6, ai: null }); while (!b.ai) cpuInput(s, 1); Object.assign(b.ai, { until: 1e9, hold: 0, seen: null, answers: true }); // he has not answered the one before
      for (let t = 0; t < 40; t++) { const free = isActionable(b), bits = cpuInput(s, 1); if (bits & IN.SPECIAL) { assert.ok(free, `seed ${seed}, tick ${t}`); answers += 1; } if (!free && bits & IN.RIGHT) guards += 1; step(s, [0, bits]); }
    }
    assert.ok(answers >= least && answers <= most && guards > 0, `${level}: ${answers} of 60, ${guards}`);
  }
});
test('what is thrown is seen from the wind-up, and it is one throw until it is gone: guarded as often as the level says', () => {
  for (const [level, { blockPct }] of Object.entries(CPU_LEVELS)) {
    let early = 0, hits = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = place(newFight({ chars: ['bue', 'gesu'], cpu: [null, level], seed }), 400, 700), [, b] = s.fighters; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; b.ai.room = 1e9; // he gives room, or he would jump it
      let bits = 0, hit = null; for (let t = 0; t < 60 && !hit; t++) { bits = cpuInput(s, 1); if (t === 15 && bits === (IN.RIGHT | IN.DOWN)) early += 1; step(s, [t ? 0 : IN.SPECIAL | IN.SW_UP, bits]); hit = s.events.find((e) => e.type === 'hit'); }
      assert.equal(hit?.move, 'zoccolata'); if (!hit.blocked) hits += 1;
    }
    near(early / 2, blockPct); near(100 - hits / 2, blockPct);
  }
});
test('his own answer is for what it gets by: La Madonna slides under a present, not into what flies along the floor, and nobody answers too late', () => {
  const answered = (chars, bits, apart) => {
    let n = 0; for (let seed = 1; seed <= 40; seed++) {
      const s = place(newFight({ chars, cpu: [null, 'inquisitore'], seed }), 400, 400 + apart), [, b] = s.fighters; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; let did = false, over = false;
      for (let t = 0; t < 70 && !over; t++) { const his = cpuInput(s, 1); did ||= !!(his & IN.SPECIAL); step(s, [t ? 0 : bits, his]); over = did || s.events.some((e) => e.type === 'hit'); }
      n += did;
    }
    return n;
  };
  const PRESENT = IN.SPECIAL, ZOCCOLATA = IN.SPECIAL | IN.SW_UP; // and the fish, too
  assert.ok(answered(['babbo', 'madonna'], PRESENT, 420) >= 24); assert.equal(answered(['bue', 'madonna'], ZOCCOLATA, 300), 0);
  assert.ok(answered(['gesu', 'babbo'], PRESENT, 320) >= 24); assert.ok(answered(['babbo', 'bue'], PRESENT, 420) >= 24); assert.equal(answered(['babbo', 'bue'], PRESENT, 110), 0);
});
test('what runs along the floor is jumped over by who has no move against it, forwards, in time, and not while he gives room', () => {
  const fate = (apart, room, by = 'gesu') => {
    const n = { jumped: 0, guarded: 0, hit: 0 }; for (let seed = 1; seed <= 40; seed++) {
      const s = place(newFight({ chars: ['bue', by], cpu: [null, 'inquisitore'], seed }), 400, 400 + apart), [, b] = s.fighters; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; if (room) b.ai.room = 1e9; let end = null, up = false;
      for (let t = 0; t < 70 && !end; t++) { step(s, [t ? 0 : IN.SPECIAL | IN.SW_UP, cpuInput(s, 1)]); up ||= b.action === 'jump' && b.vx < 0; const e = s.events.find((x) => x.type === 'hit' && x.attacker === 0); if (e) end = e.blocked ? 'guarded' : 'hit'; else if (up && b.y === 0 && !s.projectiles.length) end = 'jumped'; }
      if (end) n[end] += 1;
    }
    return n;
  };
  for (const by of ['gesu', 'giuseppe', 'madonna']) { const n = fate(300, false, by); assert.ok(n.jumped >= 24 && !n.guarded, `${by} ${JSON.stringify(n)}`); }
  assert.ok(fate(100, false).guarded >= 24); assert.ok(fate(300, true).guarded >= 24);
});
// One thing after another is thrown at a computer that begins 400 away: how many of 40 get to where their quick punch reaches, and what becomes of the things that get to them before that.
function closes(level, him, by) {
  const n = { there: 0, guarded: 0, struck: 0 }, { commands: { stand }, moves } = getChar(him), { hitbox } = moves[stand.light], reach = hitbox.x + (hitbox.w + getChar(by).stats.w) / 2;
  for (let seed = 1; seed <= 40; seed++) {
    const s = place(newFight({ chars: [by, him], cpu: [null, level], seed }), 500, 900), [a, b] = s.fighters;
    for (let t = 0; t < 600; t++) {
      step(s, [t % 6 ? 0 : IN.SPECIAL, cpuInput(s, 1)]); a.hp = HP(s, 0); b.hp = HP(s, 1); // nobody goes down for good
      if (Math.abs(a.x - b.x) < reach) { n.there += 1; break; }
      for (const e of s.events) if (e.type === 'hit' && e.attacker === 0) n[e.blocked ? 'guarded' : 'struck'] += 1;
    }
  }
  return n;
}
const WITHOUT = ['gesu', 'giuseppe', 'germano'], THROWERS = ['babbo', 'gesu', 'giuseppe', 'madonna', 'germano'];
test('who has no answer of his own to one thing after another gets to who throws them, on the hardest level', () => {
  for (const him of WITHOUT) for (const by of THROWERS) { assert.equal(getChar(him).ai.vsProjectile, undefined); const { there } = closes('inquisitore', him, by); assert.ok(there >= 28, `${him} against ${by}: ${there} of 40`); }
});
test('who likes to stay far gets there too, most times: he does not go back between one thing and the next', () => {
  for (const him of ['margherita', 'padrepio']) { const there = THROWERS.reduce((n, by) => n + closes('inquisitore', him, by).there, 0); assert.ok(there >= 120, `${him}: ${there} of 200`); }
});
test('and on his way he is struck by few of them: he guards what gets to him', () => {
  let guarded = 0, struck = 0; for (const him of WITHOUT) for (const by of THROWERS) { const n = closes('inquisitore', him, by); guarded += n.guarded; struck += n.struck; }
  assert.ok(struck < 0.4 * (struck + guarded), `struck by ${struck}, guarded ${guarded}`);
});
test('there his quick punch is for what has not left the hands of the thrower: it lands, and he is not struck in the middle of it', () => {
  let landed = 0, traded = 0; for (const him of WITHOUT) for (const by of THROWERS) for (let seed = 1; seed <= 10; seed++) {
    const s = place(newFight({ chars: [by, him], cpu: [null, 'inquisitore'], seed }), 500, 760), [a, b] = s.fighters, quick = getChar(him).commands.stand.light;
    for (let t = 0; t < 600; t++) { const was = b.moveId; step(s, [t % 6 ? 0 : IN.SPECIAL, cpuInput(s, 1)]); a.hp = HP(s, 0); b.hp = HP(s, 1); for (const e of s.events) if (e.type === 'hit' && !e.blocked) { if (e.attacker === 1 && e.move === quick) landed += 1; else if (e.attacker === 0 && was === quick) traded += 1; } }
  }
  assert.ok(landed > 300 && traded < 0.2 * landed, `${landed} land, ${traded} traded`);
});
test('nobody stays in his glory while a thing that he has seen flies at him, on the hardest level', () => {
  for (const him of ['babbo', 'gesu', 'giuseppe', 'madonna']) for (let seed = 1; seed <= 20; seed++) {
    const s = place(newFight({ chars: ['germano', him], cpu: [null, 'inquisitore'], seed }), 400, 800), [, b] = s.fighters; tap(s, IN.SPECIAL); while (!s.projectiles.length) tap(s);
    tap(s, 0, IN.HEAVY | IN.LOW_HEAVY); assert.equal(b.moveId, 'glory'); while (!b.ai?.seen) tap(s, 0, cpuInput(s, 1)); if (b.ai.caught) continue;
    for (let t = 0; t < 3; t++) tap(s, 0, cpuInput(s, 1)); assert.notEqual(b.moveId, 'glory', `${him}, seed ${seed}`);
  }
});
test('who has an answer of his own, and is too late for it, does not go back before the thing that flies at him: he goes to meet it, and guards it', () => {
  for (const him of ['babbo', 'asinello', 'bue', 'madonna']) {
    const { stats: { w }, commands: { special }, moves, ai } = getChar(him); let unhurt = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = place(newFight({ chars: ['germano', him], cpu: [null, 'inquisitore'], seed }), 400, 800), [, b] = s.fighters; tap(s, IN.SPECIAL); while (!s.projectiles.length) tap(s);
      const [p] = s.projectiles; p.x = b.x - (p.w + w) / 2 - p.vx * moves[special[ai.vsProjectile]].startup; // one tick too near
      let struck = false; while (s.projectiles.some((q) => q === p && q.x < b.x)) {
        tap(s, 0, cpuInput(s, 1)); struck ||= s.events.some((e) => e.type === 'hit' && !e.blocked);
        if (!b.ai.caught) assert.ok(b.x <= 800 || b.action === 'blockstun', `${him}, seed ${seed}: back to ${b.x}`);
      }
      assert.ok(!struck || b.ai.caught, `${him}, seed ${seed}`); if (!struck) unhurt += 1; // who has not seen it may be
    }
    assert.ok(unhurt >= 24, `${him}: ${unhurt} of 40`); // guarded, or gone over who is so low
  }
});
// How many of 6 matches one thing thrown again and again wins.
function wins(by, him, bits) {
  let n = 0; for (let seed = 1; seed <= 6; seed++) { const s = newFight({ chars: [by, him], cpu: [null, 'inquisitore'], seed }), [a, b] = s.fighters; for (let t = 0; s.phase !== 'matchEnd'; t++) step(s, [t % 6 ? 0 : bits(a.x < b.x), cpuInput(s, 1)]); n += s.result.winner === 0; }
  return n;
}
const THROWN = () => IN.SPECIAL, FORWARD = (right) => IN.SPECIAL | (right ? IN.SW_RIGHT : IN.SW_LEFT);
test('and so one thing after another does not beat the hardest computer, whoever it has in its hands: Babbo Natale the hammer, La Madonna the washing machine', () => {
  assert.ok(wins('giuseppe', 'babbo', THROWN) <= 2); assert.ok(wins('mario', 'madonna', FORWARD) <= 2);
});
// How many of 40 times Babbo Natale goes down his chimney for one thing thrown at him, from `apart` away: he does nothing but guard and answer.
function gone(by, bits, level, apart = 320) {
  let n = 0; for (let seed = 1; seed <= 40; seed++) {
    const s = place(newFight({ chars: [by, 'babbo'], cpu: [null, level], seed }), 400, 400 + apart), [a, b] = s.fighters; if (bits & IN.SUPER) a.meter = RULES.METER_MAX; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0;
    for (let t = 0; !t || a.action === 'attack' || s.projectiles.length; t++) { const his = cpuInput(s, 1); if (his & IN.SPECIAL) { n += 1; break; } step(s, [t ? 0 : bits, his]); }
  }
  return n;
}
test('nobody goes down a chimney to come up before the next one: Babbo Natale does it for a fish, and not for a hammer, a fist on the table or a hoof, that are there again before he is himself', () => {
  const QUICK = [['giuseppe', IN.SPECIAL], ['germano', IN.SPECIAL | IN.SW_LEFT], ['bue', IN.SPECIAL | IN.SW_UP]];
  assert.ok(gone('gesu', IN.SPECIAL, 'inquisitore') >= 24); for (const [by, bits] of QUICK) assert.equal(gone(by, bits, 'inquisitore'), 0, by);
  for (const [by, bits] of QUICK) assert.ok(gone(by, bits, 'parroco') > 0, by); // there he does not look so far
});
test('but a super is not thrown again and again: for that he goes down wherever it comes from', () => {
  for (const apart of [320, 440, 480, 520]) assert.ok(gone('mario', IN.SUPER, 'inquisitore', apart) >= 24, `from ${apart}`);
});
test('Mario walks through what flies at him, on the hardest level: he begins nothing in which it would not sink into his belly, and one thing after another does not beat him', () => {
  let through = 0; for (const by of ['babbo', 'gesu', 'germano']) for (let seed = 1; seed <= 20; seed++) {
    const s = place(newFight({ chars: [by, 'mario'], cpu: [null, 'inquisitore'], seed }), 400, 640), [, b] = s.fighters; tap(s, IN.SPECIAL); cpuInput(s, 1); if (b.ai.caught) continue; // he has not seen it
    for (let hit = null; !hit;) { tap(s, 0, cpuInput(s, 1)); assert.equal(b.action, 'walkF', `${by}, seed ${seed}`); hit = s.events.find((e) => e.type === 'hit'); if (hit) assert.ok(hit.armored); }
    through += 1;
  }
  assert.ok(through >= 36, `${through} of 60`); assert.ok(wins('babbo', 'mario', THROWN) <= 2); assert.ok(wins('mario', 'mario', THROWN) <= 2);
});
test('on the levels below nobody does: it takes no roll, and they play as they did', () => {
  for (const level of ['chierichetto', 'parroco']) {
    const s = place(newFight({ chars: ['giuseppe', 'gesu'], cpu: [null, level], seed: 3 }), 500, 800); cpuInput(s, 1); s.fighters[1].ai.until = 1e9; tap(s, IN.SPECIAL); // nothing but the guard to roll for
    const once = { rng: s.rng }; nextRandom(once); cpuInput(s, 1); assert.equal(s.fighters[1].ai.seen, 'proj@martello', level); assert.equal(s.rng, once.rng, level); assert.equal(s.fighters[1].ai.goes, false, level);
  }
});
