import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE } from '../../src/sim/constants.js';
import { boot } from '../helpers/dom.js';
import { strictContext } from '../helpers/strict.js';

// The real game and its camera, on a stage wider than the picture.
async function wide(hash, size = {}) {
  const faults = new Set(), e = await boot({ hash: `autostart,${hash}`, ...size, context: (canvas) => strictContext(canvas, { fault: (text) => faults.add(text) }) });
  await e.settle(); e.until(() => e.sb.state.phase === 'fight'); e.faults = faults;
  e.place = (a, b, n = 200) => { const { state: s } = e.sb; Object.assign(s, { hitstop: n + 5 }); s.fighters[0].x = a; s.fighters[1].x = b; e.ticks(n); };
  e.at = (x) => { const v = e.sb.sight; return v.offX + x * v.scale; }; // where it is on the screen
  return e;
}
test('the two start in the middle of the stage, and the bars stay where they are while the camera moves', async () => {
  const e = await wide('cpu=off,seed=1'), { state: s } = e.sb; assert.deepEqual(s.fighters.map((f) => f.x), STAGE.START_X);
  const bars = e.sb.hudMetrics; assert.equal(e.sb.sight.zoom, 1); assert.ok(Math.abs(e.at(800) - 422) < 1);
  e.place(225, 1375); assert.ok(Math.abs(e.sb.sight.zoom - 0.75) < 1e-3); assert.deepEqual(e.sb.hudMetrics, bars);
  for (const [a, b] of [[50, 170], [1430, 1550], [50, 1200], [400, 1550]]) { e.place(a, b); for (const x of [a, b]) assert.ok(e.at(x) > 20 && e.at(x) < 824, `${x} is at ${e.at(x)}`); }
  assert.deepEqual([...e.faults], []);
});
test('the K.O. goes in on who goes down only as far as the other one stays in the picture: Il Bue against La Madonna, on a small phone', async () => {
  const e = await wide('cpu=off,seed=3,p1=bue,p2=madonna', { w: 568, h: 320 }), { state: s } = e.sb; await e.sb.look; // the shot is in the code that comes later
  const shown = ([loser, winner]) => { Object.assign(s, { phase: 'ko', phaseTicks: 20, roundWinner: 1, hitstop: 0 }); [s.fighters[0].x, s.fighters[1].x] = [loser, winner]; e.frame(2); return e.sb.sight; }; // two: the K.O. goes at half speed
  for (const at of [[928, 526], [526, 928], [400, 1300], [1500, 700]]) { shown(at); for (const x of at) assert.ok(e.at(x) > 20 && e.at(x) < e.w - 20, `${at}: ${x} is at ${e.at(x)}`); }
  assert.equal(shown([800, 700]).zoom, 1.2); assert.ok(Math.abs(e.at(800) - e.w / 2) < 1, 'and when they are close it is all on him');
});
test('whole matches between computers: both are in the picture on every frame', async () => {
  for (const [p1, p2, size] of [['babbo', 'gesu'], ['bue', 'madonna', { w: 568, h: 320 }], ['giuseppe', 'asinello', { w: 1280, h: 720, dpr: 1, coarse: false }]]) {
    const e = await wide(`cpu=inquisitore,cpu1=inquisitore,seed=3,p1=${p1},p2=${p2}`, size); e.sb.state.wins = [1, 1];
    for (let i = 0; i < 9000 && e.sb.screen === 'fight'; i++) { e.frame(1); for (const f of e.sb.state.fighters) assert.ok(e.at(f.x) > 0 && e.at(f.x) < e.w, `${f.charId} at ${f.x}, tick ${e.sb.state.tick}`); }
    assert.notEqual(e.sb.screen, 'fight'); assert.deepEqual([...e.faults], []);
  }
});
test('In Croce at either wall and in the middle: he, the cross and the beam are in the picture', async () => {
  const { places } = await import('../../src/render/in-croce.js');
  for (const x of [[60, 150], [150, 60], [760, 850], [1450, 1540], [1540, 1450]]) {
    const e = await wide('cpu=off,seed=2,p1=giuseppe,p2=gesu'), { state: s } = e.sb, [f, o] = s.fighters; s.wins = [1, 0]; f.x = x[0]; o.x = x[1]; o.hp = 1; o.carisma.used = true; e.ticks(2); e.key('KeyJ'); e.keyup('KeyJ');
    e.until(() => s.phase === 'finish'); assert.equal(s.finish.fatality, 'in_croce'); e.ticks(80); const p = places(s);
    for (const at of [p.winner, p.cross - p.half, p.cross + p.half]) assert.ok(e.at(at) > 0 && e.at(at) < e.w, `${x}: ${at} is at ${e.at(at)}`);
    assert.deepEqual([...e.faults], []);
  }
});
