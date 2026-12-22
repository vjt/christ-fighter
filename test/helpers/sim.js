import { cpuInput } from '../../src/ai/cpu.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { getChar } from '../../src/data/roster.js';

export function newFight(opts = {}) {
  const s = createMatch(opts);
  while (s.phase !== 'fight') step(s, [0, 0]);
  return s;
}
export function run(state, n, a = 0, b = 0) {
  for (let i = 0; i < n; i++) step(state, [a, b]);
  return state;
}
export function tap(state, a = 0, b = 0) { return step(state, [a, b]); }
export function place(state, x0, x1) {
  state.fighters[0].x = x0;
  state.fighters[1].x = x1;
  return state;
}
export function HP(state, i) { return getChar(state.fighters[i].charId).stats.hp; }
export function runCollect(state, n, a = 0, b = 0) {
  const ev = [];
  for (let i = 0; i < n; i++) { step(state, [a, b]); ev.push(...state.events); }
  return ev;
}

// Both sides played by cpuInput, to 'matchEnd'. roundTicks: the length of every fight phase.
// `watch(state)` is called after every step.
export function simulateMatch({ chars = ['babbo', 'gesu'], cpu = ['parroco', 'parroco'], seed = 1, watch = null } = {}) {
  const s = createMatch({ chars, cpu, seed });
  const roundTicks = [];
  let fightTicks = 0;
  for (let i = 0; i < 30000; i++) {
    if (s.phase === 'matchEnd') return { winner: s.result.winner, ticks: s.tick, roundTicks, state: s };
    const before = s.phase;
    step(s, [cpuInput(s, 0), cpuInput(s, 1)]);
    if (watch) watch(s);
    if (before === 'fight') fightTicks += 1;
    if (before === 'fight' && s.phase !== 'fight') { roundTicks.push(fightTicks); fightTicks = 0; }
  }
  throw new Error(`match did not end (${JSON.stringify({ chars, cpu, seed })})`);
}

// What a player could see of the simulation. A new field of the state does not touch it.
export const behaviourOf = (s) => [s.tick, s.rng, s.phase, s.round, s.timer, s.wins,
  s.fighters.map((f) => [f.x, f.y, f.hp, f.meter, f.action, f.actionTick, f.moveId, f.facing]),
  s.projectiles.map((p) => [p.owner, p.x, p.y])];

// Every pair of `ids`, seeds 1..`seeds`, each seed from both sides. `median`: the length of a fight phase, in
// ticks; `share`: the percentage of all his matches that a fighter won.
export function roundRobin({ ids, seeds, cpu = 'parroco' }) {
  const pairs = [], won = {}, played = {};
  for (const id of ids) { won[id] = 0; played[id] = 0; }
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i], b = ids[j], wins = { [a]: 0, [b]: 0 }, rounds = [];
      let drawn = 0;
      for (let seed = 1; seed <= seeds; seed++) {
        for (const chars of [[a, b], [b, a]]) {
          const r = simulateMatch({ chars, cpu: [cpu, cpu], seed });
          if (r.winner === null) drawn += 1; else wins[chars[r.winner]] += 1;
          rounds.push(...r.roundTicks);
        }
      }
      rounds.sort((x, y) => x - y);
      for (const id of [a, b]) { won[id] += wins[id]; played[id] += 2 * seeds; }
      pairs.push({ a, b, winsA: wins[a], winsB: wins[b], drawn, median: rounds[Math.floor(rounds.length / 2)] });
    }
  }
  return { pairs, share: Object.fromEntries(ids.map((id) => [id, (100 * won[id]) / played[id]])) };
}

// Each of `ids` against himself, `matches` times: how many the one on the left won. Both have the same numbers, so
// what is far from half is an advantage of the side.
export function mirrors({ ids, matches, cpu = 'parroco' }) {
  return ids.map((id) => {
    let left = 0;
    for (let seed = 1; seed <= matches; seed++) if (simulateMatch({ chars: [id, id], cpu: [cpu, cpu], seed }).winner === 0) left += 1;
    return { id, left };
  });
}
