import { clothBetween, followers, mean, surfaceOf, thickness } from './mesh.js';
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
    solid[a] = { a, b, r: thickness(points[a], b && bones[b].position), skin: b && surfaceOf(points[a], bones[b].position), start: new Vector3(), long: new Vector3(), back: new Matrix4() };
  }
  // where a bar is on the stage now: once a tick, and not for each point that is tried
  const place = (bar) => {
    const { a, b, start, long, back } = bar;
    start.setFromMatrixPosition(bones[a].matrixWorld); back.copy(bones[a].matrixWorld).invert();
    if (b) long.setFromMatrixPosition(bones[b].matrixWorld).sub(start);
  };
  Object.values(solid).forEach(place);
  // from the nearest point of a bar to `p`
  const off = new Vector3();
  const nearest = ({ b, start, long }, p) => {
    off.copy(p).sub(start);
    return b ? off.addScaledVector(long, -Math.max(0, Math.min(1, off.dot(long) / long.lengthSq()))) : off;
  };
  // Where a rod is tried, `at` in its own place. A bar never pushes what lies in it, or on it, when nothing moves.
  const joined = ({ chain }, a, b) => !(chain.cuts || []).some((cut) => cut.includes(a.id) && cut.includes(b.id)), along = (r, u) => r.b.localToWorld(r.axis.clone().multiplyScalar(u * r.long));
  const middle = placeOf('hips');
  for (const r of rods) {
    r.tries = r.chain.ring ? [] : r.chain.clear.flatMap(([a]) => [0.5, 1, r.reach].map((u) => ({ bar: solid[a], at: r.axis.clone().multiplyScalar(u * r.long), most: (0.98 * nearest(solid[a], along(r, u)).length()) / root.scale.x })));
    r.home = r.b.position.clone();
  }

  // How thick the bar is toward `p`: a thigh is not round.
  const local = new Vector3(), thickAt = ({ bar, most }, p) => Math.min(most, bar.skin ? bar.skin(local.copy(p).applyMatrix4(bar.back)) : bar.r);
  // The way out of a bar for a point that is less than `thick` from its middle, null for one that is not in it.
  const inside = (t, p, k) => { const d = nearest(t.bar, p), n = d.length(); if (n >= Math.min(t.most, t.bar.skin ? t.bar.skin.most : t.bar.r) * k || n < 1e-6) return null; t.thick = thickAt(t, p) * k; return n < t.thick ? d : null; };

  // The skirt of the coat is a ring: when the hips turn round their own axis the belt takes all of it round, and no flap is left behind. One by one, in a kick that
  // turns the hips by 77 degrees in three ticks, their ends stayed where they were and the whole skirt stood out flat.
  const hips = bones.hips, belt = new Vector3(), spin = new Quaternion(), seen = new Quaternion();
  function turnRing() {
    const now = hips.getWorldQuaternion(new Quaternion()), by = now.clone().multiply(seen.invert()), axis = Y.clone().applyQuaternion(now), a = by.x * axis.x + by.y * axis.y + by.z * axis.z;
    spin.set(axis.x * a, axis.y * a, axis.z * a, by.w).normalize(); belt.setFromMatrixPosition(hips.matrixWorld); seen.copy(now);
  }

  // A skirt is not pushed by the legs: a lifted thigh tells the cloth over it where to lie, on the thigh, from the belt as far as the knee, and where the belt itself is in the thigh, how far that goes out.
  // From the sides of the thigh on it fades: of two neighbours the farther one stays behind by as much as the cloth between them, with all its folds, lets it. Over a cut nothing is handed on.
  // All of it comes from the pose alone, in the place of the hips: when the pose is still, so is what is told.
  const FULL = 2 * Math.PI, round = (x) => ((x % FULL) + FULL) % FULL, one = root.scale.x, back = new Matrix4(), here = (id, v) => v.setFromMatrixPosition(bones[id].matrixWorld).applyMatrix4(back);
  const see = () => back.copy(bones.hips.matrixWorld).invert();
  const q = new Vector3(), spot_ = new Vector3();
  see();
  const rings = Object.values(look.chains).filter((chain) => chain.ring).map((chain) => {
    const flaps = rods.filter((r) => r.chain === chain), n = flaps.length, side = (r) => Math.atan2(r.home.x, r.home.z), start = side(flaps[0]), way = round(side(flaps[1]) - start) < Math.PI ? 1 : -1;
    for (const r of flaps) { r.hang = r.axis.clone().applyQuaternion(r.rest); r.falls = r.hang.clone(); r.turn = new Vector3(); r.slide = new Vector3(); r.lies = new Vector3(); r.stops = [new Vector3(), ...chain.clear.map(() => new Vector3())].map((axis) => ({ axis, free: 0 })); r.place = round(way * (side(r) - start)); r.end = r.home.clone().addScaledVector(r.hang, r.long); }
    // `next`: the cloth from a flap to the one after it: from end to end, and how wide it is with its folds; null: it is cut
    flaps.forEach((a, i) => { const b = flaps[(i + 1) % n], p = along(a, 1), q = along(b, 1); a.next = joined(a, a, b) ? { d: b.end.clone().sub(a.end), wide: Math.max(p.distanceTo(q), clothBetween(root, chain.bones, middle, p, q)) / one } : null; });
    // What is over a flap: the body above the belt, on that side, as far as the flap can reach. It goes up to there and not into it. Of every hand's width of height only the farthest out counts.
    const trunk = Object.values(bones).filter((b) => { for (let p = b; p; p = p.parent) if (p === bones.torso) return points[b.name] && (b === bones.torso || look.chains[b.name]?.body); return false; });
    for (const r of flaps) {
      const reach = r.long * r.reach, out_ = q.set(r.home.x, 0, r.home.z).normalize().clone(), rows = new Map();
      for (const b of trunk) for (const [p, w] of points[b.name]) {
        if (w < 0.5) continue; const v = p.clone().applyMatrix4(b.matrixWorld).applyMatrix4(back).sub(r.home), o = v.dot(out_), y = v.y, beside = Math.sqrt(Math.max(0, v.x * v.x + v.z * v.z - o * o));
        if (y <= 0 || o <= 0 || beside > Math.sin(Math.PI / n) * (o + Math.hypot(r.home.x, r.home.z))) continue;
        const row = Math.floor((8 * y) / reach), had = rows.get(row); if (row < 16 && (!had || had.o < o)) rows.set(row, { o, b, p });
      }
      r.over = [...rows.values()];
    }
    // the place on the belt at the angle `x`: between which two flaps, and how far from the first
    const at = (x) => { const t = round(way * (x - start)); let i = n - 1; while (flaps[i].place > t) i--; const from = flaps[i].place, to = i < n - 1 ? flaps[i + 1].place : FULL; return [i, (t - from) / (to - from)]; };
    const legs = chain.clear.filter(([, b]) => chain.clear.some(([a]) => a === b)).map(([a, b]) => {
      const hip = here(a, new Vector3()), knee = here(b, new Vector3()), t = knee.clone().sub(hip), mid = placeOf(a).lerp(placeOf(b), 0.5);
      // The surface that goes up with the thigh: near the hip the skin follows it only as far as its weight is on it.
      const line = bones[b].position.clone().normalize(), skin = surfaceOf(points[a].map(([p, w]) => { const c = line.clone().multiplyScalar(p.dot(line)); return [p.clone().sub(c).multiplyScalar(w).add(c), 1]; }), bones[b].position, true);
      const wide = [1, -1].map((x) => skin(local.copy(mid).add(off.set(x, 0, 0).addScaledVector(knee.clone().sub(hip).normalize(), -x * (knee.x - hip.x) / knee.distanceTo(hip)).multiplyScalar(one)).applyMatrix4(solid[a].back)));
      return { a, b, skin, long: t.length(), rest: t.normalize(), half: (wide[0] + wide[1]) / 2, hip, knee, t: new Vector3(), u: new Vector3(), axis: new Vector3(), n: new Vector3(), share: new Array(n), up: new Array(n), top: new Array(n), way: flaps.map(() => new Vector3()), toSkin: new Matrix4(), go: flaps.map(() => new Vector3()) };
    });
    return { flaps, legs, at, way, start, belt: flaps.reduce((m, r) => m + Math.hypot(r.home.x, r.home.z), 0) / n };
  });

  const hinge = new Vector3(), hang = new Vector3(), tilt = (v, u) => Math.atan2(v.dot(u), -v.y); // how far `v` is lifted toward `u`
  // How far the thigh is lifted, and with it the cloth over its middle: the turn (`lift`) and the way out of the belt (`out`, along `n`). `share`: how much of that each flap gets.
  function over(l, { flaps, at, way, belt, start }) {
    const n = flaps.length; l.share.fill(0); l.lift = 0; l.axis.set(0, 0, 0);
    here(l.a, l.hip); here(l.b, l.knee); l.t.copy(l.knee).sub(l.hip).normalize(); l.u.copy(l.t).setY(0);
    if (l.u.lengthSq() < 1e-9) return;
    l.u.normalize(); l.axis.set(-l.u.z, 0, l.u.x);
    const turn = tilt(l.t, l.u), before = Math.max(0, tilt(l.rest, l.u)), x = l.hip.x * l.u.z - l.hip.z * l.u.x, to = Math.atan2(l.u.x, l.u.z), on = (y) => to + Math.asin(Math.max(-1, Math.min(1, y / belt)));
    l.n.copy(l.u).multiplyScalar(Math.cos(turn)).setY(Math.sin(turn));
    // The line of the cloth that hangs from the belt at the angle `p`, and how far the belt goes out there. In the plane of the lift, `s` along the thigh and `h` over its middle line; beside the middle the thigh is
    // round. As it is at rest nothing pushes it, so the thigh counts for no more than what is over it there (`free`).
    const line = (p) => {
      const [i, f] = at(p), a = flaps[i], b = flaps[(i + 1) % n]; hinge.copy(a.home).lerp(b.home, f); hang.copy(a.hang).lerp(b.hang, f);
      const long = a.long * a.reach * (1 - f) + b.long * b.reach * f, sine = Math.max(-1, Math.min(1, (hinge.x * l.u.z - hinge.z * l.u.x - x) / l.half)), cosine = Math.sqrt(1 - sine * sine);
      const qu = q.copy(hinge).sub(l.hip).dot(l.u), qy = q.y, low = tilt(hang, l.u), hu = Math.sin(low), hy = -Math.cos(low), S = (y) => [qu * Math.sin(y) - qy * Math.cos(y), qu * Math.cos(y) + qy * Math.sin(y)];
      const thick = (s) => cosine * l.skin(q.copy(l.hip).addScaledVector(l.t, s).addScaledVector(l.n, cosine).addScaledVector(l.axis, -sine).applyMatrix4(l.toSkin));
      const [s0, h0] = S(before), [s1, h1] = S(turn), rise = hu * Math.cos(before) + hy * Math.sin(before), run = hu * Math.sin(before) - hy * Math.cos(before), free = (s) => h0 + (rise / Math.max(run, 1e-6)) * Math.max(0, s - s0);
      const h = Math.max(h1, Math.min(thick(Math.max(0, s1)), h0)), reach = Math.min(long, l.long - s1);
      return reach <= 0 ? [0, 0] : [Math.max(...[0.5, 1].map((v) => turn + Math.atan2(Math.min(thick(s1 + v * reach), free(s1 + v * reach)) - h, v * reach))), h - h1];
    };
    l.toSkin.copy(solid[l.a].back).multiply(bones.hips.matrixWorld);
    const mid = on(x), [i, f] = at(mid), a = flaps[i], sides = [on(x - l.half) - mid, on(x + l.half) - mid], wrap = (y) => round(y + Math.PI) - Math.PI;
    // Where the end of each flap goes if it gets all of it: up to the line, and out with the belt. A flap carries the cloth half way to the next one, so it takes the line there, on the side of the middle of the thigh.
    flaps.forEach((r, c) => {
      const d = wrap(way * r.place + start - mid), to_ = d * way > 0 ? (c + n - 1) % n : c, by = flaps[to_].next ? Math.abs(wrap(flaps[(to_ + 1) % n].place - flaps[to_].place)) / 2 : 0;
      const [up, out_] = line(mid + Math.max(sides[0], Math.min(sides[1], Math.sign(d) * Math.max(0, Math.abs(d) - by))));
      // As far as the body over it lets it: the belt slides along the body, not into it, and the flap does not go up into it.
      const roof = (from) => { let m = Infinity; for (const { b, p } of r.over) { const v = spot_.copy(p).applyMatrix4(b.toHips).sub(from); if (v.length() < r.long * r.reach) m = Math.min(m, round(tilt(v, l.u))); } return m; };
      const out = turn + Math.PI / 2, along_ = Math.min(out, roof(r.home));
      l.way[c].copy(l.u).multiplyScalar(Math.sin(along_)).setY(-Math.cos(along_)).multiplyScalar(out_ * Math.max(0, Math.cos(out - along_)));
      l.top[c] = Math.min(up, roof(hinge.copy(r.home).add(l.way[c]))); l.up[c] = Math.max(0, l.top[c] - tilt(r.falls, l.u)); l.lift = Math.max(l.lift, l.up[c]);
      l.go[c].copy(r.falls).applyAxisAngle(l.axis, l.up[c]).sub(r.falls).multiplyScalar(r.long).add(l.way[c]);
    });
    // How much of it the flap `o` must have for the cloth from `c`, that has `g`, to reach it.
    const need = (c, o, cloth, dir, g) => {
      const gone = q.copy(cloth.d).multiplyScalar(dir).addScaledVector(l.go[c], -g), d = l.go[o], dd = d.lengthSq(), ad = gone.dot(d), over_ = gone.lengthSq() - cloth.wide * cloth.wide;
      return over_ <= 0 || dd < 1e-12 ? 0 : Math.max(0, Math.min(1, (-ad - Math.sqrt(Math.max(0, ad * ad - dd * over_))) / dd));
    };
    // From the middle of the thigh to both sides. The cloth between two flaps goes straight from one to the other, so both are up where the thigh is under any of it: `cloth_` is what the cloth has at a flap,
    // `got` what the flap has. It changes by degrees when the side of the thigh goes from one stretch to the next.
    const cut = !a.next && f > 0, first = cut && f > 0.5 ? (i + 1) % n : i;
    for (const dir of [1, -1]) {
      const [e, g] = at(on(x + dir * way * l.half)), edge = dir > 0 ? e : (e + 1) % n, part = dir > 0 ? 1 - g : g; // the flap before the side of the thigh, and how much of the stretch after it is beside the thigh
      let c = cut ? first : dir > 0 ? i : (i + 1) % n, cloth_ = 1, got = 1, beside = false;
      l.share[c] = 1;
      for (let m = 1; m < n; m++) {
        const o = (c + dir + n) % n, cloth = dir > 0 ? flaps[c].next : flaps[o].next; if (!cloth) break;
        const last = cloth_;
        if (beside) cloth_ = need(c, o, cloth, dir, cloth_); else if (c === edge) { beside = true; cloth_ = 1 - part * (1 - need(c, o, cloth, dir, 1)); }
        got = Math.max(last, need(c, o, cloth, dir, got)); if (got <= 0) break;
        l.share[o] = Math.max(l.share[o], got); c = o;
      }
    }
  }
  const most = (v, x) => (x > 0 ? Math.max(v, x) : v);
  function tell(ring) {
    see();
    // where they fall with no leg under them: between where the hips take them and straight down
    const lean = new Quaternion().setFromUnitVectors(Y, q.copy(Y).applyQuaternion(bones.hips.getWorldQuaternion(new Quaternion()).invert()).normalize());
    for (const r of ring.flaps) r.falls.copy(r.hang).applyQuaternion(lean).lerp(r.hang, r.follow).normalize();
    for (const r of ring.flaps) for (const { b } of r.over) (b.toHips ??= new Matrix4()).multiplyMatrices(back, b.matrixWorld);
    for (const l of ring.legs) over(l, ring);
    ring.flaps.forEach((r, i) => {
      // two thighs lifted the same way are one flat panel, two lifted against each other undo each other: the most of each side counts, for the turn and for the way out
      const turn = [0, 0, 0, 0], slide = [0, 0, 0, 0, 0, 0];
      for (const l of ring.legs) {
        const g = l.share[i], lift = l.up[i] * g; if (!g || !l.lift) continue;
        [l.axis.x, l.axis.z].forEach((x, c) => { const d = x * lift; turn[2 * c] = most(turn[2 * c], d); turn[2 * c + 1] = most(turn[2 * c + 1], -d); });
        l.way[i].toArray().forEach((x, c) => { const d = x * g; slide[2 * c] = most(slide[2 * c], d); slide[2 * c + 1] = most(slide[2 * c + 1], -d); });
      }
      r.turn.set(turn[0] - turn[1], 0, turn[2] - turn[3]); r.slide.set(slide[0] - slide[1], slide[2] - slide[3], slide[4] - slide[5]);
      // Where it lies, and what keeps it from swinging in: the body, as far as it hung at rest, and each thigh, as far below the flap as the thigh is. The less a flap has of a thigh, the less that thigh stops it.
      const told = r.turn.length(), by = (v) => (told > 0 ? v.applyAxisAngle(hinge, told) : v); if (told > 0) hinge.copy(r.turn).divideScalar(told);
      by(r.lies.copy(r.falls)); const [body, ...thighs] = r.stops; by(body.axis.set(-r.home.z, 0, r.home.x).normalize()); body.free = Math.max(0, angleIn(body.axis, by(hang.copy(r.hang)), r.lies));
      ring.legs.forEach((l, j) => { const g = l.share[i] * Math.max(0, q.copy(r.home).sub(l.hip).setY(0).normalize().dot(l.u)); thighs[j].axis.copy(l.axis); thighs[j].free = g ? g * Math.max(0, tilt(r.lies, l.u) - l.top[i]) + (1 - g) * r.limit * RAD : Infinity; });
    });
  }

  let fresh = true;
  // The turn round `h` that brings `a` to where `b` is.
  const flat = new Vector3(), flat2 = new Vector3();
  const angleIn = (h, a, b) => { flat.copy(a).addScaledVector(h, -a.dot(h)); flat2.copy(b).addScaledVector(h, -b.dot(h)); const x = flat.dot(flat2); return Math.atan2(flat.cross(flat2).dot(h), x); };
  // Where its spring takes a rod this tick.
  function swing(r, k) {
    const { b } = r, long = r.long * k, from = new Vector3(), up = new Quaternion(), { ring } = r.chain;
    b.parent.updateWorldMatrix(false, false);
    b.parent.getWorldQuaternion(up); from.copy(r.home); if (ring) b.position.copy(from.add(r.slide)); from.applyMatrix4(b.parent.matrixWorld);
    const straight = r.axis.clone().applyQuaternion(r.rest).applyQuaternion(up); // where the body takes it
    const lean = new Quaternion().setFromUnitVectors(Y.clone().applyQuaternion(up).normalize(), Y);
    const rest = straight.clone().applyQuaternion(lean).lerp(straight, r.follow).normalize();
    if (ring) rest.copy(r.lies).applyQuaternion(up);
    const goal = from.clone().addScaledVector(rest, long);
    if (fresh || !r.at) { r.at = goal.clone(); r.v = new Vector3(); }
    if (ring && !fresh) { r.at.sub(belt).applyQuaternion(spin).add(belt); r.v.applyQuaternion(spin); }
    const w = (2 * Math.PI) / r.period, was = r.at.clone();
    r.v.addScaledVector(r.at.clone().sub(goal), -w * w).addScaledVector(r.v, -2 * r.damping * w);
    const way = r.at.clone().add(r.v).sub(from).normalize();
    const bent = way.angleTo(rest), most = r.limit * RAD;
    if (bent > most) { const hinge = new Vector3().crossVectors(rest, way).normalize(); way.copy(rest).applyAxisAngle(hinge, most); }
    // What stops it takes it along and does not throw it: of its own speed what goes into the leg is lost, and none is given.
    const swung = way.clone();
    if (ring) for (const { axis, free } of r.stops) { if (free === Infinity) continue; hinge.copy(axis).applyQuaternion(up); const a = angleIn(hinge, way, rest) - free; if (a > 0) way.applyAxisAngle(hinge, a); }
    r.now = { from, up, was, moved: swung.sub(way).multiplyScalar(-long), way, straight, world: new Quaternion() }; turn(r);
  }
  const turn = ({ rest, now: { up, way, straight, world } }) => world.setFromUnitVectors(straight, way).multiply(up).multiply(rest);

  const spot = new Vector3(), down = new Vector3();
  // Out of what it cannot go through, and up from the floor.
  function clear(r, k, floor) {
    const { from, way, world } = r.now, long = r.long * k;
    for (const t of r.tries) {
      const d = inside(t, spot.copy(t.at).multiplyScalar(k).applyQuaternion(world).add(from), k);
      if (d) { way.multiplyScalar(t.at.dot(r.axis) * k).addScaledVector(d, t.thick / d.length() - 1).normalize(); turn(r); }
    }
    if (from.y > floor && from.y - r.far * k < floor) { // it lies on the floor, not in it: the end goes up until all of it is out
      for (let i = 0; i < LIFTS; i++) {
        down.copy(Y).applyQuaternion(world.clone().invert());
        const under = floor - from.y - k * r.skin.reduce((m, p) => Math.min(m, p.dot(down)), 0);
        if (under <= 0) break;
        const y = Math.min(1, way.y + under / (long * r.reach)), s = Math.sqrt(1 - y * y) / (Math.hypot(way.x, way.z) || 1e-6);
        way.set(way.x * s, y, way.z * s).normalize(); turn(r);
      }
    }
  }

  // There it is, and so fast it goes.
  function settle(r, k) {
    const { from, way, world, up, was, moved } = r.now;
    r.at.copy(from).addScaledVector(way, r.long * k);
    r.v.copy(r.at).sub(was).sub(moved); const into = r.v.dot(moved); if (into < 0) r.v.addScaledVector(moved, -into / moved.lengthSq()); if (fresh) r.v.set(0, 0, 0);
    r.b.quaternion.copy(up.invert().multiply(world)); r.b.updateMatrixWorld(true);
    if (solid[r.id]) place(solid[r.id]); // the belly, that holds the beard
  }

  return {
    rods,
    // he is somewhere else: nothing swings for that
    reset() { fresh = true; },
    // One tick, after the pose.
    tick() {
      const k = root.scale.x, floor = root.position.y < 0 ? root.position.y : 0;
      turnRing(); Object.values(solid).forEach(place);
      for (const r of rods) { if (r.chain.ring) continue; swing(r, k); clear(r, k, floor); settle(r, k); }
      for (const ring of rings) {
        tell(ring); for (const r of ring.flaps) { swing(r, k); clear(r, k, floor); }
        for (const r of ring.flaps) settle(r, k);
      }
      fresh = false;
    },
  };
}
