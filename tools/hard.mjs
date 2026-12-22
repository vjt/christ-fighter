// How hard each opponent is for a person who presses buttons as they come, and what he is hit with.
//   node hard.mjs <dir> <opponents,..|all> [matches for each of the six he may play] [level] ["code that changes `c`, the data of the opponent, before the match"]
// Two of these at a time on the Pi, half of the opponents each. `as`: masher (any direction), keen (goes at him one time in two).
const [dir, who = 'all', n = '20', level = 'parroco', change = ''] = process.argv.slice(2); const at = (f) => import(`${dir}/src/${f}`);
if (change) for (const id of who.split(',')) new Function('c', change)((await at(`data/characters/${id}.js`)).default); // before the roster freezes it
const { createMatch } = await at('sim/match.js'), { step } = await at('sim/step.js'), { cpuInput } = await at('ai/cpu.js'), { ROSTER_ORDER } = await at('data/roster.js'), { IN } = await at('sim/constants.js');
const B = [IN.LIGHT, IN.HEAVY, IN.LOW_LIGHT, IN.LOW_HEAVY, IN.SPECIAL, IN.SUPER], D = [0, IN.LEFT, IN.RIGHT, IN.DOWN, IN.UP];
function player(seed, keen) {
  const roll = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; }; let press = 0, turn = 0, dir = 0;
  return (s) => {
    let b = 0; const [me, o] = s.fighters;
    if (s.tick >= turn) { dir = keen && roll() < 0.5 ? (o.x > me.x ? IN.RIGHT : IN.LEFT) : D[Math.floor(roll() * D.length)]; turn = s.tick + 15 + Math.floor(roll() * 45); }
    if (s.tick >= press) { b = B[Math.floor(roll() * B.length)]; press = s.tick + 8 + Math.floor(roll() * 17); }
    return dir | b;
  };
}
for (const b of who === 'all' ? ROSTER_ORDER : who.split(',')) for (const keen of [false, true]) {
  let won = 0, all = 0, rounds = 0, left = 0, got = 0, given = 0, sick = 0; const by = {};
  for (const a of ROSTER_ORDER) for (let k = 0; k < +n; k++) {
    const s = createMatch({ chars: [a, b], cpu: [null, level], seed: k * 104729 + 7 }), me = player(k * 31 + 5, keen); let guard = 0;
    while (s.phase !== 'matchEnd' && s.phase !== 'finish' && guard++ < 40000) {
      const ill = s.fighters[0].status.poison, hp = s.fighters[0].hp; step(s, [me(s), cpuInput(s, 1)]);
      if (ill && s.fighters[0].hp < hp && !s.events.some((e) => e.type === 'hit' && e.attacker === 1)) sick += hp - s.fighters[0].hp;
      for (const e of s.events) {
        if (e.type === 'hit') { if (e.attacker === 1) { given += e.damage; const r = (by[e.move] ??= [0, 0]); r[0] += 1; r[1] += e.damage; } else got += e.damage; }
        if (e.type === 'roundEnd') { rounds += 1; if (e.winner === 0) left += 1; }
      }
    }
    all += 1; if ((s.finish ? s.finish.winner : s.result?.winner) === 0) won += 1;
  }
  const top = Object.entries(by).sort((x, y) => y[1][1] - x[1][1]).slice(0, 7).map(([m, [h, d]]) => `${m} ${Math.round((100 * d) / given)}% (${(h / rounds).toFixed(1)})`).join(', ');
  console.log(`a person (${keen ? 'keen  ' : 'masher'}) against ${b.padEnd(9)} wins ${String(Math.round((100 * won) / all)).padStart(3)}% of ${all}, rounds ${Math.round((100 * left) / rounds)}%, a round: takes ${Math.round(given / rounds)}${sick ? ` and ${Math.round(sick / rounds)} of poison` : ''}, gives ${Math.round(got / rounds)} | ${top}`);
}
