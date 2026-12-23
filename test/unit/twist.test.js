import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createPuppet, FREE, guardOf } from '../../src/render/figures/solid/puppet.js';
import { Bone, cloneSkinned, Quaternion, Vector3 } from '../../src/vendor/three.js';
import { modelOf, MODELS } from '../../src/render/figures/solid/models/index.js';
import { getChar, ROSTER } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { createMotion } from '../../src/render/motion.js';
import { loadBare } from '../helpers/model.js';
import { RULES } from '../../src/sim/constants.js';
import { newFight, place, run } from '../helpers/sim.js';

// The twist bones of the upper arms (docs/model.md). In a file of their own because they are asked for much, and the files are tested side by side.
const FILES = fs.readdirSync('assets/models').map((f) => `assets/models/${f}`);

// Bones that take less of the turn of an upper arm round its own line. How far the arm turns, and how much of it the second one takes, from an arm that has only swung, from rest over `home`, to where it points.
function twistsOf({ bones }) {
  const inTrunk = () => bones.torso.getWorldQuaternion(new Quaternion()).invert(), from = (id) => inTrunk().multiply(bones[id].getWorldQuaternion(new Quaternion()));
  const at = (id) => new Vector3().setFromMatrixPosition(bones[id].matrixWorld), way = (s) => at(`arm${s}_l`).sub(at(`arm${s}_u`)).normalize().applyQuaternion(inTrunk()), arc = (a, b) => new Quaternion().setFromUnitVectors(a, b);
  const rest = Object.fromEntries(['F', 'B'].map((s, i) => { const home = new Vector3(i ? 0.93 : -0.93, -0.36, 0.09).normalize(); return [s, { home, swung: arc(way(s), home), own: Object.fromEntries([`arm${s}_u`, `twist${s}_1`, `twist${s}_2`].map((id) => [id, from(id).invert()])) }]; }));
  return (where) => ['F', 'B'].map((s) => {
    const line = way(s), swung = arc(rest[s].home, line).multiply(rest[s].swung).invert(), [arm, none, half] = Object.entries(rest[s].own).map(([id, own]) => { const q = from(id).multiply(own).multiply(swung); return 2 * Math.atan2(line.dot(q), q.w); });
    assert.ok(apart(none, 0) < 1e-4, `${where}: twist${s}_1 turns by ${none}`); assert.ok(apart(2 * half, arm) < 1e-4, `${where}: twist${s}_2 turns by ${half}, the arm by ${arm}`);
    return { arm, half };
  });
}
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// Hung on Babbo, who takes the poses and the moves of all.
test('twist bones: the first takes no turn of the upper arm round its line, the second half of it, and no other bone is touched', async () => {
  const look = MODELS.babbo, bare = await loadBare('assets/models/babbo.glb'), model = await loadBare('assets/models/babbo.glb'), all = {}; model.traverse((o) => { all[o.name] = o; });
  for (const s of ['F', 'B']) for (const i of [1, 2]) { const b = new Bone(); b.name = `twist${s}_${i}`; all[`arm${s}_u`].add(b); }
  const plain = createPuppet(bare, look), twisted = createPuppet(model, look), { bones } = twisted, check = twistsOf(twisted), legs = bonesOf(getChar('babbo'), rigOf(getChar('babbo')).poses.idle, 1, 0); // the serpent has none
  const pose = (segs, p, facing, how) => { const whole = [...new Map([...legs, ...segs].map((b) => [b.id, b])).values()]; for (const one of [plain, twisted]) one.pose(whole, p, (p.flip ? -1 : 1) * facing, how); };
  const same = (where) => { for (const [id, b] of Object.entries(plain.bones)) if (b.isBone) assert.deepEqual(bones[id].matrixWorld.elements, b.matrixWorld.elements, `${where}: ${id}`); };
  for (const c of Object.values(ROSTER)) for (const facing of [1, -1]) {
    for (const [name, p] of Object.entries(rigOf(c).poses)) for (const held of [null, ...Object.keys(look.holds)]) {
      const where = `${c.id}, ${name}, facing ${facing}, ${held}`; pose(bonesOf(c, p, 1, 0), p, facing, { cut: true, held, ticks: 60 }); check(where); same(where);
    }
    for (const [id, m] of Object.entries(c.moves)) {
      const s = place(newFight({ chars: [c.id, c.id] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f] = s.fighters, motion = createMotion();
      for (let i = 0; i < 70; i++) {
        if (i === 10) Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
        run(s, 1); const p = motion.pose(s, f, c), where = `${c.id}, ${id}, facing ${facing}, tick ${i}`; pose(bonesOf(c, p, 1, f.y), p, f.facing, { cut: f.action !== 'idle', held: guardOf(f.action) }); check(where); same(where);
      }
    }
  }
});
// Skin between two bones that are turned against each other closes: at a right angle it has seven tenths of its width, at half a turn it is a point. And where the second bone goes to the other side of
// the arm from one tick to the next, the skin jumps: it lies between the first one and the arm, so it never moves farther than those two together. So with the bone of the swing, which lies between the trunk and the first one. Asked of those who have the bones, in their own
// moves: to the end, and cut at every tick by a hit, by one that throws him down, and by a throw. What comes after a cut is the same whenever it was: it is looked at to the end once.
// Every blow here starts from standing. One tick is known to be over the 120: il Bue, when he throws out of a walk (125 degrees, 1 of 317394 arms in whole matches); his arm turns by 80 in a tick there.
const CUTS = {
  hit: [20, (f) => Object.assign(f, { action: 'hitstun', actionTick: 0, moveId: null, stun: 20 })],
  fall: [20, (f) => Object.assign(f, { action: 'knockdown', actionTick: 0, moveId: null, vy: 9, vx: -4 * f.facing, y: f.y || 1 })],
  throw: [20 + RULES.HOLD_TICKS, (f, o) => { for (const [x, moveId] of [[f, null], [o, 'throw']]) Object.assign(x, { action: 'held', actionTick: 0, moveId, vx: 0 }); }],
};
for (const file of FILES) test(`${file}: the skin of an upper arm is never wrung to a point and never jumps, whenever a blow is cut`, async (t) => {
  const who = modelOf(file), c = getChar(who), model = await loadBare(file), wrong = new Set(); if (!model.getObjectByName('twistF_1')) { t.skip('he has no twist bones'); return; }
  const { bones, pose } = createPuppet(model, MODELS[who]), three = () => [0, 1, 2].map(() => new Quaternion());
  const arms = ['F', 'B'].map((x) => { const [arm, none, half] = [`arm${x}_u`, `twist${x}_1`, `twist${x}_2`].map((b) => bones[b]); return { arm, none, half, swing: bones[`swing${x}`], hung: new Quaternion(), rest: half.quaternion.clone(), was: three(), now: three() }; });
  // One more blow of his, to the end or cut in its tick `at`. Whether it was there to be cut.
  function fight(id, facing, how, at) {
    const s = place(newFight({ chars: [who, who] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f, o] = s.fighters, motion = createMotion();
    const show = (where) => {
      run(s, 1); const p = motion.pose(s, f, c); pose(bonesOf(c, p, 1, f.y / (c.stats.h / 200)), p, (p.flip ? -1 : 1) * f.facing, { cut: !FREE.has(f.action), held: guardOf(f.action) });
      for (const { arm, none, half, swing, hung, rest, was, now } of arms) {
        const hangs = swing?.quaternion.clone().normalize(), by = swing ? (hangs.angleTo(hung) * 180) / Math.PI : 0; if (swing) hung.copy(hangs); // the angle of two that are not of length 1 by a hundred millionth is wrong by 0.02 degrees
        now.forEach((q, i) => was[i].copy(q)); now[0].copy(arm.quaternion); now[1].multiplyQuaternions(arm.quaternion, none.quaternion); now[2].multiplyQuaternions(arm.quaternion, half.quaternion); if (!where) continue;
        const [a, n, h] = now.map((q, i) => (q.angleTo(was[i]) * 180) / Math.PI), twist = (half.quaternion.angleTo(rest) * 180) / Math.PI;
        if (!(twist < 120)) wrong.add(`${where}: ${twist.toFixed(0)} degrees between two neighbours`); if (!(h < a + n + 0.01)) wrong.add(`${where}: the second moves ${h.toFixed(0)} degrees in a tick, the first ${n.toFixed(0)} and the arm ${a.toFixed(0)}`);
        if (!(by < n + 0.01)) wrong.add(`${where}: the bone of the swing moves ${by.toFixed(0)} degrees in a tick, the first ${n.toFixed(0)}`);
      }
    };
    show(); show(); Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: c.moves[id].air ? 90 : 0 });
    for (let i = 1; i <= at; i++) show(`${id}, facing ${facing}, tick ${i}`); if (!how || f.action !== 'attack') return false;
    const [ticks, cut] = CUTS[how]; cut(f, o); for (let i = 1; i <= (at === 1 ? 160 : ticks); i++) show(`${id}, facing ${facing}, ${how} at ${at}, ${i} later`);
    return true;
  }
  for (const facing of [1, -1]) for (const id of Object.keys(c.moves)) { fight(id, facing, null, 120); for (const how of Object.keys(CUTS)) for (let at = 1; fight(id, facing, how, at);) at++; }
  assert.equal(wrong.size, 0, `${wrong.size}: ${[...wrong].slice(0, 12).join('; ')}`);
});
