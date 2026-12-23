import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMeter } from '../../trial/meter.js';
import { createPuppet, FREE, guardOf, nailsOf } from '../../src/render/figures/solid/puppet.js';
import { followers, thickness, trunkOf } from '../../src/render/figures/solid/mesh.js';
import { createSprings, measureSprings } from '../../src/render/figures/solid/springs.js';
import { createSkirt, measureSkirt } from '../../src/render/figures/solid/skirt.js';
import { Bone, cloneSkinned, Quaternion, Scene, Vector3 } from '../../src/vendor/three.js';
import { readModel } from '../../src/render/figures/solid/scene.js';
import { modelOf, MODELS, READY, urlOf } from '../../src/render/figures/solid/models/index.js';
import { checkGlb } from '../../tools/check-glb.mjs';
import { createGlb, lossless, readGlb } from '../../tools/glb.mjs';
import { getChar, ROSTER } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { CROSS, HELD, tipOfTool } from '../../src/render/props.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createThings } from '../../src/render/figures/solid/things.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { createMotion } from '../../src/render/motion.js';
import { fleshOf, loadBare } from '../helpers/model.js';
import { IN } from '../../src/sim/constants.js';
import { newFight, place, run } from '../helpers/sim.js';

// The models in 3D and what moves them (docs/model.md), without a screen.
const LIFTS = ['H', 'cU', 'L3', 'K1', 'K2', 'cH']; // the moves that lift a thigh to the belt: of each fighter those he has
const FILES = ['assets/models', 'trial'].flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => `${dir}/${f}`)), M = 100;
// What the tests of one character need. `look`: his file in src/render/figures/solid/models/.
function stageOf(who, look) {
  const c = getChar(who), size = c.stats.h / 200;
  async function actor(file) {
    const puppet = createPuppet(await loadBare(file), look), measured = measureSprings(puppet.root, puppet.look), springs = createSprings(puppet, measured);
    puppet.root.scale.setScalar(size / M / puppet.size);
    const at = (id) => new Vector3().setFromMatrixPosition(puppet.bones[id].matrixWorld);
    return { puppet, springs, measured, at };
  }
  // He in a fight, one tick after the other: `show` moves the model as the page does.
  function scene({ puppet, springs }, facing = 1) {
    const s = place(newFight({ chars: [who, who] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f] = s.fighters, motion = createMotion();
    springs.reset();
    const show = () => {
      const pose = motion.pose(s, f, c), way = pose.flip ? -f.facing : f.facing, bones = bonesOf(c, pose, 1, f.y / size);
      puppet.root.position.set(f.x / M, f.y / M, 0); puppet.pose(bones, pose, way, { cut: f.action !== 'idle', held: guardOf(f.action) }); springs.tick();
      return { way, by: Object.fromEntries(bones.map((b) => [b.id, b])) };
    };
    run(s, 1);
    return { s, f, show, next: (n = 1) => { let last; for (let i = 0; i < n; i++) { run(s, 1); last = show(); } return last; } };
  }
  return { c, size, look, actor, scene };
}
// In every move, both ways, and when he is thrown down: nothing that hangs is lost, and what touches the floor lies on it.
function hangsRight(a, scene, c) {
  for (const facing of [1, -1]) for (const id of [...Object.keys(c.moves), 'down']) {
    const { f, next } = scene(a, facing), m = c.moves[id]; next(5);
    Object.assign(f, m ? { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 } : { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
    for (let i = 0; i < 60; i++) { // not the rods only: the cloth and the fur round them
      next(); for (const b of Object.values(a.puppet.bones)) assert.ok(b.matrixWorld.elements.every(Number.isFinite), `${id}, tick ${i}: ${b.name}`);
      for (const r of a.springs.rods) { const low = r.skin.reduce((l, p) => Math.min(l, p.clone().applyMatrix4(r.b.matrixWorld).y), 1) * M; assert.ok(low > -1, `${id}, tick ${i}: ${r.id} at ${low.toFixed(1)}`); }
    }
  }
}
const bonesWith = (look, what) => Object.values(look.chains).filter((x) => x[what]).map((x) => x.bones);

test('the game asks for no model that is not there, and no file there is nobody\'s', () => {
  for (const f of fs.readdirSync('assets/models')) assert.ok(Object.values(MODELS).some((x) => x.file === f), f);
  for (const id of READY) assert.ok(fs.existsSync(new URL(urlOf(id))), urlOf(id));
});
// The page reads it when the model has come (solid/scene.js), so that the first frame of a fight does not: once, from a copy, and no other numbers than a fighter read for himself.
test('what the springs read from a model is read once for all who are made of it, and it is what each of them would read', async () => {
  const look = MODELS.babbo, { scene } = stageOf('babbo', look), model = await loadBare('assets/models/babbo.glb'), state = () => { const all = []; model.traverse((o) => all.push(o.parent?.uuid, ...o.matrix.elements, ...o.matrixWorld.elements)); return all; };
  const was = state(), read = readModel(model, look); assert.equal(readModel(model, look), read, 'once'); assert.deepEqual(state(), was, 'the model is as it came');
  const [given, own] = [read, undefined].map((measured) => { const puppet = createPuppet(cloneSkinned(model), look); return { puppet, springs: createSprings(puppet, measured) }; });
  const turns = (a) => { const { f, next } = scene(a), all = []; next(20); Object.assign(f, { action: 'attack', moveId: 'K2', actionTick: 0, moveConnect: null }); for (let i = 0; i < 30; i++) { next(); all.push(...a.springs.rods.flatMap((r) => [...r.b.quaternion.toArray(), ...r.b.position.toArray()])); } return all; };
  const a = turns(given), b = turns(own); assert.ok(a.length > 3000 && a.every(Number.isFinite)); assert.ok(a.every((x, i) => Object.is(x, b[i])), 'every rod, bit for bit');
});
test('a slow phone: three ticks at once turn the body as far as three ticks one by one', async () => {
  // trunk and legs: the arms go round the beard where it was a tick ago, and what hangs is moved by its springs
  const { actor, scene } = stageOf('babbo', MODELS.babbo), of = ({ puppet }) => Object.values(puppet.bones).filter((b) => /^(hips|torso|head|leg|foot|toe)/.test(b.name)).map((b) => [...b.quaternion.toArray(), ...b.position.toArray()]);
  const [one, all] = await Promise.all([1, 2].map(() => actor('assets/models/babbo.glb')));
  for (const action of ['blockstun', 'idle', 'hitstun']) for (const facing of [1, -1]) {
    const { f, show, next } = scene(one, facing); next(2); Object.assign(f, { action, actionTick: 1 });
    const { way, by } = show(), segs = Object.values(by), pose = { turn: { arms: 0.8, legs: 0.8 } }, how = { held: guardOf(action) };
    for (const a of [one, all]) a.puppet.pose(segs, pose, -way, { ...how, ticks: 20 }); // both from the same place, and now he turns round
    for (let i = 0; i < 3; i++) one.puppet.pose(segs, pose, way, how);
    all.puppet.pose(segs, pose, way, { ...how, ticks: 3 });
    of(one).forEach((b, i) => b.forEach((x, k) => assert.ok(Math.abs(x - of(all)[i][k]) < 1e-9, `${action} ${facing}`)));
  }
});
for (const file of FILES) {
  const who = modelOf(file), { c, size, look, actor, scene } = stageOf(who, MODELS[who]);
  test(`${file}: it is what docs/model.md asks for`, () => { assert.deepEqual(checkGlb(fs.readFileSync(file), look).wrong, []); });

  // at the end of a kick the leg is all stretched, and the hip it hangs from is turned back: a few units are missing there. So it is with the shoulders,
  // which are 6 units further back than those of the drawing. The first two ticks go from the guard to the blow.
  test(`${file}: in every move hands and feet are where the game says, both ways`, async () => {
    const a = await actor(file);
    for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves)) {
      const { f, next } = scene(a, facing); next(1);
      Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
      for (let i = 0; i < 60; i++) {
        const { way, by } = next(); if (f.action === 'idle') break;
        for (const s of ['F', 'B']) for (const [bone, seg, most] of [['hand', `arm${s}_l`, 9], ['foot', `leg${s}_l`, 5]]) {
          if (bone === 'hand' && f.actionTick < 3) continue;
          const his = way > 0 ? s : s === 'F' ? 'B' : 'F', p = a.at(bone + his), off = Math.hypot((p.x * M - f.x) * way - by[seg].x2 * size, p.y * M - f.y - by[seg].y2 * size);
          assert.ok(off <= most, `${id}, facing ${facing}, tick ${f.actionTick}: ${bone}${s} is ${off.toFixed(1)} off`);
        }
      }
    }
  });

  test(`${file}: in guard the elbows hang and the face is free; a fist goes round the beard, not through it`, async () => {
    const a = await actor(file), pts = followers(a.puppet.root), HAIR = bonesWith(look, 'arms').flatMap((ids) => ids.map((id, i) => [id, ids[i + 1]])), U = M / size, down = { crouch: IN.DOWN };
    const thick = HAIR.map(([id, next]) => thickness(pts[id], a.puppet.bones[next]?.position) / a.puppet.size), flesh = fleshOf(a.puppet.root, /^(hips|torso|belly|head)/);
    const out = (hand) => Math.min(...HAIR.map(([id, next], i) => { // units from the middle of the fist to the beard
      const p = a.at(hand), from = a.at(id), l = (next ? a.at(next) : from.clone()).sub(from), t = Math.max(0, Math.min(1, p.clone().sub(from).dot(l) / (l.lengthSq() || 1)));
      return p.distanceTo(from.addScaledVector(l, t)) * U - thick[i];
    }));
    for (const facing of [1, -1]) {
      const near = facing > 0 ? 'F' : 'B', high = {};
      for (const what of ['idle', 'crouch', 'blockstun']) {
        const { s, f, show } = scene(a, facing); for (let i = 0; i < 40; i++) { if (what === 'blockstun') Object.assign(f, { action: what, stun: 60 }); run(s, 1, down[what] || 0); show(); }
        assert.equal(f.action, what); const y = (id) => a.at(id).y * U; high[what] = y(`hand${near}`);
        assert.ok(y(`arm${near}_l`) < y(`arm${near}_u`) - (what === 'blockstun' ? 3 : 15), `${what}, facing ${facing}: elbow at ${y(`arm${near}_l`).toFixed(1)}, shoulder at ${y(`arm${near}_u`).toFixed(1)}`);
        const fist = `hand${near}`, turn = a.puppet.bones[fist].matrixWorld; assert.ok(a.at(fist).z > a.at('head').z, `${what}, facing ${facing}: the near fist is not before the head`);
        flesh.bend(); const deep = Math.max(...pts[fist].filter(([, w]) => w > 0.5).map(([p]) => flesh.depth(p.clone().applyMatrix4(turn)) * U)); assert.ok(deep < 1, `${what}, facing ${facing}: the near fist is ${deep.toFixed(1)} in the trunk or the head`);
        for (const h of ['handF', 'handB']) assert.ok(out(h) > -1, `${what}, facing ${facing}: ${h} is ${out(h).toFixed(1)} from the beard`);
      }
      assert.ok(high.blockstun > high.idle + 5, 'who blocks has his fists higher');
      for (const [id, m] of Object.entries(c.moves)) {
        if (m.air) continue;
        const { f, next } = scene(a, facing); next(40); Object.assign(f, { action: 'attack', moveId: id, actionTick: 0 });
        for (let i = 0; i < 4; i++) { next(); for (const h of ['handF', 'handB']) assert.ok(out(h) > -1, `${id}, facing ${facing}, tick ${f.actionTick}: ${h} is ${out(h).toFixed(1)} from the beard`); }
      }
    }
  });

  // An elbow gets out of the belly by going round, and it has to do that by degrees. All or nothing, a hair more of belly threw it 30 units in a tick in which the drawing hardly moved.
  // Seen from the shoulder. The hand is that of the model: from the guard to a blow it goes farther than the drawn one. When the elbow crosses the middle of the trunk there are two ways out, and
  // some tick has to change from one to the other: that is right as long as nobody sees it, that is, when all the forearm's thickness and more of trunk is before the elbow, in that tick and in the
  // one before. Asked of who fights: the mannequin has the arms of nobody.
  if (file.startsWith('assets/')) test(`${file}: from one tick to the next an elbow that is seen goes little farther than the drawing or his own hand`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, U = M / size, far = (p, q) => Math.hypot(...p.map((x, i) => x - q[i]));
    const trunk = fleshOf(root, new RegExp(`^(hips|torso${bonesWith(look, 'body').flat().map((id) => `|${id}`).join('')})$`)), thick = thickness(followers(root).armF_l, bones.handF.position) / a.puppet.size / U;
    for (const facing of [1, -1]) for (const id of [...Object.keys(c.moves), 'down']) {
      // the ticks of the move one after the other, for `see`, which says when it is enough
      const ticks = (see) => {
        const { f, next } = scene(a, facing), m = c.moves[id], look = () => {
          const { way, by } = next();
          return ['F', 'B'].map((s) => {
            const his = way > 0 ? s : s === 'F' ? 'B' : 'F', [u, l] = [by[`arm${s}_u`], by[`arm${s}_l`]], [at, elbow, hand] = [`arm${his}_u`, `arm${his}_l`, `hand${his}`].map(a.at);
            return { s, place: elbow.clone(), elbow: elbow.sub(at).multiplyScalar(U).toArray(), goes: [hand.sub(at).multiplyScalar(U).toArray(), [u.x2 - u.x1, u.y2 - u.y1], [l.x2 - u.x1, l.y2 - u.y1]] };
          });
        };
        next(4); let was = look(); Object.assign(f, m ? { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 } : { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
        for (let i = 1; i <= 60; i++) { const now = look(); if ((m && f.action === 'idle') || see(i, now, was)) break; was = now; }
      };
      const leaps = [];
      ticks((i, now, was) => now.forEach(({ s, elbow, goes }, n) => {
        const by = far(elbow, was[n].elbow), most = Math.max(...goes.map((p, j) => far(p, was[n].goes[j]))) + 12; if (by > most) leaps.push({ i, n, what: `${id}, facing ${facing}, tick ${i}: elbow ${s} goes ${by.toFixed(1)}, at most ${most.toFixed(1)}` });
      }));
      for (const { i, n, what } of leaps) ticks((t, now) => { if (t >= i - 1) { trunk.bend(); assert.ok(trunk.before(now[n].place) > thick, `${what}, and it is seen in tick ${t}`); } return t === i; });
    }
  });

  // The poses are flat: an arm that points up passes where the head is, and opens outward until it has room beside it. Asked when everybody looks at him: in the blow of the super, and when he has won.
  if (file.startsWith('assets/')) test(`${file}: in the super and when he has won the arms are beside the head, not in it`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, U = M / size, head = fleshOf(root, /^head/), pts = followers(root), p = new Vector3();
    const hangs = (id) => { let b = bones[id] ?? root.getObjectByName(id); while (b && !/^(arm|hand)/.test(b.name)) b = b.parent; return b; }; // the arms, and the sleeves with them
    const skin = Object.keys(pts).filter(hangs).flatMap((id) => pts[id].filter(([, w]) => w > 0.5).map(([at]) => [root.getObjectByName(id), at]));
    for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves)) {
      const when = m.kind === 'super' ? [m.startup + Math.floor(m.active / 2)] : id === 'glory' ? [26, 42] : []; if (!when.length) continue;
      const { f, next } = scene(a, facing); next(5); Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
      for (let i = 1; i <= when.at(-1); i++) {
        next(); if (!when.includes(i)) continue; head.bend(); const foot = a.at('head').y;
        const deep = Math.max(...skin.map(([b, at]) => (p.copy(at).applyMatrix4(b.matrixWorld).y > foot ? head.depth(p) : -1))) * U; assert.ok(deep < 4, `${id}, facing ${facing}, tick ${i}: an arm is ${deep.toFixed(1)} in the head`);
      }
    }
  });

  if (file.startsWith('assets/')) test(`${file}: when he lies, the floor holds the cloth that is on it: it does not sweep from side to side`, async () => {
    const a = await actor(file), U = M / size, p = new Vector3(), joint = new Vector3();
    for (const facing of [1, -1]) {
      const { f, next } = scene(a, facing), was = {}, way = {}; next(5); Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
      for (let i = 1; i <= 100; i++) {
        next(); if (f.action === 'down') f.actionTick = 1; // he stays there
        for (const r of a.springs.rods) {
          const lies = r.skin.some((q) => p.copy(q).applyMatrix4(r.b.matrixWorld).y * U < 0.3), end = r.at.clone().sub(joint.setFromMatrixPosition(r.b.matrixWorld)).multiplyScalar(U).setY(0);
          if (i > 35 && lies && was[r.id]) way[r.id] = (way[r.id] ?? 0) + end.distanceTo(was[r.id]); was[r.id] = lies ? end : null;
        }
      }
      for (const [id, d] of Object.entries(way)) assert.ok(d < 60, `facing ${facing}: ${id} goes ${d.toFixed(0)} over the floor`);
    }
  });

  // In his greatest moments one sees his face: the arm that is nearer goes up behind the ear.
  if (file.startsWith('assets/')) test(`${file}: with his arms up, no arm stands before his face`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, names = []; root.traverse((o) => o.isBone && names.push(o)); root.updateMatrixWorld(true);
    const isArm = (b) => { while (b && !/^(arm|hand)[FB]/.test(b.name)) b = b.parent; return !!b; }, arms = fleshOf(root, new RegExp(`^(${names.filter(isArm).map((b) => b.name).join('|')})$`));
    // the face: the front half of the head, from the chin to the brow
    const foot = a.at('head').y, high = a.at('head_top').y - foot, rest = followers(root).head.filter(([, w]) => w > 0.5).map(([p]) => [p, p.clone().applyMatrix4(bones.head.matrixWorld)]), mid = rest.reduce((sum, [, q]) => sum + q.z, 0) / rest.length;
    const face = rest.filter(([, q]) => q.z > mid && q.y > foot + 0.1 * high && q.y < foot + 0.7 * high).map(([p]) => p), p = new Vector3(); assert.ok(face.length > 30, `${face.length} points`);
    for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves)) {
      const when = m.kind === 'super' ? [m.startup + Math.floor(m.active / 2)] : id === 'glory' ? [36, 80] : []; if (!when.length) continue;
      const { f, next } = scene(a, facing); next(5); Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
      for (let i = 1; i <= when.at(-1); i++) {
        next(); if (!when.includes(i)) continue; arms.bend();
        const hidden = face.filter((at) => arms.before(p.copy(at).applyMatrix4(bones.head.matrixWorld)) > 0).length / face.length; assert.ok(hidden < 0.05, `${id}, facing ${facing}, tick ${i}: ${Math.round(100 * hidden)} in 100 of the face are behind an arm`);
      }
    }
  });

  test(`${file}: the boots stand on the floor, not in it`, async () => {
    const a = await actor(file), pts = followers(a.puppet.root), U = M / size;
    // with weights on the toes the whole boot; without, it is stiff, and only its ball can be right
    const low = (s) => (pts[`toe${s}`] ? [`foot${s}`, `toe${s}`] : []).flatMap((id) => pts[id].filter(([, w]) => w > 0.5).map(([p]) => p.clone().applyMatrix4(a.puppet.bones[id].matrixWorld).y)).concat(a.at(`toe${s}`).y).reduce((x, y) => Math.min(x, y)) * U;
    for (const what of ['idle', 'walk', 'crouch', ...Object.keys(c.moves)]) {
      const { s, f, show } = scene(a), m = c.moves[what];
      for (let i = 0; i < 60; i++) {
        if (m && i === 15) Object.assign(f, { action: 'attack', moveId: what, actionTick: 0, y: m.air ? 90 : 0 });
        run(s, 1, what === 'crouch' ? IN.DOWN : what === 'walk' ? IN.RIGHT : 0); show();
        for (const x of ['F', 'B']) assert.ok(low(x) > (pts[`toe${x}`] ? -2 : -1), `${what}, tick ${i}: boot ${x} at ${low(x).toFixed(1)}`);
      }
    }
  });

  test(`${file}: a forearm folds to the front of the arm and a shin to the back of the thigh, however bent they are`, async () => {
    const a = await actor(file), { bones } = a.puppet, turn = (id) => bones[id].getWorldQuaternion(new Quaternion()), LIMBS = ['F', 'B'].flatMap((s) => [[`arm${s}_u`, `arm${s}_l`, `hand${s}`, 1], [`leg${s}_u`, `leg${s}_l`, `foot${s}`, -1]]);
    const way = (id, to) => a.at(to).sub(a.at(id)).normalize(), rest = {}; // the front of a bone, in itself: what looks at us in the rest pose
    for (const [u, l, end] of LIMBS) for (const [id, to] of [[u, l], [l, end]]) { const d = way(id, to); rest[id] = new Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize().applyQuaternion(turn(id).invert()); }
    const front = (id) => rest[id].clone().applyQuaternion(turn(id));
    for (const facing of [1, -1]) for (const what of ['crouch', 'jump', 'down', ...Object.keys(c.moves)]) {
      const { s, f, show } = scene(a, facing), m = c.moves[what];
      for (let i = 0; i < 90; i++) {
        if (m && i === 15) Object.assign(f, { action: 'attack', moveId: what, actionTick: 0, y: m.air ? 90 : 0 });
        if (what === 'down' && i === 15) Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
        run(s, 1, what === 'crouch' && i < 50 ? IN.DOWN : what === 'jump' && i === 15 ? IN.UP : 0); show();
        for (const [u, l, end, side] of LIMBS) {
          const first = way(u, l), second = way(l, end), where = `${what}, facing ${facing}, ${f.action} tick ${f.actionTick}`;
          assert.ok(side * front(u).dot(second) > -1e-3, `${where}: ${u} shows its back`); assert.ok(side * front(l).dot(first) < 1e-3, `${where}: ${l} shows its back`);
        }
      }
    }
  });

  test(`${file}: he turns round, he is not turned into his mirror image`, async () => {
    const a = await actor(file), chest = () => { const l = a.at('armB_u'), r = a.at('armF_u'), n = a.at('hips'); return l.sub(n).cross(r.sub(n)); }; // toward his front
    const { s, f, next } = scene(a); next(20);
    const way = (v) => [Math.sign(v.x), Math.sign(v.z)];
    assert.deepEqual(way(chest()), [1, 1], 'to the right and to the camera'); assert.ok(a.at('handF').z > a.at('handB').z, 'his right hand is the near one');
    s.fighters[1].x = 100; const seen = [];
    for (let i = 0; i < 12; i++) { next(); seen.push(chest()); }
    assert.equal(f.facing, -1); assert.deepEqual(way(chest()), [-1, 1]); assert.ok(a.at('handF').z < a.at('handB').z, 'his left hand is the near one');
    assert.ok(seen.every((v) => v.z > 0), 'the chest passes before the camera'); assert.ok(seen.some((v, i) => i && Math.abs(v.x) < 0.5 * Math.abs(seen[0].x)), 'by degrees');
  });

  test(`${file}: what hangs swings, comes to rest, and is the same every time`, async () => {
    const runs = [];
    for (let i = 0; i < 2; i++) {
      const a = await actor(file), sc = scene(a), tips = () => a.springs.rods.map((r) => r.at.clone());
      sc.next(150); const { f } = sc, from = tips(), x = f.x, still = [];
      for (let k = 0; k < 20; k++) { f.x += 8; sc.next(); } // pushed along
      const moved = tips().map((p, k) => p.x - from[k].x - (f.x - x) / M);
      assert.ok(moved.filter((d) => d < -0.005).length > moved.length / 2, `they lag behind: ${moved.map((d) => d.toFixed(3))}`);
      sc.next(150); for (let k = 0; k < 10; k++) { const was = tips(), hip = a.at('hips'); sc.next(); const step = a.at('hips').sub(hip); still.push(...tips().map((p, j) => p.sub(was[j]).sub(step).length())); }
      assert.ok(Math.max(...still) < 0.01, `at rest: ${Math.max(...still)}`);
      runs.push(tips().flatMap((p) => p.toArray()));
      assert.ok(runs[i].every(Number.isFinite));
    }
    assert.deepEqual(runs[0], runs[1]);
  });

  // Where each flap hangs from the belt, after every tick of a kick or of a blow that lifts a thigh: how deep it is under the skin of a thigh, as the mesh itself is bent in
  // that tick and not a stiff piece in its place, less what that place has under the skin of his lower body when nothing moves. The skin of the whole lower body cannot be
  // asked in the kick too: a raised thigh goes into the trunk, and the skin of the trunk that is in the thigh then is near to every place of the belt.
  // Asked of the figures that go out. On the mannequin, that nobody sees, it stays up to 4.1 in the thigh in cU: the belt takes of the push of a thigh only the part that goes
  // along the trunk (skirt.js), and the whole way out along it, that push over the cosine between the two, has no end that comes from the body where the trunk lies on the thigh.
  if (file.startsWith('assets/models/')) test(`${file}: no flap of the skirt hangs from inside a raised thigh`, async () => {
    const a = await actor(file), { root, size: unit } = a.puppet, scale = root.scale.x * unit, hem = a.springs.rods.filter((r) => r.id.startsWith('hem'));
    const thighs = fleshOf(root, /^leg[FB]_u$/), body = fleshOf(root, /^(hips|torso|leg|belly)/), top = (r) => new Vector3().setFromMatrixPosition(r.b.matrixWorld);
    body.bend(); const rest = hem.map((r) => Math.max(0, body.depth(top(r)))), wrong = [];
    for (const move of LIFTS.filter((id) => c.moves[id])) for (const facing of [1, -1]) {
      const { f, next } = scene(a, facing); next(20); Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null });
      for (let tick = 1; tick <= 16; tick++) {
        next(); thighs.bend();
        hem.forEach((r, i) => { const d = thighs.depth(top(r)), deep = (d > 0 ? d - rest[i] : d) / scale; if (!(deep < 3)) wrong.push(`${move} at ${tick}, facing ${facing}: ${r.id} ${deep.toFixed(1)}`); });
      }
    }
    assert.deepEqual(wrong, []); // a depth that is not a number is in the list too
  });

  // What a thigh's stop promises (skirt.js): a flap that is let go to where it falls with no leg under it is held no farther past where it is told to lie than the stop leaves
  // it free, round the axis of the stop. Asked of hold() itself, with a skirt of its own, after every tick of the same moves. And it is asked of something: the thigh that a move
  // lifts, the one whose knee comes up most against its hip, holds a flap so in the tick in which it is highest.
  if (look.chains.hem) test(`${file}: a flap that falls into a raised thigh is held where the stop of that thigh says`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, ring = a.measured.chains.find((chain) => chain.skirt && !chain.above).skirt, skirt = createSkirt(ring, bones), wrong = [];
    const flat = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis)), past = ({ axis, free }, end, rest) => { const p = flat(end, axis), q = flat(rest, axis); return Math.atan2(p.clone().cross(q).dot(axis), p.dot(q)) - free; };
    root.updateMatrixWorld(true); const high = (t) => a.at(t.knee).y - a.at(t.id).y, still = ring.limbs.map(high);
    for (const move of LIFTS.filter((id) => c.moves[id])) for (const facing of [1, -1]) {
      const { f, next } = scene(a, facing); next(20); Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null });
      const top = { rise: -Infinity }, holds = ring.limbs.map(() => new Set()); // by thigh: the ticks in which its stop holds a flap
      for (let tick = 1; tick <= 16; tick++) {
        next(); root.updateMatrixWorld(true); skirt.tell(Math.min(0, root.position.y), root.scale.x);
        ring.limbs.forEach((t, j) => { const rise = high(t) - still[j]; if (rise > top.rise) Object.assign(top, { rise, j, tick }); });
        for (const flap of skirt.flaps) flap.under.forEach((stop, j) => {
          const end = flap.falls.clone().applyQuaternion(skirt.belt.turned); if (stop.free === Infinity || !(past(stop, end, flap.rest) > 0)) return;
          skirt.hold(flap, end); holds[j].add(tick);
          const left = past(stop, end, flap.rest); if (!(left < 1e-9)) wrong.push(`${move} at ${tick}, facing ${facing}: ${flap.id} is ${((left * 180) / Math.PI).toFixed(1)} degrees past the stop of ${ring.limbs[j].id}`); // 1e-9: the rounding
        });
      }
      if (!holds[top.j].has(top.tick)) wrong.push(`${move}, facing ${facing}: ${ring.limbs[top.j].id} is highest at ${top.tick} and holds no flap there`);
    }
    assert.deepEqual(wrong, []);
  });

  // Seen from the middle of the belt, what hangs over a skirt is behind the cloth of that: on the way out from a point of it no more of the skirt comes.
  // 4 cm: the folds of the two cloths lie in each other there, and what is kept out are places of the one and straight lines of the other.
  for (const chain of Object.values(look.chains).filter((x) => x.over)) test(`${file}: ${chain.bones[0]} hangs over the skirt, not through it, when he stands in guard and when he walks`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, hem = look.chains[chain.over].bones, skirt = fleshOf(root, new RegExp(`^${chain.over}L?_`)), points = followers(root), own = chain.bones.flatMap((id) => points[id].filter(([, w]) => w > 0.5).map(([p]) => [bones[id], p]));
    const stood = bones.hips.getWorldQuaternion(new Quaternion()).invert(), up = new Vector3(), middle = new Vector3(), way = new Vector3();
    const inIt = () => {
      skirt.bend(); up.set(0, 1, 0).applyQuaternion(bones.hips.getWorldQuaternion(new Quaternion()).multiply(stood)); middle.set(0, 0, 0); for (const id of hem) middle.add(a.at(id)); middle.divideScalar(hem.length);
      return own.map(([b, p]) => { const at = b.localToWorld(p.clone()); way.subVectors(at, middle); way.addScaledVector(up, -way.dot(up)).normalize(); return (skirt.beyond(at, way) / root.scale.x) * M; });
    };
    const rest = inIt(), wrong = [];
    for (const facing of [1, -1]) for (const [what, bits] of [['stands', 0], ['walks', facing > 0 ? IN.RIGHT : IN.LEFT], ['walks back', facing > 0 ? IN.LEFT : IN.RIGHT]]) {
      const { s, show, next } = scene(a, facing); next(30); for (let t = 1; t <= 30; t++) { run(s, 1, bits); show(); if (t % 6) continue; const deep = Math.max(...inIt().map((x, i) => x - rest[i])); if (deep > 4) wrong.push(`${what}, facing ${facing}, tick ${t}: ${deep.toFixed(1)} cm`); }
    }
    assert.ok(own.length > 100); assert.deepEqual(wrong, []);
  });

  test(`${file}: when the hips turn fast the skirt goes round with the belt`, async () => {
    const a = await actor(file), { root } = a.puppet, { next } = scene(a); next(30);
    const hem = a.springs.rods.filter((r) => r.id.startsWith('hem')), was = hem.map((r) => r.b.quaternion.clone());
    for (let i = 0; i < 3; i++) { root.rotation.y += (26 * Math.PI) / 180; root.updateMatrixWorld(true); a.springs.tick(); } // as in K2
    hem.forEach((r, i) => { const by = (r.b.quaternion.angleTo(was[i]) * 180) / Math.PI; assert.ok(by < 20, `${r.id} is left behind: ${by.toFixed(0)} degrees`); });
  });

  test(`${file}: the back is not wrung: the hips follow the shoulders in the widest blows`, async () => {
    const a = await actor(file), { bones } = a.puppet; a.puppet.root.updateMatrixWorld(true);
    const front = Object.fromEntries(['hips', 'torso'].map((id) => [id, new Vector3(0, 0, 1).applyQuaternion(bones[id].getWorldQuaternion(new Quaternion()).invert())]));
    for (const facing of [1, -1]) for (const [move, tick] of [['L3', 9], ['H', 11]].filter(([id]) => c.moves[id])) {
      const { f, next } = scene(a, facing); next(20); Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null }); next(tick);
      const [h, t] = ['hips', 'torso'].map((id) => { const v = front[id].clone().applyQuaternion(bones[id].getWorldQuaternion(new Quaternion())); return Math.atan2(v.x, v.z); });
      const by = (Math.abs(Math.atan2(Math.sin(h - t), Math.cos(h - t))) * 180) / Math.PI; assert.ok(by < 60, `${move}, facing ${facing}: ${by.toFixed(0)} degrees`);
    }
  });

  test(`${file}: who is hit has his arm before the belly, not through it`, async () => {
    const a = await actor(file), { bones, root } = a.puppet; root.updateMatrixWorld(true);
    const stands = bones.torso.matrixWorld.clone(), belt = a.at('hips'), trunk = trunkOf(followers(root), bones, ['hips', 'torso', ...bonesWith(look, 'body').flat()], belt, a.at('head'));
    for (const facing of [1, -1]) {
      const { f, next } = scene(a, facing), s = facing > 0 ? 'F' : 'B'; next(20); Object.assign(f, { action: 'hitstun', stun: 60, actionTick: 0 }); next(8);
      const middle = bones[`arm${s}_l`].localToWorld(bones[`hand${s}`].position.clone().multiplyScalar(0.5)), p = bones.torso.worldToLocal(middle).applyMatrix4(stands).sub(belt), [side, before, behind] = trunk(p.y);
      const out = Math.hypot(p.x / side, p.z / (p.z > 0 ? before : behind)); assert.ok(out > 1, `facing ${facing}: ${out.toFixed(2)}, 1 is the skin`);
    }
  });

  test(`${file}: in every move and thrown on the floor, nothing goes under it`, async () => { hangsRight(await actor(file), scene, c); });
}

// A thigh made up for this, so that where its skin is can be said and not only measured: oval, much deeper to the front than to the side, and deeper from 15 cm down than at the hip, as the leg of
// wide trousers is. From a belt 10 cm over the hip hangs a ring of flaps that go a little outward: at rest they are out of it. Half a centimetre is what surfaceOf() is out by here: the oval has 16 corners there.
// `beside`: where the thigh is, to the side of the middle of the belt, `cuts`: as in models/. The cloth of a flap is a flat piece as wide as half the way to the next one, on both sides.
const WIDE = 0.1, deepAt = (s) => 0.08 + 0.4 * Math.min(0.15, Math.max(0, s));
function overOval(beside, cuts = []) {
  const BELT = 0.13, ids = Array.from({ length: 8 }, (_, i) => `hem_${i + 1}`), round = Array.from({ length: 64 }, (_, i) => (i / 32) * Math.PI), angle = (i) => (i * Math.PI) / 4;
  const home = (i) => new Vector3(Math.sin(angle(i)) * BELT, 0, Math.cos(angle(i)) * BELT), hang = (i) => new Vector3(Math.sin(angle(i)) * 0.12, -1, Math.cos(angle(i)) * 0.12).normalize(), aside = (i, to) => home(i + to).sub(home(i)).multiplyScalar(0.5);
  const points = { knee: [], hips: round.flatMap((a) => [0, 0.1, 0.2, 0.3, 0.4].map((y) => [new Vector3(Math.sin(a) * 0.05, y, Math.cos(a) * 0.05), 1])) }; // the trunk is thin: it is in nobody's way here
  points.thigh = round.flatMap((a) => Array.from({ length: 46 }, (_, i) => [new Vector3(Math.sin(a) * WIDE, -i / 100, Math.cos(a) * deepAt(i / 100)), 1])); ids.forEach((id, i) => { points[id] = [-1, 0, 1].flatMap((to) => [0, 0.2, 0.4].map((y) => [hang(i).multiplyScalar(y).add(aside(i, to)), 1])); });
  const bones = {}, bone = (name, on, x, y, z) => { const b = new Bone(); b.name = name; b.position.set(x, y, z); on?.add(b); bones[name] = b; return b; };
  const hips = bone('hips', null, 0, 1, 0), thigh = bone('thigh', hips, beside, -0.1, 0); bone('knee', thigh, 0, -0.45, 0); ids.forEach((id, i) => { const { x, y, z } = home(i); bone(id, hips, x, y, z); }); hips.updateMatrixWorld(true);
  const skirt = createSkirt(measureSkirt({ model: hips, bones, points, body: ['hips'], ids, chain: { from: 'hips', clear: [['thigh', 'knee']], cuts }, rods: ids.map((id, i) => ({ id, axis: hang(i), long: 0.4, reach: 1, follow: 0 })) }), bones);
  return {
    flaps: skirt.flaps, hold: skirt.hold, lift: (degrees) => { thigh.rotation.x = (-degrees * Math.PI) / 180; hips.updateMatrixWorld(true); skirt.tell(-10, 1); hips.updateMatrixWorld(true); },
    // how far in the thigh a place of the cloth of the flap `i` is, in cm: `h` of the way down, on its rod or, `to` one side, on its edge; null: it is behind him, beside the thigh or past the knee
    under: (i, h, to = 0) => {
      const f = skirt.flaps[i], p = thigh.worldToLocal(hang(i).multiplyScalar(h * f.reach).add(aside(i, to)).applyQuaternion(new Quaternion().setFromUnitVectors(f.hang, f.rest)).add(new Vector3().setFromMatrixPosition(bones[f.id].matrixWorld)));
      return f.home.z <= 0 || Math.abs(p.x) >= WIDE || -p.y < 0 || -p.y > 0.45 ? null : (deepAt(-p.y) * Math.sqrt(1 - (p.x / WIDE) ** 2) - p.z) * 100;
    },
  };
}
test('a flap lies on the skin of the thigh that lifts it, beside the middle of the thigh too and where the thigh is thicker than under the belt at rest', () => {
  const wrong = []; let asked = 0;
  for (const beside of [-0.06, 0, 0.06]) {
    const { flaps, lift, under } = overOval(beside);
    for (const up of [60, 80, 100]) { lift(up); flaps.forEach((f, i) => { for (const h of [0, 0.5, 1]) { const deep = under(i, h); if (deep === null) continue; asked++; if (!(deep < 0.5)) wrong.push(`thigh ${beside * 100} to the side, lifted ${up}: ${f.id}, ${h} of the way down, is ${deep.toFixed(1)} cm in it`); } }); }
  }
  assert.ok(asked > 30, `${asked} places`); assert.deepEqual(wrong, []);
});
// The whole piece is asked in one place, over the middle of the thigh; it is flat and the thigh is not, so its edge may be a little deeper: 1 cm.
test('a flap beside a cut lies on the thigh with all its cloth, as far as the cut', () => {
  const wrong = []; let asked = 0;
  for (const beside of [3, 5, 7]) {
    const { flaps, lift, under } = overOval(beside / 100, [['hem_1', 'hem_2']]);
    for (const up of [60, 80, 100]) { lift(up); for (const [i, to] of [[0, 1], [1, -1]]) for (const h of [0.5, 1]) { const deep = under(i, h, to); if (deep === null) continue; asked++; if (!(deep < 1)) wrong.push(`thigh ${beside} to the side, lifted ${up}: the edge of ${flaps[i].id}, ${h} of the way down, is ${deep.toFixed(1)} cm in it`); } }
  }
  assert.ok(asked > 15, `${asked} places`); assert.deepEqual(wrong, []);
});

test('a thigh stops a flap that swings down on it where the cloth of that lies on it, not where its line would be in it', () => {
  const wrong = [];
  for (const [beside, i] of [[0, 0], [3, 0], [5, 0], [7, 0], [3, 1], [5, 1]]) {
    const { flaps, lift, hold } = overOval(beside / 100, [['hem_1', 'hem_2']]);
    for (const up of [60, 80, 100]) {
      lift(up); const f = flaps[i], way = f.rest.clone().applyAxisAngle(new Vector3(1, 0, 0), Math.PI / 6); hold(f, way); // 30 degrees down, into the thigh
      const under = ((Math.atan2(f.rest.z, -f.rest.y) - Math.atan2(way.z, -way.y)) * 180) / Math.PI; if (!(under < 1)) wrong.push(`thigh ${beside} to the side, lifted ${up}: ${f.id} is stopped ${under.toFixed(1)} degrees under where it lies`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('the check says what is wrong', () => {
  let look = MODELS.babbo;
  const whole = () => { const { json } = readGlb(fs.readFileSync('trial/mannequin.glb')); return json; }, bytes = fs.readFileSync('trial/mannequin.glb');
  const bin = bytes.subarray(20 + bytes.readUInt32LE(12) + 8), wrong = (change) => {
    const json = whole(); change(json); const { bufferViews, accessors } = json, g = createGlb(json); json.bufferViews = bufferViews; json.accessors = accessors;
    const keep = json.bufferViews.slice(); g.put(new Uint8Array(bin)); json.bufferViews = keep; return checkGlb(g.bytes(), look).wrong;
  };
  assert.deepEqual(wrong(() => {}), []);
  assert.deepEqual(wrong((j) => { j.nodes.find((n) => n.name === 'beard_2').name = 'Beard2'; }).slice(0, 1), ['no bone beard_2']);
  assert.deepEqual(wrong((j) => { j.animations = [{}]; }), ['has animations']);
  assert.deepEqual(wrong((j) => { j.extensionsRequired = ['KHR_draco_mesh_compression']; }), ['needs the extension KHR_draco_mesh_compression']);
  assert.match(wrong((j) => { j.nodes[0].rotation = [0, 1, 0, 0]; }).join(), /armF is not 45 degrees down on his right/); // he shows his back
  assert.match(wrong((j) => { const n = j.nodes.find((x) => x.name === 'armF_l'); n.translation = n.translation.map((x) => x / 2); }).join(), /armF is 0\.49\d of the height of the hips, at least 0\.64/);
  assert.match(wrong((j) => { j.nodes[0].translation = [0, 1.1, 0]; }).join(), /toeF is not on the floor/);
  assert.deepEqual(wrong((j) => { j.materials[0].occlusionTexture = { index: 2 }; }), ['babbo: a picture of the occlusion, which is where the mask of the cloth is']);
  assert.deepEqual(wrong((j) => { delete j.materials[0].pbrMetallicRoughness.metallicRoughnessTexture; }), ['babbo: no picture of the roughness, with the mask of the cloth in its red']);
  const real = readGlb(fs.readFileSync('assets/models/babbo.glb')), named = (what) => real.image(real.json.images.findIndex((x) => x.name === what));
  assert.ok(lossless(named('rough'))); assert.ok(!lossless(named('color')));
  look = MODELS.gesu; const his = wrong(() => {}); // chains are whole or not there: those he misses, and those he should not have
  for (const x of ['no bone hairN_3', 'no bone mantle_1', 'a bone he does not have: beard_1', 'a bone he does not have: pompom']) assert.ok(his.includes(x), x);
});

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
// Skin between two bones that are turned against each other closes: at a right angle it has seven tenths of its width, at half a turn it is a point. Asked of those who have the bones, in their
// own moves and in what they do when nobody touches them after a win. And whoever is back in guard, also from a blow that a hit has cut, has not kept a whole turn of it.
test('twist bones: the skin of an upper arm is never wrung to a point, nothing jumps, and in guard no arm is a whole turn too far', async () => {
  let asked = 0;
  for (const file of FILES) {
    const who = modelOf(file), c = getChar(who), puppet = createPuppet(await loadBare(file), MODELS[who]); if (!puppet.bones.twistF_1) continue;
    const check = twistsOf(puppet); asked++;
    for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves)) for (const hit of [0, 40]) {
      const s = place(newFight({ chars: [who, who] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f] = s.fighters, motion = createMotion(); let last = null;
      for (let i = 0; i < 120; i++) {
        if (i === 10) Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
        if (i === hit) Object.assign(f, { action: 'hitstun', actionTick: 0, moveId: null, stun: 20 });
        run(s, 1); const p = motion.pose(s, f, c), where = `${file}, ${id}, facing ${facing}, tick ${i}${hit ? `, hit at ${hit}` : ''}`; puppet.pose(bonesOf(c, p, 1, f.y / (c.stats.h / 200)), p, (p.flip ? -1 : 1) * f.facing, { cut: !FREE.has(f.action), held: guardOf(f.action) });
        const now = check(where), still = guardOf(f.action) === 'guard' && i > 100;
        now.forEach(({ arm, half }, k) => {
          const most = (Math.max(apart(half, 0), apart(arm, half)) * 180) / Math.PI, was = last?.[k]; if (!hit) assert.ok(most < 120, `${where}: ${most} degrees between two neighbours`);
          if (was && !hit) assert.ok(apart(half, was.half) < apart(arm, was.arm) + 1e-4, `${where}: the half goes from ${was.half} to ${half}, the arm from ${was.arm} to ${arm}`);
          if (still) assert.ok(apart(half, Math.atan2(Math.sin(arm), Math.cos(arm)) / 2) < 1e-4, `${where}: a whole turn too far`);
        }); last = now;
      }
    }
  }
  assert.ok(asked, 'nobody has them');
});

// San Giuseppe, before his file is there: his poses and his tools with the body of Babbo.
test('a tool is in the fist, and it goes as far from the hand as the drawn one, both ways', async () => {
  const c = getChar('giuseppe'), size = c.stats.h / 200, puppet = createPuppet(await loadBare('assets/models/babbo.glb'), MODELS.babbo, rigOf(c).poses.idle.turn.arms), stage = new Scene(), things = createThings(stage, puppet), used = new Set();
  puppet.root.scale.setScalar(size / M / puppet.size); stage.add(puppet.root);
  for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves).filter(([, x]) => x.prop)) {
    const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f] = s.fighters, motion = createMotion(); run(s, 1);
    Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
    for (let i = 0; i < m.startup + 1; i++) {
      run(s, 1); const [one] = castOf(s, [f], [motion.pose(s, f, c)]), segs = bonesOf(c, one.pose, 1, f.y / size), way = one.body.facing;
      puppet.root.position.set(f.x / M, f.y / M, 0); puppet.pose(segs, one.pose, way, { cut: true }); things.put(one, segs, way, size / M); if (i < 3) continue;
      const tool = things.made[m.prop]; assert.ok(tool.visible); used.add(m.prop); assert.ok(Object.entries(things.made).every(([k, t]) => t.visible === (k === m.prop)), `${id}: one tool at a time`);
      let front = -Infinity; tool.updateMatrixWorld(true); tool.traverse((o) => { const p = o.geometry?.attributes.position; for (let k = 0; k < (p?.count ?? 0); k++) front = Math.max(front, way * new Vector3().fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).x); });
      const wrist = new Vector3().setFromMatrixPosition(puppet.bones[way > 0 ? 'handF' : 'handB'].matrixWorld), drawn = tipOfTool(one.bones, one.tool, size).x - one.bones.find((b) => b.id === 'armF_l').x2, off = (front - way * wrist.x) * M - drawn;
      assert.ok(Math.abs(off) < 10, `${id}, facing ${facing}, tick ${f.actionTick}: the front of the ${m.prop} is ${off.toFixed(1)} off`); // the drawn one is held at the wrist, this one in the fist
    }
  }
  assert.deepEqual([...used].sort(), [...HELD].sort()); things.put({ halo: false, tool: null }); assert.ok(Object.values(things.made).every((t) => !t.visible));
  const over = () => { puppet.root.updateMatrixWorld(true); things.put({ halo: true, tool: null }, null, 1, 1 / M); return things.made.halo.position.clone().sub(new Vector3().setFromMatrixPosition(puppet.bones.head_top.matrixWorld)); };
  puppet.bones.torso.rotateZ(1); const leaning = over(); assert.ok(things.made.halo.visible && Math.abs(leaning.x) < 1e-6 && leaning.y > 0.05, 'over his head, whichever way it leans');
  puppet.root.rotation.z = Math.PI; const turned = over(); assert.ok(turned.add(leaning).length() < 1e-6, 'and under it, when a scene has turned him upside down');
  things.leave(); assert.deepEqual(stage.children, [puppet.root]);
});
// So with Gesù: the poses are his, the body is not yet.
for (const id of ['gesu', 'babbo']) test(`In Croce: the hands are on the beam, both ways, as tall as ${id}`, async () => {
  const c = getChar(id), size = c.stats.h / 200, { poses } = rigOf(c), puppet = createPuppet(await loadBare('assets/models/babbo.glb'), MODELS.babbo, poses.idle.turn.arms); puppet.root.scale.setScalar(size / M / puppet.size);
  const reach = puppet.spread(bonesOf(c, poses.onCross, 1), poses.onCross, CROSS.beam / size); assert.ok(Math.min(reach.near, reach.far) > 85, 'his arms are longer than those of the drawing');
  for (const facing of [1, -1]) for (const [action, nailed] of [['nail1', 1], ['nail2', 2], ['crucified', 2]]) {
    const s = place(newFight({ chars: ['giuseppe', id] }), 300, 700), f = s.fighters[1], motion = createMotion(); Object.assign(f, { action, facing });
    const pose = motion.pose(s, f, c); puppet.root.position.set(f.x / M, 0, 0); puppet.pose(bonesOf(c, pose, 1, 0), pose, facing, { cut: true, nailed: nailsOf(action), ticks: 20 }); // out of the guard by degrees
    assert.equal(nailsOf(action), nailed);
    for (const [id, to] of [['handB', reach.near], ['handF', -reach.far]].slice(0, nailed)) { // named as in the pose: who faces left has his other hand there
      const [shoulder, elbow, hand] = [id.replace('hand', 'arm') + '_u', id.replace('hand', 'arm') + '_l', id].map((x) => new Vector3().setFromMatrixPosition(puppet.bones[facing > 0 ? x : x.replace(/([FB])(?=_|$)/, (m) => (m === 'F' ? 'B' : 'F'))].matrixWorld).multiplyScalar(M)), why = `${action} ${id}, facing ${facing}`;
      const off = Math.hypot((hand.x - f.x) * facing - to * size, hand.y - CROSS.beam), arm = shoulder.distanceTo(elbow) + elbow.distanceTo(hand), line = shoulder.clone().lerp(hand, 0.5);
      assert.ok(off < 3, `${why}: ${off.toFixed(1)} off`); assert.ok(elbow.y < line.y, `${why}: the elbow is up`);
      if (action === 'crucified') assert.ok(shoulder.distanceTo(hand) / arm > 0.94, `${why}: bent, ${(shoulder.distanceTo(hand) / arm).toFixed(2)}`);
    }
  }
});

test('the numbers of the page: frames a second, and the slow ones', () => {
  const m = createMeter(); let t = 0;
  for (let i = 0; i < 400; i++) { t += i % 10 ? 16 : 32; m.frame('a', t, 3); }
  assert.equal(Math.round(m.now.fps), 57); assert.equal(m.now.p95, 32); assert.equal(m.now.work, 3); assert.ok(m.now.seconds < 5.1);
  m.pause(); t += 60000; m.frame('a', t, 3); assert.equal(m.now.p95, 32, 'the time away is not a frame');
  for (let i = 0; i < 100; i++) { t += 8; m.frame('b', t, 1); }
  assert.equal(Math.round(m.now.fps), 125); assert.deepEqual(m.all.map(([k]) => k), ['a', 'b']);
});
