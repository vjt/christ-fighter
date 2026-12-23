import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { CPU_LEVELS } from '../../src/ai/levels.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { getMove, strikes } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

// The computer gives room: after a string of its own, after it was hit, and until who was thrown down is up and has breathed.
const LEVELS = ['chierichetto', 'parroco', 'inquisitore'], ORDERS = ROSTER_ORDER.map((a, i) => [a, ROSTER_ORDER[(i + 1) % 6]]);
const blow = (f) => f.action === 'attack' && strikes(getMove(f)); // while he gives room he may well stand still for his Trasfigurazione, or call his doubles
const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const fight = (level, chars, seed, x = [500, 620]) => { const s = place(newFight({ chars, cpu: [null, level], seed }), ...x); s.fighters.forEach((f) => { f.carisma.used = true; }); return s; };
// `me(s)`: what the player does. What is seen at every tick of the first round.
function watch(s, me, ticks = 1500) {
  const seen = [];
  for (let t = 0; t < ticks && s.phase === 'fight'; t++) { step(s, [me(s), cpuInput(s, 1)]); const [a, b] = s.fighters; seen.push({ dist: Math.abs(a.x - b.x), on: blow(b), move: b.moveId, lies: ['knockdown', 'down', 'getup'].includes(a.action), hp: a.hp }); a.hp = getChar(a.charId).stats.hp; }
  return seen;
}
// from the end of each attack to the next one
function gaps(seen) { const all = []; let end = null; seen.forEach(({ on }, i) => { if (on && end !== null) { all.push(i - end); end = null; } if (!on && seen[i - 1]?.on) end = i; }); return all; }

test('after a string of its own it goes away for as long as its level says, and comes back', () => {
  const by = LEVELS.map((level) => mid(ORDERS.flatMap((chars, i) => gaps(watch(fight(level, chars, i + 1), () => 0)))));
  LEVELS.forEach((level, i) => assert.ok(by[i] >= CPU_LEVELS[level].room, `${level}: ${by}`)); assert.ok(by[0] > by[1] && by[1] > by[2], String(by));
  for (const chars of ORDERS) {
    const seen = watch(fight('parroco', chars, 3), () => 0), away = seen.filter(({ dist }) => dist > 150).length; assert.ok(away > 0.2 * seen.length && gaps(seen).length >= 5, `${chars}: away ${away} of ${seen.length}, ${gaps(seen).length} attacks`);
  }
});
test('it is for a player: another computer gets no room, and the two fight as hard as they can', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'], cpu: ['parroco', 'parroco'], seed: 4 }), 500, 620); let ends = 0, was = false;
  for (let t = 0; t < 900 && s.phase === 'fight'; t++) { step(s, [cpuInput(s, 0), cpuInput(s, 1)]); const on = s.fighters[1].action === 'attack'; if (was && !on) ends += 1; was = on; assert.equal(s.fighters[1].ai.room, 0); }
  assert.ok(ends > 5, `${ends}`);
});
test('nobody strikes who lies on the floor, nor at once when he gets up', () => {
  for (const level of LEVELS) for (const chars of ORDERS) {
    const s = fight(level, chars, 2, [500, 640]), [a, b] = s.fighters; Object.assign(a, { action: 'down', actionTick: 0 });
    let up = null, first = null; for (let t = 0; t < 600 && first === null; t++) { step(s, [0, cpuInput(s, 1)]); if (up === null && a.action === 'idle') up = t; if (blow(b)) first = t; }
    assert.ok(up !== null && first - up >= CPU_LEVELS[level].room, `${level} ${chars}: ${first - up}`);
  }
});
test('it goes away after a blow too; with the wall behind there is no room to give, and it fights', () => {
  for (const [x, away] of [[[500, 600], true], [[STAGE.WALL_R - 100, STAGE.WALL_R], false]]) {
    let far = 0, struck = 0; for (let seed = 1; seed <= 20; seed++) {
      const s = fight('chierichetto', ['babbo', 'gesu'], seed, x), [a, b] = s.fighters; Object.assign(b, { action: 'hitstun', stun: 3, comboMoves: ['L1'] }); let went = false, hit = false;
      for (let t = 0; t < CPU_LEVELS.chierichetto.room; t++) { step(s, [0, cpuInput(s, 1)]); went ||= Math.abs(a.x - b.x) > 150; hit ||= blow(b); }
      far += went; struck += hit;
    }
    if (away) assert.deepEqual([far, struck], [20, 0]); else assert.ok(struck >= 10, `${struck} of 20`);
  }
});
test('it gives none for what was thrown at it from far away', () => {
  for (const [move, room] of [['regalo', false], ['L1', true]]) { const s = fight('parroco', ['babbo', 'gesu'], 1), [, b] = s.fighters; Object.assign(b, { action: 'hitstun', stun: 3, comboMoves: [move] }); for (let t = 0; t < 6; t++) step(s, [0, cpuInput(s, 1)]); assert.equal(b.ai.room > s.tick, room, move); }
});
test('who is dizzy, stands still for his Trasfigurazione or is open gets no room', () => {
  const how = { nothing: {}, dizzy: { action: 'dizzy', stun: 110 }, still: { action: 'attack', moveId: 'glory', actionTick: 60 }, open: { charId: 'babbo', action: 'attack', moveId: 'comignolo', actionTick: 30 } }, went = {};
  for (const [name, is] of Object.entries(how)) { went[name] = 0; for (let seed = 1; seed <= 20; seed++) {
    const s = fight('inquisitore', ['babbo', 'giuseppe'], seed, [500, 630]), [a, b] = s.fighters; Object.assign(b, { action: 'hitstun', stun: 1, comboMoves: ['L1'] }); Object.assign(a, is);
    let hit = false; for (let t = 0; t < CPU_LEVELS.inquisitore.room; t++) { step(s, [0, cpuInput(s, 1)]); hit ||= blow(b); } went[name] += hit;
  } }
  assert.equal(went.nothing, 0); for (const name of ['dizzy', 'still', 'open']) assert.ok(went[name] >= 15, JSON.stringify(went));
});
test('while it gives room it does not strike who is spent at the end of a move either', () => {
  const { strisciata } = getChar('madonna').moves, struck = (room) => {
    let n = 0; for (let seed = 1; seed <= 60; seed++) {
      const s = fight('inquisitore', ['madonna', 'gesu'], seed, [400, 490]), [a, b] = s.fighters; cpuInput(s, 1); b.ai.room = s.tick + room;
      Object.assign(a, { action: 'attack', moveId: 'strisciata', moveConnect: 'block', actionTick: strisciata.startup + strisciata.active + strisciata.recovery - 14 });
      let hit = false; for (let t = 0; t < 14; t++) { step(s, [0, cpuInput(s, 1)]); hit ||= blow(b); } n += hit;
    }
    return n;
  };
  assert.equal(struck(20), 0); assert.ok(struck(0) >= 30, `${struck(0)} of 60`);
});
test('after a move that hits nobody it goes on at once', () => {
  for (const [move, room] of [['moltiplica', false], ['pesce', true]]) {
    const s = fight('parroco', ['babbo', 'gesu'], 1, [300, 1100]), b = s.fighters[1]; Object.assign(b, { action: 'attack', moveId: move, actionTick: 2 }); while (b.action === 'attack') step(s, [0, cpuInput(s, 1)]); step(s, [0, cpuInput(s, 1)]);
    assert.equal(b.ai.room > s.tick, room, move);
  }
});
test('a new round begins with nothing in its mind of the one before', () => {
  const s = fight('parroco', ['babbo', 'gesu'], 1), [a, b] = s.fighters; for (let t = 0; t < 200 || !b.ai.busy; t++) { a.hp = getChar('babbo').stats.hp; b.hp = getChar('gesu').stats.hp; step(s, [t % 20 ? 0 : IN.LIGHT, cpuInput(s, 1)]); }
  s.timer = 1; while (s.round === 1) { step(s, [0, cpuInput(s, 1)]); } assert.equal(b.ai, null); while (s.phase !== 'fight') step(s, [0, cpuInput(s, 1)]); step(s, [0, cpuInput(s, 1)]); assert.deepEqual([b.ai.room, b.ai.busy], [0, false]);
});
test('while it walks away it guards as often as its level says, and not always', () => {
  for (const level of ['chierichetto', 'parroco']) {
    let blocked = 0, all = 0; for (let seed = 1; seed <= 300; seed++) {
      const s = fight(level, ['babbo', 'babbo'], seed, [500, 610]), b = s.fighters[1]; Object.assign(b, { action: 'hitstun', stun: 1, comboMoves: ['L1'] }); let hit = null;
      for (let t = 0; t < 60 && !hit; t++) { step(s, [t === 4 ? IN.LOW_HEAVY : 0, cpuInput(s, 1)]); hit = s.events.find((e) => e.type === 'hit' && e.attacker === 0); }
      if (hit) { all += 1; if (hit.blocked) blocked += 1; }
    }
    assert.ok(all > 200, `${all} landed`); assert.ok(Math.abs((100 * blocked) / all - CPU_LEVELS[level].blockPct) <= 9, `${level}: ${blocked} of ${all}`);
  }
});
test('CHIERICHETTO is beaten by who has never played, and presses buttons as they come', () => {
  const BUTTONS = [IN.LIGHT, IN.HEAVY, IN.LOW_LIGHT, IN.LOW_HEAVY, IN.SPECIAL, IN.SUPER], WAYS = [0, IN.LEFT, IN.RIGHT, IN.DOWN, IN.UP]; let won = 0, all = 0;
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) {
    const s = createMatch({ chars: [a, b], cpu: [null, 'chierichetto'], seed: 11 }); let dice = 5, turn = 0, press = 0, way = 0;
    const roll = (n) => { dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0; return Math.floor((dice / 2 ** 32) * n); };
    while (s.phase !== 'matchEnd' && s.phase !== 'finish') {
      let bits = 0; if (s.tick >= turn) { way = WAYS[roll(WAYS.length)]; turn = s.tick + 15 + roll(45); } if (s.tick >= press) { bits = BUTTONS[roll(BUTTONS.length)]; press = s.tick + 8 + roll(17); }
      step(s, [way | bits, cpuInput(s, 1)]);
    }
    all += 1; if ((s.finish ?? s.result).winner === 0) won += 1;
  }
  assert.ok(won >= 0.9 * all, `${won} of ${all}`);
});
