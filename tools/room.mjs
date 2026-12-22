// How much room the computer leaves. node room.mjs <dir> [matches a pair] [levels,..]
// walker: only walks to and fro and guards what he sees after 12 ticks. masher: buttons and directions as they come, from dice of his own.
const [dir, n = '4', levels = 'chierichetto,parroco,inquisitore'] = process.argv.slice(2); const at = (f) => import(`${dir}/src/${f}`);
const { createMatch } = await at('sim/match.js'), { step } = await at('sim/step.js'), { cpuInput } = await at('ai/cpu.js'), { ROSTER_ORDER, getChar } = await at('data/roster.js'), { IN } = await at('sim/constants.js');
const dice = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const reach = (id, other) => { const c = getChar(id), w = getChar(other).stats.w / 2; return Math.max(...['light', 'heavy', 'kickLight', 'kickHeavy'].map((k) => c.moves[c.commands.stand[k]]).filter((m) => m?.hitbox).map((m) => m.hitbox.x + m.hitbox.w / 2)) + w; };
function walker() {
  return (s) => {
    const [me, o] = s.fighters, right = o.x > me.x, back = right ? IN.LEFT : IN.RIGHT, fwd = right ? IN.RIGHT : IN.LEFT, d = Math.abs(o.x - me.x);
    if (me.action === 'blockstun') return back;
    if (o.action === 'attack' && o.actionTick >= 12 && d < 240) return back | (getChar(o.charId).moves[o.moveId].guard === 'low' ? IN.DOWN : 0);
    if (s.projectiles.some((p) => p.owner === 1 && Math.abs(p.x - me.x) < 200)) return back;
    return Math.floor(s.tick / 45) % 2 ? back : fwd;
  };
}
function masher(seed, keen = false) {
  const roll = dice(seed); let press = 0, turn = 0, dir = 0; const B = [IN.LIGHT, IN.HEAVY, IN.LOW_LIGHT, IN.LOW_HEAVY, IN.SPECIAL, IN.SUPER], D = [0, IN.LEFT, IN.RIGHT, IN.DOWN, IN.UP];
  return (s) => { let b = 0; if (s.tick >= turn) { dir = keen && roll() < 0.5 ? (s.fighters[1].x > s.fighters[0].x ? IN.RIGHT : IN.LEFT) : D[Math.floor(roll() * D.length)]; turn = s.tick + 15 + Math.floor(roll() * 45); } if (s.tick >= press) { b = B[Math.floor(roll() * B.length)]; press = s.tick + 8 + Math.floor(roll() * 17); } return dir | b; };
}
const mid = (a, q = 0.5) => { a.sort((x, y) => x - y); return a[Math.floor(a.length * q)] ?? null; };
for (const level of levels.split(',')) {
  let ticks = 0, near = 0, rounds = 0, len = 0; const gaps = [], breath = [], away = [];
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (let k = 0; k < +n; k++) {
    const s = createMatch({ chars: [a, b], cpu: [null, level], seed: k * 7919 + 13 }), who = walker(), R = reach(b, a); let guard = 0, was = false, ended = null, up = null, lay = false;
    while (s.phase !== 'matchEnd' && s.phase !== 'finish' && guard++ < 40000) {
      step(s, [who(s), cpuInput(s, 1)]); const [me, o] = s.fighters;
      for (const e of s.events) if (e.type === 'roundEnd') { rounds += 1; ended = up = null; was = lay = false; }
      if (s.phase !== 'fight') continue;
      ticks += 1; if (Math.abs(me.x - o.x) < R) near += 1;
      const on = o.action === 'attack' && getChar(b).moves[o.moveId].kind !== 'still' && !getChar(b).moves[o.moveId].still;
      if (on && !was) { if (ended !== null) gaps.push(s.tick - ended); if (up !== null) { breath.push(s.tick - up); away.push(Math.abs(me.x - o.x)); up = null; } }
      if (!on && was) ended = s.tick;
      was = on;
      if (['down', 'getup', 'knockdown'].includes(me.action)) { lay = true; up = null; } else if (lay) { lay = false; up = s.tick; if (on) { breath.push(0); away.push(Math.abs(me.x - o.x)); up = null; } }
    }
  }
  const said = []; for (const keen of [false, true]) { let wins = 0, all = 0, won = 0, rnds = 0; const by = {};
  for (const a of ROSTER_ORDER) for (const b of ROSTER_ORDER) for (let k = 0; k < +n * 3; k++) {
    const s = createMatch({ chars: [a, b], cpu: [null, level], seed: k * 104729 + 7 }), who = masher(k * 31 + 5, keen); let guard = 0;
    while (s.phase !== 'matchEnd' && s.phase !== 'finish' && guard++ < 40000) { step(s, [who(s), cpuInput(s, 1)]); for (const e of s.events) if (e.type === 'roundEnd') { rnds += 1; if (e.winner === 0) won += 1; } }
    const w = s.finish ? s.finish.winner : s.result?.winner; all += 1; if (w === 0) { wins += 1; by[b] = (by[b] ?? 0) + 1; }
  }
  said.push(`${keen ? 'goes at him' : 'masher'} wins ${(100 * wins / all).toFixed(0)}%, rounds ${(100 * won / rnds).toFixed(0)}%, against ${Object.keys(getChar('babbo') && Object.fromEntries(ROSTER_ORDER.map((x) => [x, 1]))).map((x) => `${x} ${Math.round(600 * (by[x] ?? 0) / all)}`).join(' ')}`); }
  console.log(level.padEnd(13), `near ${(100 * near / ticks).toFixed(0)}%`, `| gap of attacks p25 ${mid(gaps, .25)} median ${mid(gaps)} p75 ${mid(gaps, .75)}`, `| after getting up p25 ${mid(breath, .25)} median ${mid(breath)} p75 ${mid(breath, .75)} (n ${breath.length}), it is at ${Math.round(mid(away))}`, '| ' + said.join(' | '));
}
