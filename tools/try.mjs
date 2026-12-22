// For a branch of trials only: variants of the numbers and of the computer, each on the pairs it names, several at once.
//   node tools/try.mjs            all of tools/variants.mjs     node tools/try.mjs --one <i> <pair>   one, for the pool below
import { spawn } from 'node:child_process';
import os from 'node:os';
import { VARIANTS } from './variants.mjs';

const args = process.argv.slice(2);
if (args[0] === '--one') {
  const v = VARIANTS[+args[1]], [a, b] = args[2].split('-'), seeds = +process.env.SEEDS || (v.seeds ?? 1000); globalThis.TRY = v.ai ?? {};
  const C = {}; for (const id of ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna']) C[id] = (await import(`../src/data/characters/${id}.js`)).default;
  v.change?.(C); // before the roster freezes them
  const { simulateMatch } = await import('../test/helpers/sim.js'); let wins = 0, drawn = 0, rounds = 0, won = 0;
  for (let seed = 1; seed <= seeds; seed++) for (const side of [0, 1]) {
    const { winner } = simulateMatch({ chars: side ? [b, a] : [a, b], seed, watch: (s) => { for (const e of s.events) if (e.type === 'roundEnd' && e.winner !== null) { rounds += 1; if (e.winner === side) won += 1; } } });
    if (winner === null) drawn += 1; else if (winner === side) wins += 1;
  }
  console.log(JSON.stringify({ i: +args[1], pair: args[2], win: (100 * (wins + drawn / 2)) / (2 * seeds), rounds: (100 * won) / rounds, n: 2 * seeds }));
} else {
  const jobs = VARIANTS.flatMap((v, i) => v.pairs.map((p) => [i, p])), out = []; const t0 = Date.now();
  await Promise.all(Array.from({ length: os.cpus().length }, async () => {
    while (jobs.length) { const [i, p] = jobs.shift(); await new Promise((done) => { const c = spawn(process.execPath, ['tools/try.mjs', '--one', i, p]); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.stderr.on('data', (d) => { s += d; }); c.on('close', () => { try { out.push(JSON.parse(s)); } catch { console.log('FAILED', VARIANTS[i].name, p, s.slice(0, 400)); } done(); }); }); }
  }));
  for (const [i, v] of VARIANTS.entries()) console.log(`TRY ${v.name.padEnd(46)} ${v.pairs.map((p) => { const r = out.find((x) => x.i === i && x.pair === p); return r ? `${p} ${r.win.toFixed(1)} (rounds ${r.rounds.toFixed(1)})` : `${p} -`; }).join(' | ')}`);
  console.log(`TRY ${Math.round((Date.now() - t0) / 1000)} s, ${os.cpus().length} at once`);
}
