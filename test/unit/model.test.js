import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMeter } from '../../trial/meter.js';
import { createPuppet, FREE, guardOf, nailsOf } from '../../src/render/figures/solid/puppet.js';
import { coneOf, followers, thickness, trunkOf } from '../../src/render/figures/solid/mesh.js';
import { createSprings, measureSprings } from '../../src/render/figures/solid/springs.js';
import { createSkirt, measureSkirt } from '../../src/render/figures/solid/skirt.js';
import { Bone, cloneSkinned, Quaternion, Scene, Vector3 } from '../../src/vendor/three.js';
import { readModel } from '../../src/render/figures/solid/scene.js';
import { modelOf, MODELS, READY, urlOf } from '../../src/render/figures/solid/models/index.js';
import { checkGlb } from '../../tools/check-glb.mjs';
import { createGlb, lossless, readGlb } from '../../tools/glb.mjs';
import { FATALITIES } from '../../src/data/fatalities.js';
import { getChar, ROSTER } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { CROSS } from '../../src/render/props.js';
import { HELD } from '../../src/render/tools.js';
import '../../src/render/own/index.js';
import { tipOfTool } from '../helpers/tool.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createThings, thingsOf } from '../../src/render/figures/solid/things.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { createFinishers } from '../../src/render/finishers.js';
import { createMotion } from '../../src/render/motion.js';
import { fleshOf, loadBare } from '../helpers/model.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { findFatality } from '../../src/sim/finish.js';
import { newFight, place, run, tap } from '../helpers/sim.js';

// The models in 3D and what moves them (docs/model.md), without a screen.
const LIFTS = ['H', 'cU', 'L3', 'K1', 'K2', 'cH']; // the moves that lift a thigh to the belt: of each fighter those he has
const FILES = ['assets/models', 'trial'].flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => `${dir}/${f}`)), M = 100;
// Where an arm is before the face, by the move or by what he does: how much of the surface of the face at most, in 100, and for how many ticks in one go; no number: as long as he does it. It is what it was when this
// was written, to the next 5, at every tick: where it is much and for 1, nobody sees it. It is right there: in a blow to the height of the head the arm crosses it on the way to the other man, in a block and in a crouch the fists are before the face to guard it,
// and an arm that goes up or comes down in front of him passes there. What is not named here is free, to 5 in 100.
const COVERS = {
  babbo: { idle: [15, 5], crouch: [65], blockstun: [95], L3: [30, 15], H: [55, 1], cL: [20, 10], cH: [95, 5], K1: [10, 5], K2: [10, 10], cK: [10, 5], cU: [75, 30], jL: [35, 5], jH: [85, 5], tormenta: [85, 20], regalo: [20, 15], slitta: [20, 10], camino: [95, 20], comignolo: [95, 50], throw: [20, 30], glory: [100, 15], L1: [10, 1] },
  gesu: { H: [40, 5], cacciata: [100, 10], glory: [100, 5], moltiplica: [20, 10], ascensione: [100, 1] },
  bue: { cH: [20, 5], cU: [10, 5], glory: [85, 10], blockstun: [10] },
  asinello: { crouch: [45], blockstun: [50], H: [40, 1], cH: [20, 5], K2: [65, 5], cU: [35, 10], jH: [20, 5], rotolata: [25, 20], impennata: [15, 10], doppio: [65, 5], glory: [75, 10] },
  giuseppe: { H: [85, 5], blockstun: [25], cU: [15, 10], bottega: [85, 5], glory: [90, 5] },
  madonna: { crouch: [10], H: [70, 5], K2: [65, 15], peccato: [70, 15], spire: [65, 10], throw: [60, 10], glory: [65, 10], coda: [10, 1] },
  germano: { H: [45, 1], urlo: [20, 5], cravattata: [35, 10], pugnoTavolo: [80, 10] },
  mario: { blockstun: [75], H: [70, 1], cU: [15, 5], abbraccio: [10, 1], ciabatta: [95, 5], glory: [95, 10] },
  margherita: { blockstun: [30] },
  padrepio: { levitazione: [20, 5], glory: [100, 10] },
};
// Where the skirt went into him: the move or `down`, from which tick to which it is asked, and how deep it may be, in cm: the mean of all its points, also of those that are out of him.
const SINKS = { babbo: { down: [30, 45, 0.3] }, bue: { aratura: [10, 50, 0.04], incornata: [10, 40, 0.03] } };
// How far the front of the skirt may be from his skin when he lies, in cm, the mean of its points: a cloth has folds, and not all of it lies on him.
const LIES = { babbo: 7.5, gesu: 9.5, bue: 5.5, giuseppe: 7.4 };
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
    const s = place(newFight({ chars: [who, who] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f] = s.fighters, motion = createMotion(); let was = 0, since = 0;
    springs.reset();
    const show = () => {
      const pose = motion.pose(s, f, c), way = pose.flip ? -f.facing : f.facing, bones = bonesOf(c, pose, 1, f.y / size), [{ spins }] = castOf(s, [f], [pose]); since = was && way !== was ? 1 : since + 1; was = way;
      puppet.root.position.set(f.x / M, f.y / M, 0); puppet.pose(bones, pose, way, { cut: f.action !== 'idle', spins, held: guardOf(f.action) }); springs.tick((f.on ?? 0) / M);
      return { way, turning: spins && since < 8, by: Object.fromEntries(bones.map((b) => [b.id, b])) }; // eight ticks to turn round, in a blow that does (puppet.js)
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
// A tail (serpent.js). `low()`: how high over the floor the lowest of its skin is, in units.
function tailOf({ puppet }, look, U) {
  const pts = followers(puppet.root), p = new Vector3(), skin = (look.tail ?? []).map((id) => [puppet.bones[id], pts[id].filter(([, w]) => w > 0.5).map(([q]) => q)]);
  return { low: () => Math.min(...skin.map(([b, own]) => own.reduce((l, q) => Math.min(l, p.copy(q).applyMatrix4(b.matrixWorld).y), Infinity))) * U };
}
const bonesWith = (look, what) => Object.values(look.chains).filter((x) => x[what]).map((x) => x.bones);

test('who is shown in 3D is who has a file, and no other: the game asks for no model that is not there, and no file waits there unseen', () => {
  assert.deepEqual(READY.map((id) => MODELS[id].file).sort(), fs.readdirSync('assets/models').sort());
  for (const id of READY) assert.ok(fs.existsSync(new URL(urlOf(id))), urlOf(id));
});
// The page reads it when the model has come (solid/scene.js), so that the first frame of a fight does not: once, from a copy, and no other numbers than a fighter read for himself.
const reads = (model) => { let n = 0; model.traverse((m) => { if (!m.isSkinnedMesh) return; const { position } = m.geometry.attributes, { getX } = position; position.getX = function (i) { n += 1; return getX.call(this, i); }; }); return () => n; };
for (const id of ['babbo', 'madonna']) test(`what a puppet and its springs read from a model is read once for all who are made of it, and it is what each of them would read: ${id}`, async () => { // she has a tail and no feet
  const look = MODELS[id], { scene } = stageOf(id, look), model = await loadBare(`assets/models/${id}.glb`), state = () => { const all = []; model.traverse((o) => all.push(o.parent?.uuid, ...o.matrix.elements, ...o.matrixWorld.elements)); return all; };
  const was = state(), read = readModel(model, look); assert.equal(readModel(model, look), read, 'once'); assert.deepEqual(state(), was, 'the model is as it came');
  const count = reads(model), [given, own] = [read, {}].map(({ body, springs }) => { const puppet = createPuppet(cloneSkinned(model), look, undefined, body), one = { puppet, springs: createSprings(puppet, springs), count: count() }; createThings(new Scene(), puppet).make({ halo: true, tools: ['hammer'] }); return one; });
  assert.equal(given.count, 0, 'who is made of it reads no point'); assert.ok(own.count > 10_000, `alone he reads ${own.count}`);
  const turns = (a) => { const { f, next } = scene(a), all = [], parts = [...Object.values(a.puppet.bones), ...a.springs.rods.map((r) => r.b)]; next(20); Object.assign(f, { action: 'attack', moveId: 'K2', actionTick: 0, moveConnect: null }); for (let i = 0; i < 30; i++) { next(); all.push(...parts.flatMap((p) => [...p.quaternion.toArray(), ...p.position.toArray()])); } return all; };
  const a = turns(given), b = turns(own); assert.ok(a.length > 3000 && a.every(Number.isFinite)); assert.ok(a.every((x, i) => Object.is(x, b[i])), 'every bone and every rod, bit for bit');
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
  const who = modelOf(file), { c, size, look, actor, scene } = stageOf(who, MODELS[who]), skirt = Object.values(look.chains).some((x) => x.ring);
  test(`${file}: it is what docs/model.md asks for`, () => { assert.deepEqual(checkGlb(fs.readFileSync(file), look).wrong, []); });

  // What is out of the cone in which a lantern looks for shadows gives none and takes none, and the end of the cone is a straight line on the floor, or across his face.
  test(`${file}: in every move, both ways, and when he is thrown down, his skin is in the cone of a lantern, over him and far from him, and that of the other too`, async () => {
    const a = await actor(file), b = await actor(file), axis = new Vector3(), p = new Vector3(), wrong = [];
    const skinOf = ({ puppet: { root } }) => { const all = []; root.traverse((m) => { if (m.isSkinnedMesh) for (let i = 0; i < m.geometry.attributes.position.count; i += 9) all.push(m.applyBoneTransform(i, new Vector3().fromBufferAttribute(m.geometry.attributes.position, i)).applyMatrix4(m.matrixWorld)); }); return all; };
    scene(b, -1).next(); const other = skinOf(b); // eight metres from the left, in guard; the lanterns hang as in the places of the game
    for (const facing of [1, -1]) for (const id of [...Object.keys(c.moves), 'down']) {
      const { f, next } = scene(a, facing), m = c.moves[id]; next(5);
      Object.assign(f, m ? { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 } : { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
      for (let tick = 3; tick <= 60; tick += 3) {
        next(3); const skin = [...skinOf(a), ...other];
        for (const x of [0, 2, 9]) {
          const lamp = new Vector3(f.x / M + x, 2.44, 1.1), least = Math.cos(coneOf(lamp, [a.puppet.root, b.puppet.root], axis)), far = skin.reduce((m, q) => Math.min(m, p.subVectors(q, lamp).normalize().dot(axis)), 1);
          if (!(far > least - 1e-6)) wrong.push(`${id} at ${tick}, facing ${facing}, lantern at ${x}: ${((Math.acos(far) - Math.acos(least)) * 180 / Math.PI).toFixed(1)} degrees`);
        }
      }
    }
    assert.deepEqual(wrong, []);
  });

  // at the end of a kick the leg is all stretched, and the hip it hangs from is turned back: a few units are missing there. So it is with the shoulders,
  // which are 6 units further back than those of the drawing. The first two ticks go from the guard to the blow.
  test(`${file}: in every move hands and feet are where the game says, both ways`, async () => {
    const a = await actor(file);
    for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves)) {
      const { f, next } = scene(a, facing); next(1);
      Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
      for (let i = 0; i < 60; i++) {
        const { way, by, turning } = next(); if (f.action === 'idle') break; if (turning) continue;
        for (const s of ['F', 'B']) for (const [bone, seg, most] of [['hand', `arm${s}_l`, 9], ['foot', `leg${s}_l`, 5]].filter(([bone]) => a.puppet.bones[bone + s])) {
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
  // one before. The drawn elbow is taken on an upper arm as long as his: by the same turn a longer bone goes farther. Asked of who fights: the mannequin has the arms of nobody.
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
            const place = elbow.clone(), upper = elbow.sub(at).multiplyScalar(U), long = upper.length() / Math.hypot(u.x2 - u.x1, u.y2 - u.y1);
            return { s, place, elbow: upper.toArray(), goes: [hand.sub(at).multiplyScalar(U).toArray(), [(u.x2 - u.x1) * long, (u.y2 - u.y1) * long], [l.x2 - u.x1, l.y2 - u.y1]] };
          });
        };
        next(4); let was = look(); Object.assign(f, m ? { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 } : { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
        for (let i = 1; i <= 60; i++) { const now = look(); if ((m && f.action === 'idle') || see(i, now, was)) break; was = now; }
      };
      const leaps = [];
      ticks((i, now, was) => now.forEach(({ s, elbow, goes }, n) => {
        const by = far(elbow, was[n].elbow), most = Math.max(...goes.map((p, j) => far(p, was[n].goes[j]))) + 12; if (by > most) leaps.push({ i, n, what: `${id}, facing ${facing}, tick ${i}: elbow ${s} goes ${by.toFixed(1)}, at most ${most.toFixed(1)}` });
      }));
      for (const { i, n, what } of leaps) ticks((t, now) => { if (t >= i - 1) { trunk.bend(); assert.ok(trunk.before([now[n].place])[0] > thick, `${what}, and it is seen in tick ${t}`); } return t === i; });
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
  if (file.startsWith('assets/')) test(`${file}: in no move and in no finisher an arm stands before his face, but where that is right`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, names = []; root.traverse((o) => o.isBone && names.push(o)); root.updateMatrixWorld(true);
    const isArm = (b) => { while (b && !/^(arm|hand)[FB]/.test(b.name)) b = b.parent; return !!b; }, arms = fleshOf(root, new RegExp(`^(${names.filter(isArm).map((b) => b.name).join('|')})$`)), head = fleshOf(root, /^head/);
    // The face: from the chin to the brow, what is before the middle of the way from the joint of the head to its foremost point there. It is made of the triangles of the mesh, each as large as it is, and not
    // of its points: a model that is built again has other points, in other places, and the same face.
    const joint = a.at('head'), high = a.at('head_top').y - joint.y, between = ({ y }) => y > joint.y + 0.1 * high && y < joint.y + 0.7 * high, points = followers(root).head.filter(([, w]) => w > 0.5).map(([p]) => p.clone().applyMatrix4(bones.head.matrixWorld)).filter(between);
    head.bend(); const from = (joint.z + points.reduce((most, { z }) => Math.max(most, z), -Infinity)) / 2, rest = head.pieces(), face = rest.flatMap(({ at }, i) => (between(at) && at.z > from ? [i] : [])), sum = (list, f) => list.reduce((n, x, i) => n + f(x, i), 0), whole = sum(face, (i) => rest[i].area);
    assert.ok(face.length > 30, `${face.length} triangles`);
    // of what one sees of the face, how much is behind an arm, in 100 of its surface; who looks away has none to show
    const hidden = () => {
      arms.bend(); head.bend(); const now = head.pieces(), its = face.map((i) => now[i]), middles = its.map(({ at }) => at), behind = arms.before(middles); if (!behind.some((far) => far > 0)) return 0;
      const over = head.before(middles), seen = sum(its, ({ area }, i) => (over[i] < 0.004 ? area : 0)); return seen < whole / 10 ? 0 : (100 * sum(its, ({ area }, i) => (over[i] < 0.004 && behind[i] > 0 ? area : 0))) / seen;
    };
    const wrong = [], right = COVERS[who] ?? {}; let since = 0;
    const look = (id, where) => {
      const much = hidden(), [most, ticks = Infinity] = right[id] ?? [5]; since = much > 5 ? since + 1 : 0;
      if (much > most || since > ticks) wrong.push(`${where}: ${Math.round(much)} in 100 of the face are behind an arm, for ${since} ticks now`);
    };
    for (const facing of [1, -1]) for (const id of ['idle', 'walkF', 'walkB', 'crouch', 'blockstun', 'hitstun', 'dizzy', ...Object.keys(c.moves)]) {
      const { s, f, show, next } = scene(a, facing), m = c.moves[id], ahead = facing > 0 ? IN.RIGHT : IN.LEFT, back = facing > 0 ? IN.LEFT : IN.RIGHT, keys = { walkF: ahead, walkB: back, crouch: IN.DOWN }; next(5); since = 0;
      if (m) Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
      for (let t = 1; t <= (m ? 200 : 40) && (!m || f.moveId === id); t++) { if (!m && !(id in keys) && id !== 'idle') Object.assign(f, { action: id, actionTick: t, stun: 5 }); run(s, 1, keys[id] ?? 0); show(); look(id, `${id}, facing ${facing}, tick ${t}`); }
    }
    // The finishers, as their scenes show the two of them: those he wins, and those he loses.
    const paper = () => new Proxy({}, { get: (_, k) => (...x) => (k === 'measureText' ? { width: 10 * x[0].length } : { addColorStop() {} }), set: () => true }), page = [globalThis.Image, globalThis.document];
    globalThis.Image = class { naturalWidth = 1; }; globalThis.document = { createElement: () => ({ getContext: paper }) };
    for (const { id, performer, victim } of FATALITIES) for (const wins of [true, false]) for (const winner of [0, 1]) {
      const chars = wins ? [performer, victim === '*' ? (who === 'babbo' ? 'bue' : 'babbo') : victim] : [performer, who]; if (chars[wins ? 0 : 1] !== who || findFatality(...chars)?.id !== id) continue;
      const s = place(newFight({ chars: winner ? chars.toReversed() : chars }), 620, 710), l = s.fighters[1 - winner], motion = createMotion(), door = createFinishers(); s.wins[winner] = 1; l.hp = 5; if (l.carisma) l.carisma.used = true; let was = null; a.springs.reset(); door.behind(paper(), { scale: 1, offX: 0, offY: 0 }, s);
      for (let t = 1; t < 1500 && !(s.phase === 'matchEnd' && s.phaseTicks >= 30); t++) {
        const key = s.phase === 'fight' || (s.phase === 'finish' && s.phaseTicks === RULES.FINISH_BEATS[s.finish.beat] - 1) ? IN.HEAVY : 0; tap(s, winner ? 0 : key, winner ? key : 0); for (const e of s.events) door.note(e, s, { bleed() {} }); if (!s.finish) continue;
        const f = door.cast(s, s.fighters)[wins ? winner : 1 - winner], pose = motion.pose(s, f, c), what = f.moveId ?? f.action; if (what !== was) since = 0; was = what;
        root.position.set(f.x / M, 0, 0); a.puppet.pose(bonesOf(c, pose, 1, 0), pose, pose.flip ? -f.facing : f.facing, { cut: !FREE.has(f.action), held: guardOf(f.action), nailed: nailsOf(f.action) }); a.springs.tick();
        if (!f.hidden) look(what, `${id}, ${wins ? 'won' : 'lost'} on side ${winner}, ${s.phase} ${s.phaseTicks}, ${what}`);
      }
      assert.equal(s.phase, 'matchEnd'); assert.equal(s.finish.fatality, id);
    }
    [globalThis.Image, globalThis.document] = page;
    assert.deepEqual(wrong, []);
  });

  test(`${file}: the boots stand on the floor, not in it, and a tail lies on it`, async () => {
    const a = await actor(file), pts = followers(a.puppet.root), U = M / size, feet = ['F', 'B'].filter((x) => a.puppet.bones[`foot${x}`]), tail = look.tail && tailOf(a, look, U);
    // with weights on the toes the whole boot; without, it is stiff, and only its ball can be right
    const low = (s) => (pts[`toe${s}`] ? [`foot${s}`, `toe${s}`] : []).flatMap((id) => pts[id].filter(([, w]) => w > 0.5).map(([p]) => p.clone().applyMatrix4(a.puppet.bones[id].matrixWorld).y)).concat(a.at(`toe${s}`).y).reduce((x, y) => Math.min(x, y)) * U;
    for (const what of ['idle', 'walk', 'crouch', ...Object.keys(c.moves)]) {
      const { s, f, show } = scene(a), m = c.moves[what];
      for (let i = 0; i < 60; i++) {
        if (m && i === 15) Object.assign(f, { action: 'attack', moveId: what, actionTick: 0, y: m.air ? 90 : 0 });
        run(s, 1, what === 'crouch' ? IN.DOWN : what === 'walk' ? IN.RIGHT : 0); show();
        for (const x of feet) assert.ok(low(x) > (pts[`toe${x}`] ? -2 : -1), `${what}, tick ${i}: boot ${x} at ${low(x).toFixed(1)}`);
        if (!tail) continue;
        const at = tail.low(); assert.ok(at > -1, `${what}, tick ${i}: the tail is at ${at.toFixed(1)}`);
        if (!m && what !== 'crouch') assert.ok(at < 1, `${what}, tick ${i}: the tail is ${at.toFixed(1)} over the floor`); // going down and coming up it may lift (serpent.js)
      }
    }
  });

  test(`${file}: a forearm folds to the front of the arm and a shin to the back of the thigh, however bent they are`, async () => {
    const a = await actor(file), { bones } = a.puppet, turn = (id) => bones[id].getWorldQuaternion(new Quaternion()), LIMBS = ['F', 'B'].flatMap((s) => [[`arm${s}_u`, `arm${s}_l`, `hand${s}`, 1], [`leg${s}_u`, `leg${s}_l`, `foot${s}`, -1]]).filter(([u]) => bones[u]);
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
    s.fighters[1].x = 100; const seen = [], tail = look.tail && tailOf(a, look, M / size), half = look.tail?.[look.tail.length >> 1], round = [];
    for (let i = 0; i < 12; i++) {
      next(); seen.push(chest()); if (!tail) continue;
      round.push(a.at(half).sub(a.at('hips'))); assert.ok(tail.low() > -1, `tick ${i}: the tail is at ${tail.low().toFixed(1)}`); assert.ok(round.at(-1).z < 0, `tick ${i}: the middle of the tail is before her`);
    }
    if (tail) assert.ok(round.some((v) => Math.abs(v.x) < 0.5 * Math.abs(round[0].x)) && Math.sign(round.at(-1).x) === -Math.sign(round[0].x), 'the tail comes round her by degrees, on the far side');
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
  if (skirt && file.startsWith('assets/models/')) test(`${file}: no flap of the skirt hangs from inside a raised thigh`, async () => {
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
  if (skirt) test(`${file}: a flap that falls into a raised thigh is held where the stop of that thigh says`, async () => {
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

  // A flap that swings goes with its end; it does not turn about its own length on the way. Asked in the belt, from one tick to the next: how much farther its bone turns than its end does.
  if (look.chains.hem && file.startsWith('assets/')) test(`${file}: no flap of the skirt turns about its own length in one tick`, async () => {
    const a = await actor(file), hem = a.springs.rods.filter((r) => /^hemL?_/.test(r.id)), hips = a.puppet.bones.hips, stood = hips.getWorldQuaternion(new Quaternion()).invert(), wrong = [];
    for (const facing of [1, -1]) for (const id of [...Object.keys(c.moves), 'down', 'crouch', 'walk']) {
      const { s, f, show } = scene(a, facing), m = c.moves[id], bits = id === 'crouch' ? IN.DOWN : id === 'walk' ? IN.RIGHT : 0; for (let i = 0; i < 5; i++) { run(s, 1); show(); }
      if (m) Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 }); else if (id === 'down') Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
      let was = null;
      for (let i = 1; i <= 60; i++) {
        run(s, 1, i < 25 ? bits : 0); const away = m?.gone && f.actionTick <= m.gone[1]; if (away) a.springs.reset(); show(); // out of sight the page lets nothing swing
        const belt = hips.getWorldQuaternion(new Quaternion()).multiply(stood).invert(), now = hem.map((r) => belt.clone().multiply(r.b.getWorldQuaternion(new Quaternion())));
        if (was && !away) hem.forEach((r, k) => { const more = ((now[k].angleTo(was[k]) - r.axis.clone().applyQuaternion(now[k]).angleTo(r.axis.clone().applyQuaternion(was[k]))) * 180) / Math.PI; if (!(more < 60)) wrong.push(`${id} at ${i}, facing ${facing}: ${r.id} ${more.toFixed(0)} degrees`); });
        was = now;
      }
    }
    assert.deepEqual(wrong, []);
  });

  // How deep the cloth of the skirt is under his skin, more than at rest: the mean of all its points, over a move that lifts a thigh for long, or when he is thrown down.
  if (SINKS[who]) test(`${file}: the skirt lies on him, not in him, when he is thrown down and in the moves that bend him most`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, body = fleshOf(root, /^(hips|torso|belly|leg|foot|toe)/), points = followers(root), wrong = [];
    const cloth = a.springs.rods.filter((r) => /^hemL?_/.test(r.id)).flatMap((r) => points[r.id].filter(([, w]) => w > 0.5).map(([p]) => [bones[r.id], p])).filter((_, i) => i % 4 === 0);
    const inHim = () => { body.bend(); return cloth.map(([b, p]) => Math.max(0, (body.depth(b.localToWorld(p.clone())) / root.scale.x) * M)); }, rest = inHim();
    for (const [id, [from, to, most]] of Object.entries(SINKS[who])) {
      let all = 0, looks = 0;
      for (const facing of [1, -1]) {
        const { f, next } = scene(a, facing); next(5); Object.assign(f, c.moves[id] ? { action: 'attack', moveId: id, actionTick: 0 } : { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
        for (let i = 1; i <= to; i++) { next(); if (i < from || (i - from) % 5) continue; looks++; all += inHim().reduce((sum, d, k) => sum + Math.max(0, d - rest[k]), 0) / cloth.length; }
      }
      if (!(all / looks < most)) wrong.push(`${id}: ${(all / looks).toFixed(2)} cm`);
    }
    assert.deepEqual(wrong, []);
  });

  // Who has a pose of his own on the floor has it for this.
  if (c.lies) test(`${file}: when he lies, his elbows and his fists are over the floor`, async () => {
    const a = await actor(file);
    for (const facing of [1, -1]) { const { f, next } = scene(a, facing); next(5); Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 }); next(40); for (const id of ['armF_l', 'armB_l', 'handF', 'handB']) assert.ok(a.at(id).y * M > 5, `${id}, facing ${facing}: ${a.at(id).y * M}`); }
  });

  // The flaps that hang before him, up to 60 degrees to each side: how far their cloth is from his skin when he lies on his back. It comes down on his legs, it does not stand over them as it hung.
  if (LIES[who]) test(`${file}: when he lies, the front of the skirt lies on his thighs, not over them`, async () => {
    const a = await actor(file), { root, bones } = a.puppet, body = fleshOf(root, /^(hips|torso|belly|leg|foot|toe)/), points = followers(root), at = (id) => new Vector3().setFromMatrixPosition(bones[id].matrixWorld);
    const hem = a.springs.rods.map((r) => r.id).filter((id) => /^hemL?_/.test(id)), belt = hem.filter((id) => /^hem_/.test(id)), middle = belt.reduce((sum, id) => sum.add(at(id)), new Vector3()).divideScalar(belt.length);
    const front = hem.filter((id) => { const p = at(id).sub(middle).setY(0); return p.z > p.length() / 2; }), cloth = front.flatMap((id) => points[id].filter(([, w]) => w > 0.5).map(([p]) => [bones[id], p])).filter((_, i) => i % 4 === 0); let all = 0, looks = 0;
    for (const facing of [1, -1]) {
      const { f, next } = scene(a, facing); next(5); Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
      for (let i = 1; i <= 44; i++) { next(); if (i < 36 || i % 4) continue; body.bend(); looks++; all += cloth.reduce((sum, [b, p]) => sum + Math.max(0, (-body.depth(b.localToWorld(p.clone())) / root.scale.x) * M), 0) / cloth.length; }
    }
    assert.ok(all / looks < LIES[who], `${front}: ${(all / looks).toFixed(1)} cm`);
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

  if (skirt) test(`${file}: when the hips turn fast the skirt goes round with the belt`, async () => {
    const a = await actor(file), { root } = a.puppet, { next } = scene(a); next(30);
    const hem = a.springs.rods.filter((r) => r.id.startsWith('hem')), was = hem.map((r) => r.b.quaternion.clone());
    for (let i = 0; i < 3; i++) { root.rotation.y += (26 * Math.PI) / 180; root.updateMatrixWorld(true); a.springs.tick(); } // as in K2
    hem.forEach((r, i) => { const by = (r.b.quaternion.angleTo(was[i]) * 180) / Math.PI; assert.ok(by < 20, `${r.id} is left behind: ${by.toFixed(0)} degrees`); });
  });

  // Weight takes him and his clothes alike, the floor stops only him. He stands in one pose, falls twice as fast as at the end of a jump, and is stopped: seen from him nothing of the skirt stirs, nor what hangs over it, and
  // then it goes down. So too on a phone that shows him once in two ticks, or in three, and when it is his pose that takes him down, as from flat in the air to flat on the floor.
  if (skirt) for (const [ticks, how] of [[1, 'as the game moves him'], [2, 'two ticks at once'], [3, 'three at once'], [1, 'by his pose']]) test(`${file}: a fall by itself moves no cloth of the skirt, nor what hangs over it, and its end throws it down, ${how}`, async () => {
    const a = await actor(file), { root } = a.puppet, { s, f, next } = scene(a), { jumpVy, gravity } = c.stats, wrong = []; next(5); a.springs.reset();
    const cloth = a.measured.chains.filter((x) => x.skirt || x.drape).flatMap((x) => x.rods.map((r) => r.id)), rods = a.springs.rods.filter((r) => cloth.includes(r.id)), hips = new Vector3(), seen = () => { hips.setFromMatrixPosition(a.puppet.bones.hips.matrixWorld); return rods.map((r) => r.at.clone().sub(hips).multiplyScalar(M)); };
    const pose = createMotion().pose(s, f, c), stands = bonesOf(c, pose, 1, 0), fly = (y) => { const his = how === 'by his pose'; root.position.y = his ? 0 : y / M; a.puppet.pose(his ? stands.map((b) => ({ ...b, y1: b.y1 + y / size, y2: b.y2 + y / size })) : stands, pose, 1, { held: guardOf('idle'), ticks }); for (let n = 0; n < ticks; n++) a.springs.tick(); };
    let y = 2000; for (let i = 0; i < 300; i++) fly(y); const still = seen(); assert.ok(rods.length > 7);
    for (let vy = 0; vy >= -2 * jumpVy;) { for (let n = 0; n < ticks; n++) y += (vy -= gravity); fly(y); seen().forEach((p, i) => { const off = p.distanceTo(still[i]); if (!(off < 0.01)) wrong.push(`${rods[i].id}, ${vy} up a tick: ${off.toFixed(1)} units`); }); }
    assert.deepEqual(wrong, []);
    fly(y); const by = Math.min(...seen().map((p, i) => p.y - still[i].y)); assert.ok(by < -0.1, `the end of the fall takes them ${by.toFixed(2)} up`); // a short coat that hangs straight has less than a unit to go
  });
  // The long ones, that bend under the knee.
  if (Object.values(look.chains).some((x) => x.ring && look.chains[x.from])) test(`${file}: in a jump, up, forward and back, the hem hangs down: no piece of it goes up from the knee`, async () => {
    const a = await actor(file), wrong = [];
    for (const facing of [1, -1]) for (const way of [0, IN.LEFT, IN.RIGHT]) {
      const { s, f, show, next } = scene(a, facing); next(30); run(s, 1, IN.UP | way); show();
      for (let i = 0; i < 70; i++) { next(); for (const r of a.springs.rods) if (/^hemL_/.test(r.id)) { const p = a.at(r.id); if (r.at.y > p.y) wrong.push(`${r.id}, facing ${facing}, way ${way}, ${f.action} at ${f.actionTick}: ${(((r.at.y - p.y) / r.at.distanceTo(p))).toFixed(2)}`); } }
      assert.equal(f.y, 0);
    }
    assert.deepEqual(wrong, []);
  });

  // by 10 degrees more than the back turns on the hips at most (`waist`, models/): that much the feet may ask of them
  test(`${file}: whatever hangs keeps some of its speed from one tick to the next, or it would turn round at every one`, async () => {
    for (const { rods } of (await actor(file)).measured.chains) for (const { id, damping, period } of rods) { const keeps = 1 - (4 * Math.PI * damping) / period; assert.ok(keeps > 0, `${id} keeps ${keeps}`); } // 1 - 2 damping w, as springs.js takes it away
  });
  test(`${file}: the back is not wrung: the hips follow the shoulders in the widest blows`, async () => {
    const a = await actor(file), { bones } = a.puppet; a.puppet.root.updateMatrixWorld(true);
    const front = Object.fromEntries(['hips', 'torso'].map((id) => [id, new Vector3(0, 0, 1).applyQuaternion(bones[id].getWorldQuaternion(new Quaternion()).invert())]));
    for (const facing of [1, -1]) for (const [move, tick] of [['L3', 9], ['H', 11]].filter(([id]) => c.moves[id])) {
      const { f, next } = scene(a, facing); next(20); Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null }); next(tick);
      const [h, t] = ['hips', 'torso'].map((id) => { const v = front[id].clone().applyQuaternion(bones[id].getWorldQuaternion(new Quaternion())); return Math.atan2(v.x, v.z); });
      const by = (Math.abs(Math.atan2(Math.sin(h - t), Math.cos(h - t))) * 180) / Math.PI; assert.ok(by < look.waist + 10, `${move}, facing ${facing}: ${by.toFixed(0)} degrees`);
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

  test(`${file}: on his knees on something that is over the floor, what hangs from him lies as it would on the floor`, async () => {
    const lies = async (on) => { const a = await actor(file), { s, f, show } = scene(a); Object.assign(f, { y: on, on }); for (let i = 0; i < 60; i++) { s.tick += 1; f.action = 'getup'; f.actionTick = Math.ceil(0.6 * RULES.GETUP_TICKS); show(); } return a.springs.rods.map((r) => [r.id, r.at.y * M - on]); }, [low, high] = [await lies(0), await lies(40)];
    assert.deepEqual(high.filter(([, y], i) => Math.abs(y - low[i][1]) > 0.01).map(([id, y], i) => `${id}: ${y.toFixed(2)}, not ${low[i][1].toFixed(2)}`), []);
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


test('no arm of Gesù is the jib of a crane: when he stands, walks, ducks, blocks, jumps or kicks, his elbows are under his shoulders and his hands ahead of his elbows, both ways', async () => {
  const { c, actor, scene } = stageOf('gesu', MODELS.gesu), a = await actor('assets/models/gesu.glb'), kicks = ['K1', 'K2', 'cK', 'cH', 'jL', 'jH', 'acque'], does = { idle: 0, walkF: IN.RIGHT, walkB: IN.LEFT, crouch: IN.DOWN, jump: IN.UP, blockstun: 0, crouchBlock: IN.DOWN };
  for (const facing of [1, -1]) for (const what of [...Object.keys(does), ...kicks]) {
    const { s, f, show, next } = scene(a, facing), key = facing < 0 ? { [IN.RIGHT]: IN.LEFT, [IN.LEFT]: IN.RIGHT }[does[what]] ?? does[what] : does[what]; next(20);
    if (what === 'crouchBlock') for (let i = 0; i < 10; i++) { run(s, 1, IN.DOWN); show(); }
    if (kicks.includes(what)) Object.assign(f, { action: 'attack', moveId: what, actionTick: 0, y: c.moves[what].air ? 90 : 0 });
    for (let i = 0; i < 50; i++) {
      if (/block/i.test(what)) Object.assign(f, { action: 'blockstun', stun: 60 }); run(s, 1, key ?? 0); show(); if (kicks.includes(what) && f.action !== 'attack') break;
      for (const arm of ['F', 'B']) {
        const [shoulder, elbow, hand] = [`arm${arm}_u`, `arm${arm}_l`, `hand${arm}`].map((id) => a.at(id).multiplyScalar(M)), why = `${what}, facing ${facing}, tick ${i}, arm${arm}`;
        assert.ok(elbow.y < shoulder.y, `${why}: the elbow is ${(elbow.y - shoulder.y).toFixed(1)} over the shoulder`); assert.ok((hand.x - elbow.x) * facing > 0, `${why}: the hand is ${((elbow.x - hand.x) * facing).toFixed(1)} behind the elbow`);
      }
    }
  }
});
test('the check says which joint is outside of the limb that folds round it', () => {
  const file = fs.readFileSync('assets/models/gesu.glb'), { json } = readGlb(file), { joints, inverseBindMatrices } = json.skins[0], { bufferView, byteOffset = 0 } = json.accessors[inverseBindMatrices];
  const at = 28 + file.readUInt32LE(12) + (json.bufferViews[bufferView].byteOffset ?? 0) + byteOffset + 64 * joints.findIndex((i) => json.nodes[i].name === 'armF_l') + 56;
  assert.deepEqual(checkGlb(file, MODELS.gesu).wrong, []); file.writeFloatLE(file.readFloatLE(at) - 0.13, at); // 13 units nearer to who looks at him: before the crook of his elbow
  assert.deepEqual(checkGlb(file, MODELS.gesu).wrong, ['armF_l is not in the body: what follows it would swing round a point outside']);
});
test('what the lanterns ask of the skin is read when the model comes, with what the springs read: the first lantern that looks at him reads no point of it', async () => {
  const model = await loadBare('assets/models/babbo.glb'), look = MODELS.babbo; readModel(model, look);
  const body = createPuppet(cloneSkinned(model), look).root, count = reads(body);
  body.updateMatrixWorld(true); const open = coneOf(new Vector3(0, 2.44, 1.1), [body], new Vector3());
  assert.ok(open > 0, `the cone opens by ${open}`); assert.equal(count(), 0);
});

test('what he may have in a match is made when he comes on the stage: all that the cast can ask of him in any move, and none of it at the blow', async () => {
  const puppet = createPuppet(await loadBare('assets/models/babbo.glb'), MODELS.babbo);
  for (const c of Object.values(ROSTER)) {
    const may = thingsOf(c), stage = new Scene(), things = createThings(stage, puppet); things.make(may); const made = [...stage.children];
    assert.deepEqual(Object.keys(things.made).sort(), [...may.tools, ...(may.halo ? ['halo'] : [])].sort(), c.id); assert.ok(made.every((t) => !t.visible), `${c.id}: none is seen yet`);
    const s = newFight({ chars: [c.id, 'babbo'] }), [f] = s.fighters, pose = createMotion().pose(s, f, c), segs = bonesOf(c, pose, 1, 0);
    for (const id of [null, ...Object.keys(c.moves)]) {
      Object.assign(f, id ? { action: 'attack', moveId: id, actionTick: 1 } : { action: 'idle', moveId: null }); const [one] = castOf(s, [f], [pose]);
      assert.ok(!one.tool || may.tools.includes(one.tool.prop), `${c.id} ${id}: ${one.tool?.prop}`); assert.ok(!one.halo || may.halo, `${c.id} ${id}: a halo`);
      things.put(one, segs, 1, 1 / M); assert.deepEqual(stage.children, made, `${c.id} ${id}: made at the blow`);
    }
    things.leave(); assert.deepEqual(stage.children, []);
  }
  assert.deepEqual([...new Set(Object.values(ROSTER).flatMap((c) => thingsOf(c).tools))].sort(), [...HELD].sort()); assert.deepEqual(Object.values(ROSTER).filter((c) => thingsOf(c).halo).map((c) => c.id).sort(), ['gesu', 'madonna']);
});
for (const c of Object.values(ROSTER).filter((x) => READY.includes(x.id) && thingsOf(x).tools.length)) test(`a tool is in the fist of ${c.id}, it goes as far from the hand as the drawn one, and it is in the cone of a lantern, both ways`, async () => {
  const size = c.stats.h / 200, puppet = createPuppet(await loadBare(`assets/models/${c.id}.glb`), MODELS[c.id], rigOf(c).poses.idle.turn.arms), stage = new Scene(), things = createThings(stage, puppet), used = new Set();
  puppet.root.scale.setScalar(size / M / puppet.size); stage.add(puppet.root);
  for (const facing of [1, -1]) for (const [id, m] of Object.entries(c.moves).filter(([, x]) => x.prop)) {
    const s = place(newFight({ chars: [c.id, 'babbo'] }), facing > 0 ? 300 : 800, facing > 0 ? 800 : 300), [f] = s.fighters, motion = createMotion(); run(s, 1);
    Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, y: m.air ? 90 : 0 });
    for (let i = 0; i < m.startup + 1; i++) {
      run(s, 1); const [one] = castOf(s, [f], [motion.pose(s, f, c)]), segs = bonesOf(c, one.pose, 1, f.y / size), way = one.body.facing;
      puppet.root.position.set(f.x / M, f.y / M, 0); puppet.pose(segs, one.pose, way, { cut: true }); things.put(one, segs, way, size / M); if (i < 3) continue;
      if (m.takes && !one.tool) { assert.ok(!things.made[m.prop]?.visible, `${id}: it is on his foot, or it flies`); continue; }
      const tool = things.made[m.prop]; assert.ok(tool.visible); used.add(m.prop); assert.ok(Object.entries(things.made).every(([k, t]) => k === 'halo' || t.visible === (k === m.prop)), `${id}: one tool at a time`);
      const its = []; tool.updateMatrixWorld(true); tool.traverse((o) => { const p = o.geometry?.attributes.position; for (let k = 0; k < (p?.count ?? 0); k++) its.push(o.getVertexPosition(k, new Vector3()).applyMatrix4(o.matrixWorld)); });
      const flat = its.map((p) => tool.worldToLocal(p.clone())), ends = (k) => [Math.min(...flat.map((p) => p[k])), Math.max(...flat.map((p) => p[k]))], front = Math.max(...ends('x').flatMap((x) => ends('y').map((y) => way * tool.localToWorld(new Vector3(x, y, 0)).x))); // of its box, as `tipOfTool`: a fish has nothing in the corners
      for (const x of [0, 2, 9]) {
        const lamp = new Vector3(f.x / M + x, 2.44, 1.1), axis = new Vector3(), open = coneOf(lamp, [puppet.root, tool], axis), out = Math.max(...its.map((p) => p.clone().sub(lamp).angleTo(axis))) - open;
        assert.ok(out < 1e-3, `${id}, facing ${facing}, tick ${f.actionTick}, lantern at ${x}: the ${m.prop} is ${(out * 180 / Math.PI).toFixed(1)} degrees out of the cone`);
      }
      const wrist = new Vector3().setFromMatrixPosition(puppet.bones[way > 0 ? 'handF' : 'handB'].matrixWorld), drawn = tipOfTool(one.bones, one.tool, size).x - one.bones.find((b) => b.id === 'armF_l').x2, off = (front - way * wrist.x) * M - drawn;
      assert.ok(Math.abs(off) < 10, `${id}, facing ${facing}, tick ${f.actionTick}: the front of the ${m.prop} is ${off.toFixed(1)} off`); // the drawn one is held at the wrist, this one in the fist
    }
  }
  assert.deepEqual([...used, ...Object.values(c.moves).flatMap((m) => m.snaps ?? [])].sort(), thingsOf(c).tools.sort(), 'and what is left of one that broke'); things.put({ halo: false, tool: null }); assert.ok(Object.values(things.made).every((t) => !t.visible));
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
