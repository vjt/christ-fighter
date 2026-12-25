// What the Scala Santa and a duel are worth (src/sim/score.js), with the computer in the place of the player. It measures, it asserts nothing.
//   node tools/points.mjs [climbs]      so many climbs of each saint, for each level and for each way to play (default 40)
import { performance } from 'node:perf_hooks';
import { CPU_LEVELS } from '../src/ai/levels.js';
import { ROSTER_ORDER } from '../src/data/roster.js';
import { judge } from '../src/sim/judge.js';
import { climb, fought } from '../test/helpers/climb.js';

const climbs = Number(process.argv[2]) || 40, levels = Object.keys(CPU_LEVELS), num = (n) => Math.round(n).toLocaleString('de-DE'), at = (all, share) => all[Math.min(all.length - 1, Math.floor(share * all.length))];
const pad = (cells) => cells.map((c, i) => (i ? String(c).padStart(11) : String(c).padEnd(14))).join(''); let longest = null, slowest = null;
for (const level of levels) {
  console.log(`\nSCALA SANTA, ${level}\n${pad(['plays as', 'worst', '1 in 10', 'half', '9 in 10', 'best', 'won, half', 'to the top'])}`);
  for (const as of levels) {
    const all = []; let tops = 0;
    for (const saint of ROSTER_ORDER) for (let seed = 1; seed <= climbs; seed++) {
      const c = climb({ saint, level, as, seed }), ticks = c.all.reduce((n, m) => n + m.words.length, 0), bytes = JSON.stringify(c.run).length; all.push({ points: c.points, won: c.all.filter((m) => m.state.result.winner === 0).length }); tops += c.top;
      if (!longest || ticks > longest.ticks) longest = { ticks, bytes, matches: c.all.length, run: c.run }; if (!slowest || bytes > slowest.bytes) slowest = { ticks, bytes, matches: c.all.length };
    }
    const points = all.map((c) => c.points).sort((a, b) => a - b), won = all.map((c) => c.won).sort((a, b) => a - b); console.log(pad([as, ...[0, 0.1, 0.5, 0.9, 1].map((s) => num(at(points, s))), at(won, 0.5), `${Math.round((100 * tops) / all.length)}%`]));
  }
}
// For each saint, whom he meets does not count here: it is said how far apart they are.
console.log(`\nA duel that is won, by the rounds that it took\n${pad(['level', '2: least', 'half', 'most', '3: least', 'half', 'most'])}`);
for (const level of levels) {
  const by = { 2: [], 3: [], 4: [], 5: [] };
  for (const saint of ROSTER_ORDER) for (const rival of ROSTER_ORDER) for (let seed = 1; seed <= Math.ceil(climbs / 4); seed++) { const { state, worth } = fought({ saint, rival, level, as: 'inquisitore', seed }); if (state.result.winner === 0) by[state.round].push(worth); }
  for (const all of Object.values(by)) all.sort((a, b) => a - b); console.log(pad([level, ...[2, 3].flatMap((n) => (by[n].length ? [0, 0.5, 1].map((s) => num(at(by[n], s))) : ['-', '-', '-']))])); if (by[4].length + by[5].length) console.log(`  in four or five rounds: ${[...by[4], ...by[5]].map(num).join(', ')}`);
}
const times = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); judge(longest.run); times.push(performance.now() - t0); } times.sort((a, b) => a - b); delete longest.run;
console.log(`\nthe longest climb: ${JSON.stringify(longest)}, played again in ${times[3].toFixed(0)} ms (the first time ${Math.max(...times).toFixed(0)})\nthe most bytes: ${JSON.stringify(slowest)}`);
