import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { lend } from '../helpers/lend.js';

// What lies there and does not strike, but does something to the other one: on a hole lent to Babbo Natale, and something heavy lent to Gesù.
const { getChar, newFight, place, run, runCollect, tap, HP, cpuInput, step } = await lend({
  babbo: { moves: { hole: { kind: 'special', startup: 10, recovery: 10, guard: 'mid', hazard: { x: 110, y: 65, w: 80, h: 95, life: 60, max: 1, pulls: 3, eats: true }, cancel: [], pose: 'cast' } }, commands: { special: { n: 'regalo', f: 'hole', u: 'camino', b: 'comignolo' } } },
  gesu: { moves: { boulder: { kind: 'special', startup: 5, recovery: 10, guard: 'mid', projectile: { x: 50, y: 95, w: 30, h: 26, vx: 10, life: 92, heavy: true, damage: 40, chip: 4, hitstun: 20, blockstun: 16, hitstop: 8, push: 4 }, cancel: [], pose: 'cast' } }, commands: { special: { n: 'boulder', f: 'boulder', u: 'boulder', b: 'boulder' } } },
});
const fight = (x0, x1, chars = ['babbo', 'gesu']) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (ev) => ev.filter((e) => e.type === 'hit');
const hole = (x, life = 60) => ({ owner: 0, move: 'hole', x, y: 65, w: 80, h: 95, life });

test('a hole pulls the other one toward its middle from both sides, on the floor and in the air, never past it, and hurts nobody', () => {
  for (const [x, moved] of [[900, -30], [300, 30], [604, -4], [600, 0]]) { const s = fight(1400, x), [, o] = s.fighters; s.hazards = [hole(600)]; assert.deepEqual(hits(runCollect(s, 10)), []); assert.equal(o.x - x, moved); assert.equal(o.hp, HP(s, 1)); }
  const s = fight(1400, 900), [, o] = s.fighters; run(s, 1, 0, IN.UP); while (o.y === 0) run(s, 1); const { x } = o; s.hazards = [hole(600)]; run(s, 10); assert.equal(o.x - x, -30);
});
test('not him who made it, not who is held or gone, and the walls and the other body are still there', () => {
  const s = fight(900, 1400), [f] = s.fighters; s.hazards = [hole(600)]; run(s, 10); assert.equal(f.x, 900);
  const t = fight(600, 720), [, o] = t.fighters; t.hazards = [hole(600)]; run(t, 40); assert.ok(o.x - t.fighters[0].x >= (getChar('babbo').stats.w + getChar('gesu').stats.w) / 2);
  const u = fight(500, 580, ['babbo', 'babbo']); tap(u, IN.LIGHT | IN.LOW_LIGHT); while (u.fighters[1].action !== 'held') run(u, 1); const { x } = u.fighters[1]; u.hazards = [hole(900)]; run(u, 5); assert.equal(u.fighters[1].x, x);
  const v = fight(1400, 900, ['babbo', 'babbo']), [, g] = v.fighters; tap(v, 0, IN.SPECIAL | IN.SW_LEFT); while (!(g.actionTick > getChar('babbo').moves.comignolo.gone[0])) run(v, 1); const at = g.x; v.hazards = [hole(600)]; run(v, 3); assert.equal(g.x, at);
});
test('what the other one throws into it is gone; what he throws who made it goes on, and what is heavy too', () => {
  const s = fight(1400, 400, ['babbo', 'babbo']); s.hazards = [hole(700, 600)]; tap(s, 0, IN.SPECIAL); while (!s.projectiles.length) run(s, 1); let x = 0; while (s.projectiles.length) { x = s.projectiles[0].x; run(s, 1); } assert.ok(x > 600 && x < 700, `${x}`);
  const t = fight(400, 1400); t.hazards = [hole(700, 600)]; tap(t, IN.SPECIAL); while (!t.projectiles.length) run(t, 1); while (t.projectiles[0]?.x < 800) run(t, 1); assert.ok(t.projectiles.length);
  const h = fight(1400, 400); h.hazards = [hole(700, 600)]; tap(h, 0, IN.SPECIAL); while (!h.projectiles.length) run(h, 1); while (h.projectiles[0]?.x < 800) run(h, 1); assert.ok(h.projectiles.length);
});
test('the computer does not jump it as a trap, and does not guard while he makes one', () => {
  let jumps = 0; for (let seed = 1; seed <= 20; seed++) { const s = run(place(newFight({ chars: ['babbo', 'gesu'], cpu: [null, 'chierichetto'], seed }), 200, 900), 1); s.hazards = [hole(820, 500)]; for (let t = 0; t < 40; t++) step(s, [0, cpuInput(s, 1)]); jumps += s.fighters[1].y > 0; } assert.ok(jumps < 10, `${jumps} of 20`);
  let back = 0; for (let seed = 1; seed <= 20; seed++) { const s = run(place(newFight({ chars: ['babbo', 'gesu'], cpu: [null, 'inquisitore'], seed }), 500, 700), 1); tap(s, IN.SPECIAL | IN.SW_RIGHT); step(s, [0, cpuInput(s, 1)]); step(s, [0, cpuInput(s, 1)]); back += s.fighters[1].ai.seen !== null; } assert.equal(back, 0);
});
