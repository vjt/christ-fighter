// The computer against itself. It measures, it asserts nothing.
//   node tools/balance.mjs [seeds] [--ids a,b,c]   every pair, each seed from both sides (default 100: 200 matches a pair),
//                                                  and as many matches of each against himself
//   node tools/balance.mjs [seeds] --why a b       one pair: how often each move started, how often it hit, the damage
//   --wide                                         on the wide stage of the trial page
import { STAGE } from '../src/sim/constants.js';
import { WIDE } from '../trial/camera.js';
import { ROSTER_ORDER } from '../src/data/roster.js';
import { mirrors, roundRobin, simulateMatch } from '../test/helpers/sim.js';

const args = process.argv.slice(2);
const seeds = /^\d+$/.test(args[0] || '') ? Number(args[0]) : 100;
const after = (flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.slice(i + 1); };
if (args.includes('--wide')) Object.assign(STAGE, WIDE);
const pct = (n, of) => `${Math.round((100 * n) / of)}%`;

const why = after('--why');
if (why) {
  const [a, b] = why, tally = { [a]: {}, [b]: {} }, wins = { [a]: 0, [b]: 0 };
  const row = (id, move) => (tally[id][move] ??= { started: 0, hits: 0, blocked: 0, damage: 0 });
  for (let seed = 1; seed <= seeds; seed++) {
    for (const chars of a === b ? [[a, b]] : [[a, b], [b, a]]) {
      const was = [null, null];
      const watch = (s) => {
        for (const f of s.fighters) {
          const now = f.action === 'attack' ? f.moveId : null, prev = was[f.idx];
          if (now && (!prev || prev.move !== now || f.actionTick < prev.at)) row(f.charId, now).started += 1;
          was[f.idx] = now && { move: now, at: f.actionTick };
        }
        for (const e of s.events) {
          if (e.type !== 'hit') continue;
          const r = row(chars[e.attacker], e.move);
          if (e.blocked) r.blocked += 1; else r.hits += 1;
          r.damage += e.damage;
        }
      };
      const { winner } = simulateMatch({ chars, seed, watch });
      if (winner !== null) wins[chars[winner]] += 1;
    }
  }
  console.log(`${a} ${wins[a]}, ${b} ${wins[b]}`);
  for (const id of new Set([a, b])) {
    const total = Object.values(tally[id]).reduce((n, r) => n + r.damage, 0);
    console.log(`\n${id.padEnd(12)}started    hit blocked  damage`);
    for (const [move, r] of Object.entries(tally[id]).sort((x, y) => y[1].damage - x[1].damage)) {
      console.log(`${move.padEnd(12)}${String(r.started).padStart(7)}${String(r.hits).padStart(7)}${String(r.blocked).padStart(8)}${pct(r.damage, total).padStart(8)}`);
    }
  }
} else {
  const ids = after('--ids')?.[0].split(',') || ROSTER_ORDER, t0 = performance.now();
  const { pairs, share } = roundRobin({ ids, seeds }), n = 2 * seeds, ms = performance.now() - t0;
  for (const p of pairs) console.log(`${`${p.a} - ${p.b}`.padEnd(22)}${pct(p.winsA, n).padStart(5)} ${pct(p.winsB, n).padStart(5)}  drawn ${p.drawn}  median ${p.median}`);
  console.log(`\nshare: ${Object.entries(share).map(([id, x]) => `${id} ${Math.round(x)}%`).join(', ')}`);
  console.log(`against himself, the one on the left: ${mirrors({ ids, matches: n }).map(({ id, left }) => `${id} ${pct(left, n)}`).join(', ')}`);
  console.log(`${n} matches a pair (an even pair moves by ±${Math.round(98 / Math.sqrt(n))} points), ${(ms / (pairs.length * n)).toFixed(1)} ms each`);
}
