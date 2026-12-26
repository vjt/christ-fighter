import { followers, mean, named, placeOf, surfaceOf, thickness } from './mesh.js';
import { createDrape, measureDrape } from './drape.js';
import { createSkirt, measureSkirt } from './skirt.js';
import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.js';

// What hangs from the 3D model and is not in the poses: beard, hair, tail of the hat, hem of the coat, belly. What there is, and how it swings, says the file
// of the character (models/, `chains`). Each bone is a rod with a weight at its end, on a spring that brings it back to where it rests. It runs once a
// tick, like the simulation, so it is the same at any frame rate. How long and how thick everything is comes from the mesh.
// `period`: ticks of a swing if the rod were a metre long: a short one goes faster, by the root of its length, as a pendulum does. One that
// hangs free takes 120: less is stiffer. `damping`: 1 does not swing back, `follow`: 1 it rests where the body it hangs from takes it, 0 where it would
// be if that body were upright, `limit`: degrees from the rest.
const WEIGHT = 2 / 3; // a bar that hangs from one end swings as if all of it were there
const LIFTS = 8; // steps to find how high the end of a rod goes on the floor: with 4 up to 2 units were still in it, with 8 none
const Y = new Vector3(0, 1, 0), RAD = Math.PI / 180;

// What a rod cannot go through, on the stage. `place`: where it is now, once a tick and not for each point that is tried. `awayFrom`: from its nearest point to `p`, into `out`.
const onStage = (bar) => ({ ...bar, start: new Vector3(), long: new Vector3(), back: new Matrix4() });
function place({ a, b, start, long, back }, bones) {
  start.setFromMatrixPosition(bones[a].matrixWorld); back.copy(bones[a].matrixWorld).invert();
  if (b) long.setFromMatrixPosition(bones[b].matrixWorld).sub(start);
}
function awayFrom({ b, start, long }, p, out) {
  out.subVectors(p, start);
  return b ? out.addScaledVector(long, -Math.max(0, Math.min(1, out.dot(long) / long.lengthSq()))) : out;
}

// What the springs read from the mesh. It belongs to the model: once for each file, however many fight with it. `model`: in its rest pose, `look`: what is his own (models/).
export function measureSprings(model, look) {
  model.updateMatrixWorld(true);
  const bones = named(model), points = followers(model), chains = Object.values(look.chains), metre = placeOf(bones.hips).y, bars = {}; // his hips are at one metre
  for (const [a, b] of chains.flatMap((chain) => (chain.ring ? [] : chain.clear))) {
    if (a in bars) continue;
    bars[a] = onStage({ a, b, r: thickness(points[a], b && bones[b].position), skin: b && surfaceOf(points[a], bones[b].position) }); place(bars[a], bones);
  }
  // The end of a rod is the next joint. The last of a chain goes as far as what it carries, the ball of the hat too: `long` is where its weight is, `reach`
  // how far it goes, in lengths of `long`. `below`: the ring that hangs from a ring, if there is one, `after`: the rod that hangs from this one.
  const below = (chain) => chain.ring && chains.find((c) => c.ring && look.chains[c.from] === chain);
  const clothOf = ([chain, i]) => {
    const id = chain.bones[i], b = bones[id], after = chain.ring ? below(chain) && [below(chain), i] : chain.bones[i + 1] && [chain, i + 1], next = after && bones[after[0].bones[after[1]]];
    const under = b.children.filter((c) => c !== next && points[c.name]);
    const mine = [...points[id], ...under.flatMap((c) => points[c.name].map(([p, w]) => [p.clone().applyMatrix4(c.matrix), w]))];
    return { id, b, after, next, mine, axis: (next ? next.position.clone() : new Vector3(mean(mine, (p) => p.x), mean(mine, (p) => p.y), mean(mine, (p) => p.z))).normalize() };
  };
  // The cloth beside the first half of a rod, seen along it: how far it goes from the rod, on every side.
  const round = ({ mine, axis }) => { const half = mine.reduce((m, [p]) => Math.max(m, p.dot(axis)), 0) / 2; return mine.filter(([p, w]) => w > 0.5 && p.dot(axis) < half).map(([p]) => p.clone().addScaledVector(axis, -p.dot(axis))); };
  const rodOf = (chain, i) => {
    const { id, b, after, next, mine, axis } = clothOf([chain, i]);
    const all = next ? next.position.length() : mine.reduce((m, [p]) => Math.max(m, p.dot(axis)), 0), long = next ? all : WEIGHT * all, reach = all / long;
    const how = chain.rods[Math.min(i, chain.rods.length - 1)];
    // `skin`: what lies on the floor when he does: the cloth and the fur round the rod, not the rod; `far`: the farthest of it from the joint.
    // Near its joint it is where the rod before, or the body, has left it, so each one keeps the next joint out too, and what the next one carries round that joint: `collar`, in the way this rod goes.
    const collar = after ? round(clothOf(after)).map((p) => p.applyMatrix4(next.matrix)) : [];
    const skin = [...mine.filter(([p, w]) => w > 0.5 && p.dot(axis) > all / 2).map(([p]) => p), ...(next ? [next.position.clone()] : []), ...collar], far = skin.reduce((m, p) => Math.max(m, p.length()), 0);
    // Where it is tried, `at` in its own place. A bar never pushes what lies in it, or on it, when nothing moves. A skirt is not tried: its thighs tell it (skirt.js).
    const tries = (chain.ring ? [] : chain.clear).flatMap(([a]) => [0.5, 1, reach].map((u) => {
      const at = axis.clone().multiplyScalar(u * long); return { a, at, most: 0.98 * awayFrom(bars[a], b.localToWorld(at.clone()), new Vector3()).length() };
    }));
    return { id, chain, axis, long, reach, skin, far, tries, rest: b.quaternion.clone(), ...how, period: how.period * Math.sqrt(long / metre) };
  };
  const body = ['torso', 'hips', ...chains.filter((c) => c.body).flatMap((c) => c.bones)].filter((id) => points[id]);
  const read = new Map(); // the rods of each chain: what hangs `over` a skirt is after it in his file, as a ring is after the one it hangs from
  const rings = new Map(); // a ring can hang from another one, flap from flap: `from` is then the name of that one, which is before it in his file
  return { bars, chains: chains.map((chain) => {
    const above = rings.get(look.chains[chain.from]) || null, rods = chain.bones.map((_, i) => rodOf(chain, i)), under = look.chains[chain.over]; read.set(chain, rods);
    if (chain.ring) rings.set(chain, measureSkirt({ model, bones, points, chain, rods, body, above, below: below(chain), ids: [...chain.bones, ...(below(chain) || look.chains[chain.from] || chain).bones] }));
    const drape = under && measureDrape({ bones, points, rings: [under, below(under)].filter(Boolean).map((c) => read.get(c)), rods, middle: rings.get(under).origin });
    return { rods, skirt: rings.get(chain) || null, above, under: rings.get(under), drape };
  }) };
}

// `puppet`: from createPuppet, `measured`: from measureSprings; without it the puppet has to be in its rest pose. A tick makes nothing new: what it needs is made here. (Math.hypot does,
// a list of what it is given at each call: of the files of the cloth, none has it where a tick goes through it many times.)
export function createSprings({ root, bones, look, size, time }, measured = measureSprings(root, look)) {
  const bars = Object.fromEntries(Object.entries(measured.bars).map(([a, bar]) => [a, onStage(bar)])), solid = Object.values(bars);
  const made = new Map(), hang = (skirt, above) => { made.set(skirt, createSkirt(skirt, bones, made.get(above))); return made.get(skirt); };
  const chains = measured.chains.map(({ rods, skirt, above, under, drape }) => ({
    skirt: skirt && hang(skirt, above), drape: drape && createDrape(drape, bones, made.get(under).belt),
    rods: rods.map((r) => ({ ...r, b: bones[r.id], tries: r.tries.map((t) => ({ ...t, bar: bars[t.a] })), at: new Vector3(), v: new Vector3(), stood: new Quaternion() })),
  }));

  // How thick a bar is toward `p`, a thigh is not round; 0 for a point that is not in it. `out`: from its nearest point to `p`.
  const local = new Vector3();
  function inside({ bar, most }, p, k, out) {
    const n = awayFrom(bar, p, out).length(); if (n >= Math.min(most, bar.skin ? bar.skin.most : bar.r) * k || n < 1e-6) return 0;
    const thick = Math.min(most, bar.skin ? bar.skin(local.copy(p).applyMatrix4(bar.back)) : bar.r) * k; return n < thick ? thick : 0;
  }

  // His flight, `flown`: how far up he went since the last tick. As the game moves him, by the middle of his height, for he is turned over about that one and does not rise for it; and as far as his pose takes all of him, his
  // hips and the lowest of him, the same way: thrown down he is flat and a metre up when the game has him on the floor, and falls on. Who crouches or walks has a foot on the floor, and flies not at all.
  // `speed`: how fast he goes up, a tick, `pushed`: how much faster than before. A slow phone poses him once for `time.ticks` ticks: he goes all of the way in the first one, `left` are those to come, and his speed is the
  // same in all of them. After a reset nobody knows how fast he came.
  const middle = new Vector3(), hung = new Set(measured.chains.flatMap(({ rods }) => rods.map(({ id }) => id))), flesh = Object.entries(bones).filter(([id, b]) => b.isBone && !hung.has(id)).map(([, b]) => b.matrixWorld.elements);
  let fresh = true, height = 0, hips = 0, lowest = 0, flown = 0, speed = 0, pushed = 0, left = 0;
  function fly() {
    const was = height, hip = hips, low = lowest; height = middle.set(0, 100 * size, 0).applyMatrix4(root.matrixWorld).y; hips = bones.hips.matrixWorld.elements[13] - height;
    lowest = Infinity; for (const m of flesh) lowest = Math.min(lowest, m[13] - height);
    const a = hips - hip, b = lowest - low; flown = height - was + (a > 0 ? Math.max(0, Math.min(a, b)) : Math.min(0, Math.max(a, b))); pushed = 0;
    if (fresh) { flown = 0; speed = Infinity; left = 0; }
    if (!left) { left = time.ticks; if (!fresh) { pushed = Math.max(0, flown / left - speed); speed = flown / left; } }
    left--;
  }
  const from = new Vector3(), up = new Quaternion(), straight = new Vector3(), lean = new Quaternion(), rest = new Vector3(), goal = new Vector3(), was = new Vector3(), way = new Vector3(), free = new Vector3(), held = new Vector3();
  const world = new Quaternion(), spot = new Vector3(), off = new Vector3(), down = new Vector3(), hinge = new Vector3();
  const last = new Vector3(), roll = new Quaternion(), carried = new Quaternion();
  // How a rod stands that points to `way`: a flap as what lifts it takes it there (skirt.js), any other the shortest way from where the body takes it. A flap does not turn about its own length in one tick:
  // it stands as it stood, taken to `way` with no such turn, and what that is off it loses with its own period, `w`.
  function stand(r, skirt, flap, w) {
    if (flap && skirt.turn) skirt.turn(flap, way, world); else world.setFromUnitVectors(straight, way).multiply(up).multiply(r.rest);
    if (!flap || fresh) return;
    carried.multiplyQuaternions(skirt.belt.spin, r.stood); last.copy(r.axis).applyQuaternion(carried); carried.premultiply(roll.setFromUnitVectors(last, way)).multiply(roll.copy(world).invert());
    const about = carried.x * way.x + carried.y * way.y + carried.z * way.z, off = 2 * Math.atan2(carried.w < 0 ? -about : about, Math.abs(carried.w));
    world.premultiply(roll.setFromAxisAngle(way, off * (1 - w)));
  }
  // What pushes a rod at a place that is `far` along it, `by` so much, turns it the shortest way.
  function push(far, by) { last.copy(way); way.multiplyScalar(far).add(by).normalize(); world.premultiply(roll.setFromUnitVectors(last, way)); }

  // One rod, one tick. `skirt` and `flap`: what tells it where to lie (skirt.js), if it is one of a ring; `drape` and `tries`: what keeps it out of the skirt it hangs over (drape.js).
  function swing(r, skirt, flap, drape, tries, k, floor) {
    const { b, at, v } = r, long = r.long * k;
    b.parent.updateWorldMatrix(false, false); b.parent.getWorldQuaternion(up); from.copy(b.position).applyMatrix4(b.parent.matrixWorld);
    straight.copy(r.axis).applyQuaternion(r.rest).applyQuaternion(up); // where the body takes it
    if (flap) rest.copy(flap.rest);
    else { lean.setFromUnitVectors(down.copy(Y).applyQuaternion(up).normalize(), Y); rest.copy(straight).applyQuaternion(lean).lerp(straight, r.follow).normalize(); }
    goal.copy(from).addScaledVector(rest, long);
    // Weight takes him and what he wears alike, so a flight by itself moves no cloth on him: a skirt, and what hangs over it, go up and down with him, and swing by his pose and by the way he goes. With the flight in
    // its speed what stops a swing would hold a skirt up in a fall, and from 8 units a tick on, half as fast as a jump comes down, more than its weight brings it down: it would turn over, up to its `limit`, and stand there.
    // But his legs push him up and not his clothes, and the floor stops him and not them: what makes him go faster up leaves them the speed they had.
    if (fresh) { at.copy(goal); v.set(0, 0, 0); } else { if (skirt || drape) { at.y += flown; v.y -= pushed; } if (skirt) skirt.carry(at, v); }
    const w = (2 * Math.PI) / r.period; was.copy(at);
    v.addScaledVector(off.subVectors(at, goal), -w * w).multiplyScalar(1 - 2 * r.damping * w);
    way.addVectors(at, v).sub(from).normalize();
    const bent = way.angleTo(rest), limit = r.limit * RAD;
    if (bent > limit) { hinge.crossVectors(rest, way).normalize(); way.copy(rest).applyAxisAngle(hinge, limit); }
    free.copy(way); if (skirt) skirt.hold(flap, way); held.subVectors(way, free).multiplyScalar(long);
    stand(r, skirt, flap, w);
    for (const t of r.tries) {
      const thick = inside(t, spot.copy(t.at).multiplyScalar(k).applyQuaternion(world).add(from), k, off);
      if (thick) push(t.at.dot(r.axis) * k, off.multiplyScalar(thick / off.length() - 1));
    }
    if (drape) {
      free.copy(way);
      for (const { at: place, room } of tries) {
        const short = drape.short(spot.copy(place).multiplyScalar(k).applyQuaternion(world).add(from), room, off);
        if (short) push(place.dot(r.axis) * k, off.multiplyScalar(short * k));
      }
      held.addScaledVector(way, long).addScaledVector(free, -long);
    }
    const ground = Math.min(floor, from.y); let lies = false; // where its joint is on the floor it lies flat
    if (from.y - r.far * k < ground) { // it lies on the floor, not in it: the end goes up until all of it is out. A flap, that keeps how it stands from tick to tick, is lifted where it is lowest: its cloth comes to lie flat
      for (let i = 0; i < LIFTS; i++) {
        down.copy(Y).applyQuaternion(roll.copy(world).invert());
        let low = 0; for (const p of r.skin) { const y = p.dot(down); if (y < low) { low = y; spot.copy(p); } }
        const under = ground - from.y - k * low; if (under <= 0) break; lies = true;
        if (!flap) {
          const y = Math.min(1, way.y + under / (long * r.reach)), s = Math.sqrt(1 - y * y) / (Math.sqrt(way.x * way.x + way.z * way.z) || 1e-6);
          way.set(way.x * s, y, way.z * s).normalize(); stand(r); continue;
        }
        const far = spot.length(), at = Math.max(-1, low / far), by = Math.asin(at + under / (k * far)) - Math.asin(at);
        hinge.crossVectors(spot.applyQuaternion(world), Y); if (!hinge.lengthSq()) hinge.set(0, 0, 1); hinge.normalize(); // a place straight under the joint goes up on any side
        world.premultiply(roll.setFromAxisAngle(hinge, by)); way.applyAxisAngle(hinge, by);
      }
    }
    // There it is, and so fast it goes. What stops a flap, or the skirt under a cloak, takes it along and does not throw it: of its own speed what goes into the leg is lost, and none is given. The floor holds what lies on it: it creeps, and does not swing.
    at.copy(from).addScaledVector(way, long); v.subVectors(at, was).sub(held);
    const into = v.dot(held); if (into < 0) v.addScaledVector(held, -into / held.lengthSq());
    if (fresh || lies) v.set(0, 0, 0);
    if (flap) r.stood.copy(world);
    b.quaternion.copy(up.invert().multiply(world)); b.updateMatrixWorld(true);
    if (bars[r.id]) place(bars[r.id], bones); // the belly, that holds the beard
  }

  return {
    rods: chains.flatMap((c) => c.rods),
    // he is somewhere else: nothing swings for that
    reset() { fresh = true; },
    // One tick, after the pose. `on`: how high what he stands on is, in metres.
    tick(on = 0) {
      const k = root.scale.x, floor = root.position.y < 0 ? root.position.y : on;
      for (const bar of solid) place(bar, bones);
      fly();
      for (const { rods, skirt, drape } of chains) { if (skirt) skirt.tell(floor, k); if (drape) drape.see(); for (let i = 0; i < rods.length; i++) swing(rods[i], skirt, skirt && skirt.flaps[i], drape, drape && drape.tries[i], k, floor); }
      fresh = false;
    },
  };
}
