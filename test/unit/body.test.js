import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS } from '../../src/data/atlas/index.js';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { solve } from '../../src/render/rig.js';
import { lay } from '../../src/render/rigs.js';
import { turnedWidth } from '../../src/render/skin-cutout.js';

const near = (a, b, why, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${why}: ${a} vs ${b}`);
const by = (segs) => Object.fromEntries(segs.map((s) => [s.id, s]));
const len = (s) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
const uses = (c, pose) => Object.values(c.moves).some((m) => m.pose === pose);
// the poses a fighter gets into: those of his moves, and those that are of no move
const posesOf = (c) => Object.keys(rigOf(c).poses).filter((n) => uses(c, n) || !Object.values(ROSTER).some((o) => uses(o, n)));
const each = (check) => {
  for (const c of ROSTER_ORDER.map(getChar)) {
    const k = c.stats.h / 200, rig = rigOf(c);
    for (const n of posesOf(c)) check(c, lay(rig, rig.poses[n], { floor: 0 }), k, `${c.id} ${n}`);
  }
};

test('hands and feet stay where the pose puts them: the hitboxes are there', () => each((c, pose, k, why) => {
  const was = by(solve(rigOf(c), pose, k)), is = by(bonesOf(c, pose, k));
  for (const id of ['armF_l', 'armB_l', 'legF_l', 'legB_l', 'footF', 'footB', 'tail8'].filter((id) => is[id])) {
    near(is[id].x2, was[id].x2, `${why} ${id}`); near(is[id].y2, was[id].y2, `${why} ${id}`);
  }
}));
test('limbs hold together and keep their length', () => each((c, pose, k, why) => {
  const is = by(bonesOf(c, pose, k));
  for (const l of ['armF', 'armB', 'legF', 'legB'].filter((l) => is[`${l}_u`])) {
    const u = is[`${l}_u`], d = is[`${l}_l`];
    near(u.x2, d.x1, `${why} ${l}`); near(u.y2, d.y1, `${why} ${l}`);
    for (const s of [u, d]) near(len(s), rigOf(c).bones.find((b) => b.id === s.id).len * k, `${why} ${s.id}`, 0.6);
  }
}));
test('the tail begins where the body ends', () => each((c, pose, k, why) => {
  const { torso, tail1 } = by(bonesOf(c, pose, k));
  if (tail1) { near(tail1.x1, torso.x1, why); near(tail1.y1, torso.y1, why); }
}));
test('nobody lies in the floor', () => each((c, pose, k, why) => {
  const { body, depth } = ATLAS[c.id], t = by(bonesOf(c, pose, k)).torso, lie = Math.abs(t.x2 - t.x1) / len(t);
  const side = (t.x2 > t.x1 ? body.front : body.back) * turnedWidth(pose.turn.arms, depth) * k;
  assert.ok(Math.min(t.y1, t.y2) - side * lie > -1e-6, why);
}));
test('a wider body has wider shoulders in guard', () => {
  const { babbo, gesu } = ROSTER, wide = (c) => { const b = by(bonesOf(c, HUMANOID.poses.idle, 1)); return b.armB_u.x1 - b.armF_u.x1; };
  assert.ok(ATLAS.babbo.body.shoulder > ATLAS.gesu.body.shoulder);
  assert.ok(wide(babbo) > wide(gesu) + 5, `${wide(babbo)} ${wide(gesu)}`);
});
