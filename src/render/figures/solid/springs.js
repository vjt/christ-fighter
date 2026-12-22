import { followers, mean, surfaceOf, thickness } from './mesh.js';
import { Quaternion, Vector3 } from '../../../vendor/three.js';

// What hangs from the 3D model and is not in the poses: beard, hair, tail of the hat, hem of the coat, belly. What there is, and how it swings, says the file
// of the character (models/, `chains`). Each bone is a rod with a weight at its end, on a spring that brings it back to where it rests. It runs once a
// tick, like the simulation, so it is the same at any frame rate. How long and how thick everything is comes from the mesh.
// `period`: ticks of a swing if the rod were a metre long: a short one goes faster, by the root of its length, as a pendulum does. One that
// hangs free takes 120: less is stiffer. `damping`: 1 does not swing back, `follow`: 1 it rests where the body it hangs from takes it, 0 where it would
// be if that body were upright, `limit`: degrees from the rest.
const WEIGHT = 2 / 3; // a bar that hangs from one end swings as if all of it were there
const LIFTS = 8; // steps to find how high the end of a rod goes on the floor: with 4 up to 2 units were still in it, with 8 none
const Y = new Vector3(0, 1, 0), RAD = Math.PI / 180;

// Call it with the model in its rest pose. `puppet`: from createPuppet.
export function createSprings({ root, bones, size, look }) {
  root.updateMatrixWorld(true);
  const points = followers(root);
  const placeOf = (id) => new Vector3().setFromMatrixPosition(bones[id].matrixWorld);

  const metre = size * 100, box = new Vector3(); // his hips are at one metre
  // The end of a rod is the next joint. The last of a chain goes as far as what it carries, the ball of the hat too: `long` is where its weight is, `reach`
  // how far it goes, in lengths of `long`.
  const rods = Object.values(look.chains).flatMap((chain) => chain.bones.map((id, i) => {
    const b = bones[id], next = chain.ring ? null : bones[chain.bones[i + 1]];
    const mine = [...points[id], ...b.children.filter((c) => c !== next && points[c.name]).flatMap((c) => points[c.name].map(([p, w]) => [box.copy(p).applyMatrix4(c.matrix).clone(), w]))];
    const axis = (next ? next.position.clone() : new Vector3(mean(mine, (p) => p.x), mean(mine, (p) => p.y), mean(mine, (p) => p.z))).normalize();
    const all = next ? next.position.length() : mine.reduce((m, [p]) => Math.max(m, p.dot(axis)), 0), long = next ? all : WEIGHT * all;
    const how = chain.rods[Math.min(i, chain.rods.length - 1)];
    // `skin`: what lies on the floor when he does: the cloth and the fur round the rod, not the rod; `far`: the farthest of it from the joint
    const skin = mine.filter(([, w]) => w > 0.5).map(([p]) => p), far = skin.reduce((m, p) => Math.max(m, p.length()), 0);
    return { id, b, chain, axis, long, skin, far, reach: all / long, rest: b.quaternion.clone(), ...how, period: how.period * Math.sqrt(long / metre) };
  }));
  const solid = {};
  for (const [a, b] of rods.flatMap((r) => r.chain.clear)) {
    if (a in solid) continue;
    solid[a] = { a, b, r: thickness(points[a], b && bones[b].position), skin: b && surfaceOf(points[a], bones[b].position) };
  }
  // the nearest point to `p` of a bar on the stage now
  const nearest = ({ a, b }, p) => {
    const s = placeOf(a); if (!b) return s;
    const d = placeOf(b).sub(s), t = Math.max(0, Math.min(1, p.clone().sub(s).dot(d) / d.lengthSq())); return s.addScaledVector(d, t);
  };
  // Where a rod is tried, `at` in its own place: along it, and for the flaps of the coat also halfway to the next one on each side, where the cloth goes on from one
  // to the other: with the rods alone the fur between two of them went through a raised thigh. A bar never pushes what lies in it, or on it, when nothing moves.
  // Where the cloth is cut there is nothing halfway.
  const joined = ({ chain }, a, b) => !(chain.cuts || []).some((cut) => cut.includes(a.id) && cut.includes(b.id)), along = (r, u) => r.b.localToWorld(r.axis.clone().multiplyScalar(u * r.long));
  for (const r of rods) {
    const flaps = r.chain.ring ? rods.filter((o) => o.chain === r.chain) : [r], i = flaps.indexOf(r), beside = [...new Set([0, 1, flaps.length - 1].map((d) => flaps[(i + d) % flaps.length]))].filter((o) => o === r || joined(r, r, o));
    const spots = beside.flatMap((o) => [[0.5, 0.5], [1, 1], [r.reach, o.reach]].map(([u, v]) => along(r, u).add(along(o, v)).multiplyScalar(0.5)));
    r.tries = r.chain.clear.flatMap(([a]) => spots.map((p) => ({ bar: solid[a], at: r.b.worldToLocal(p.clone()), most: (0.98 * nearest(solid[a], p).distanceTo(p)) / root.scale.x })));
    // Where it hangs from. A flap of the coat hangs from the belt, and a thigh that goes up comes to be round that place: turned any way, the flap would start inside it. So the
    // cloth slides over the thigh: what the flap hangs from is pushed out like the rest of it.
    r.home = r.b.position.clone(); r.slides = !r.chain.ring ? [] : r.chain.clear.map(([a]) => { const p = placeOf(r.id); return { bar: solid[a], most: (0.98 * nearest(solid[a], p).distanceTo(p)) / root.scale.x }; });
  }

  // How thick the bar is toward `p`: a thigh is not round.
  const thickAt = ({ bar, most }, p) => Math.min(most, bar.skin ? bar.skin(bones[bar.a].worldToLocal(p.clone())) : bar.r);

  // The skirt of the coat is a ring: when the hips turn round their own axis the belt takes all of it round, and no flap is left behind. One by one, in a kick that
  // turns the hips by 77 degrees in three ticks, their ends stayed where they were and the whole skirt stood out flat.
  const hips = bones.hips, belt = new Vector3(), spin = new Quaternion(), seen = new Quaternion();
  function turnRing() {
    const now = hips.getWorldQuaternion(new Quaternion()), by = now.clone().multiply(seen.invert()), axis = Y.clone().applyQuaternion(now), a = by.x * axis.x + by.y * axis.y + by.z * axis.z;
    spin.set(axis.x * a, axis.y * a, axis.z * a, by.w).normalize(); belt.setFromMatrixPosition(hips.matrixWorld); seen.copy(now);
  }

  let fresh = true;
  return {
    rods,
    // he is somewhere else: nothing swings for that
    reset() { fresh = true; },
    // One tick, after the pose.
    tick() {
      const k = root.scale.x, floor = root.position.y < 0 ? root.position.y : 0;
      turnRing();
      for (const r of rods) {
        const { b } = r, long = r.long * k, from = new Vector3(), up = new Quaternion();
        b.parent.updateWorldMatrix(false, false);
        b.parent.getWorldQuaternion(up); from.copy(r.home).applyMatrix4(b.parent.matrixWorld);
        for (const s of r.slides) { const d = from.clone().sub(nearest(s.bar, from)), n = d.length(), thick = thickAt(s, from); if (n < thick * k && n > 1e-6) from.addScaledVector(d, (thick * k) / n - 1); }
        if (r.slides.length) b.position.copy(from).applyMatrix4(b.parent.matrixWorld.clone().invert());
        const taken = r.axis.clone().applyQuaternion(r.rest).applyQuaternion(up); // where the body takes it
        const lean = new Quaternion().setFromUnitVectors(Y.clone().applyQuaternion(up).normalize(), Y);
        const rest = taken.clone().applyQuaternion(lean).lerp(taken, r.follow).normalize();
        const goal = from.clone().addScaledVector(rest, long);
        if (fresh || !r.at) { r.at = goal.clone(); r.v = new Vector3(); }
        if (r.slides.length && !fresh) { r.at.sub(belt).applyQuaternion(spin).add(belt); r.v.applyQuaternion(spin); }
        const w = (2 * Math.PI) / r.period, was = r.at.clone();
        r.v.addScaledVector(r.at.clone().sub(goal), -w * w).addScaledVector(r.v, -2 * r.damping * w);
        const way = r.at.clone().add(r.v).sub(from).normalize();
        const bent = way.angleTo(rest), most = r.limit * RAD;
        if (bent > most) { const hinge = new Vector3().crossVectors(rest, way).normalize(); way.copy(rest).applyAxisAngle(hinge, most); }
        const straight = r.axis.clone().applyQuaternion(r.rest).applyQuaternion(up), world = new Quaternion(), down = new Vector3();
        const turn = () => world.setFromUnitVectors(straight, way).multiply(up).multiply(r.rest);
        turn();
        for (const t of r.tries) {
          const { at } = t, p = at.clone().multiplyScalar(k).applyQuaternion(world).add(from), d = p.clone().sub(nearest(t.bar, p)), n = d.length(), thick = thickAt(t, p);
          if (n < thick * k && n > 1e-6) { way.multiplyScalar(at.dot(r.axis) * k).addScaledVector(d, (thick * k) / n - 1).normalize(); turn(); }
        }
        if (from.y > floor && from.y - r.far * k < floor) { // it lies on the floor, not in it: the end goes up until all of it is out
          for (let i = 0; i < LIFTS; i++) {
            down.copy(Y).applyQuaternion(world.clone().invert());
            const under = floor - from.y - k * r.skin.reduce((m, p) => Math.min(m, p.dot(down)), 0);
            if (under <= 0) break;
            const y = Math.min(1, way.y + under / (long * r.reach)), s = Math.sqrt(1 - y * y) / (Math.hypot(way.x, way.z) || 1e-6);
            way.set(way.x * s, y, way.z * s).normalize(); turn();
          }
        }
        r.at.copy(from).addScaledVector(way, long);
        r.v.copy(r.at).sub(was); if (fresh) r.v.set(0, 0, 0);
        b.quaternion.copy(up.invert().multiply(world)); b.updateMatrixWorld(true);
      }
      fresh = false;
    },
  };
}
