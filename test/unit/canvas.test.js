import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { ROSTER_ORDER, getChar } from '../../src/data/roster.js';
import { step } from '../../src/sim/step.js';
import { boot } from '../helpers/dom.js';
import { strictContext } from '../helpers/strict.js';

// The real game on a canvas that says what a browser keeps quiet about: every number of every call is a number. While Giuseppe
// laid the nail his pose was not one, and for 18 ticks his pieces were in the top left corner of the screen.
async function stage(hash) {
  const faults = new Set(), e = await boot({ hash: `autostart,${hash}`, context: (canvas) => strictContext(canvas, { fault: (text) => faults.add(text) }) });
  await e.settle(); await e.dressed();
  e.film = (more, { max = 9000, seen = () => {} } = {}) => {
    for (let i = 0; more(); i++) {
      assert.ok(i < max, `${hash}: it never ends`);
      e.frame(1); seen(e.sb.state);
      const { state: s } = e.sb, { depth } = e.game.getContext('2d');
      if (!faults.size && !depth) continue;
      const who = s.fighters.map((f) => `${f.charId} ${f.moveId || f.action} ${f.actionTick}`).join(', ');
      assert.fail(`${hash}, tick ${s.tick}, ${s.phase}, ${who}: ${depth} save() too many; ${[...faults].slice(0, 5).join(' ')}`);
    }
  };
  return e;
}

ROSTER_ORDER.forEach((a, i) => {
  test(`${a} against each of the others: the round that decides, up to the end of the match, and it is the one that would be played in the dark`, async () => {
    for (const b of ROSTER_ORDER.slice(i)) {
      const e = await stage(`cpu=inquisitore,cpu1=inquisitore,seed=${i + 1},p1=${a},p2=${b}`);
      e.sb.state.wins = [1, 1];
      const twin = structuredClone(e.sb.state); // the same match, that nobody draws
      e.film(() => e.sb.screen === 'fight', { seen(s) {
        while (twin.tick < s.tick) step(twin, [cpuInput(twin, 0), cpuInput(twin, 1)]);
        if (JSON.stringify(twin) !== JSON.stringify(s)) assert.deepEqual(s, twin, 'to draw is only to read');
      } });
    }
  });
  test(`every move of ${a}, on who stands in front of him and in the empty air`, async () => {
    const e = await stage(`cpu=off,p1=${a},p2=babbo`), { state: s } = e.sb, [f, o] = s.fighters, hp = [f.hp, o.hp];
    const lies = new Set(), flies = new Set(), { moves } = getChar(a);
    e.film(() => s.phase !== 'fight');
    for (const [id, m] of Object.entries(moves)) for (const away of [110, 500]) {
      Object.assign(s, { timer: 3000, projectiles: [], hazards: [], hitstop: 0 });
      s.fighters.forEach((g, j) => Object.assign(g, { hp: hp[j], action: 'idle', actionTick: 0, moveId: null, stun: 0, x: 250 + j * away, y: 0, vx: 0, vy: 0, facing: j ? -1 : 1 }));
      Object.assign(f, { action: 'attack', actionTick: 0, moveId: id, moveConnect: null, y: m.air ? 60 : 0 });
      let t = 0;
      e.film(() => t++ < 110, { seen: () => { if (s.hazards.length) lies.add(id); if (s.projectiles.length) flies.add(id); } });
    }
    for (const [id, m] of Object.entries(moves)) assert.deepEqual([lies.has(id), flies.has(id)], [!!m.hazard, !!m.projectile], id);
  });
});

test('the finishers, the good tap and the one that comes too late', async () => {
  for (const [p1, p2] of [['giuseppe', 'gesu'], ['babbo', 'gesu'], ['babbo', 'giuseppe']]) for (const taps of [3, 1]) {
    const e = await stage(`cpu=off,p1=${p1},p2=${p2}`), { state: s } = e.sb, [f, o] = s.fighters, acts = new Set();
    e.film(() => s.phase !== 'fight');
    s.wins = [1, 0]; Object.assign(f, { x: 400 }); Object.assign(o, { x: 490, hp: 1 }); if (p2 === 'gesu') o.carisma.used = true;
    e.key('KeyJ'); e.keyup('KeyJ');
    e.film(() => e.sb.screen === 'fight', { seen: () => {
      acts.add(s.phase);
      if (s.phase !== 'finish') return;
      const due = [90, 180, 270].indexOf(s.phaseTicks);
      if (due >= 0 && due < taps) { e.key('KeyJ'); e.keyup('KeyJ'); }
    } });
    assert.ok(acts.has('finish') && acts.has(taps === 3 ? 'fatality' : 'finishFail'), `${p1}, ${p2}, ${taps}: ${[...acts]}`);
  }
});
