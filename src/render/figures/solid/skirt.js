import { clothRound, placeOf, surfaceOf } from './mesh.js';
import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.js';

// A skirt: flaps that hang one beside the other from a belt, with cloth from each to the next (a `ring` in models/). The legs do not push it. A lifted
// thigh tells the cloth over it where to lie: on the thigh, from the belt as far as the knee, and where the belt itself is in the thigh, how far that goes
// out; but under the trunk, that leans over it, and not in it. From the sides of the thigh on it fades: of two neighbours the farther one stays behind by
// as much as the cloth between them, with all its folds, lets it. Over a cut nothing is handed on. All of it comes from the pose alone: when the pose is
// still, so is what is told. How a flap swings round that is in springs.js.
//
// Under the knees a long skirt bends once more: a second ring, that hangs from the ends of the first one, flap from flap. For it the shins are what the thighs are for the first, by the
// same rule. It is told after the first one has swung, from where that has left it.
//
// Everything here is in the place of the belt: from the middle of where the flaps hang, with the axes the model has at rest (x to his left, y up, z to the
// front) and in the lengths of the file, and it goes with the bone they hang from, wherever that bone is. An angle round the belt goes from the first flap on, the way the flaps are counted.
const FULL = 2 * Math.PI, RAD = Math.PI / 180, Y = new Vector3(0, 1, 0);
const wholeTurn = (x) => ((x % FULL) + FULL) % FULL, halfTurn = (x) => wholeTurn(x + Math.PI) - Math.PI; // the same angle, from 0 to a full turn; from half a turn back to half a turn on
const between = (low, x, high) => Math.max(low, Math.min(high, x));
const bearing = (v) => Math.atan2(v.x, v.z), tilt = (v, toward) => Math.atan2(v.dot(toward), -v.y); // where `v` is round the belt; how far it is lifted from straight down
// A point of the plane in which a thigh is lifted, `u` out from the hip and `y` up, seen from a thigh lifted by `angle`: how far along it, how high over it.
const along = (u, y, angle) => u * Math.sin(angle) - y * Math.cos(angle), over = (u, y, angle) => u * Math.cos(angle) + y * Math.sin(angle);

// What is read from the mesh, once for each model, in its rest pose. `rods`: those of the chain, `body`: the bones of the trunk, `points`: from followers().
// `above`: what was measured of the ring it hangs from, `below`: the one that hangs from it (models/), `ids`: the bones of both.
export function measureSkirt({ model, bones, points, chain, rods, body, above, below, ids }) {
  const from = above ? above.from : chain.from, parent = bones[from], n = rods.length, hangs = rods.map(({ id }) => placeOf(bones[id])), middle = above ? above.origin : hangs.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(n);
  const flaps = rods.map(({ id, axis, long, reach, follow, limit }, i) => {
    const home = hangs[i].clone().sub(middle), hang = axis.clone().applyQuaternion(bones[id].getWorldQuaternion(new Quaternion()));
    return { id, bends: !!below, home, hang, end: home.clone().addScaledVector(hang, long), long, reach: long * reach, follow, limit: limit * RAD };
  });
  const start = bearing(flaps[0].home), sense = wholeTurn(bearing(flaps[1].home) - start) < Math.PI ? 1 : -1, clothBetween = clothRound(model, ids, middle);
  for (const f of flaps) f.place = wholeTurn(sense * (bearing(f.home) - start));
  flaps.forEach((f, i) => {
    const next = flaps[(i + 1) % n], cut = above ? !above.flaps[i].seam : (chain.cuts || []).some((two) => two.includes(f.id) && two.includes(next.id));
    f.gap = (i < n - 1 ? next.place : FULL) - f.place;
    // the cloth to the next one: from end to end, and how wide it is with its folds; null: it is cut
    f.seam = cut ? null : { span: next.end.clone().sub(f.end), wide: Math.max(f.end.distanceTo(next.end), clothBetween(f.end, next.end)) };
  });
  return {
    from, origin: middle, stood: parent.getWorldQuaternion(new Quaternion()), middle: middle.clone().sub(placeOf(parent)), start, sense, belt: flaps.reduce((sum, f) => sum + Math.hypot(f.home.x, f.home.z), 0) / n, flaps,
    trunk: above ? null : measureTrunk(bones, points, body, middle, Math.max(...flaps.map((f) => f.reach))),
    limbs: chain.clear.map(([a, b]) => ({ ...measureLimb(bones, points, a, b, middle), next: below && below.clear.find(([c]) => c === b)[1] })),
  };
}
// The trunk from the belt up, as far as a flap reaches, on the first of its bones. It leans and turns: what is over a flap then is not what was over it at rest.
function measureTrunk(bones, points, body, middle, long) {
  const id = body[0], bone = bones[id], base = bone.worldToLocal(middle.clone()), top = bone.worldToLocal(middle.clone().setY(middle.y + long)).sub(base);
  const all = body.flatMap((b) => points[b].map(([p, w]) => [bone.worldToLocal(bones[b].localToWorld(p.clone())).sub(base), w]));
  return { id, base, top, long, skin: surfaceOf(all, top) };
}
function measureLimb(bones, points, id, knee, middle) {
  const hip = placeOf(bones[id]), rest = placeOf(bones[knee]).sub(hip), long = rest.length(), tip = bones[knee].position, line = tip.clone().normalize(); rest.normalize();
  // The surface that goes up with the thigh: near the hip the skin follows it only as far as its weight is on it.
  const skin = surfaceOf(points[id].map(([p, w]) => { const on = line.clone().multiplyScalar(p.dot(line)); return [p.clone().sub(on).multiplyScalar(w).add(on), 1]; }), tip);
  const across = new Vector3(1, 0, 0).addScaledVector(rest, -rest.x), side = (s) => skin(bones[id].worldToLocal(hip.clone().addScaledVector(rest, long / 2).addScaledVector(across, s)));
  return { id, knee, home: hip.clone().sub(middle), rest, long, skin, half: (side(1) + side(-1)) / 2 };
}

// The skirt of one who fights. A tick makes nothing new: all it needs is made here.
// `above`: the ring it hangs from, made here.
export function createSkirt(measured, bones, above = null) {
  const { start, sense, belt } = measured, parent = bones[measured.from], n = measured.flaps.length;
  const vector = () => new Vector3(), vectors = () => measured.flaps.map(vector), numbers = () => new Float64Array(n);
  // For each flap: how it `falls` with no leg under it, and what springs.js reads, on the stage: `rest`, where it lies, and what stops it, `inward` the trunk it
  // hangs before, `upward` the trunk over it, and each thigh: it swings round `axis` as far as `free` from where it lies.
  const flaps = measured.flaps.map((f) => {
    const [inward, upward, ...under] = [null, null, ...measured.limbs].map(() => ({ axis: vector(), free: 0 }));
    return { ...f, at: f.home.clone(), seam: f.seam && { ...f.seam, span: f.seam.span.clone() }, falls: vector(), rest: vector(), folded: false, inward, upward, under, stops: above ? under : [inward, upward, ...under] };
  });
  // A limb: from `base` along `line`, and seen from where the cloth lies on it: `face` toward the cloth, `side` across.
  const limb = () => ({ base: vector(), line: vector(), face: vector(), side: vector(), toSkin: new Matrix4(), angle: 0 });
  // For each thigh: it is lifted `toward` there, round `axis`, `still`: how far at rest; the belt goes over its hip `across` from its middle, which is at `ahead`
  // for one that goes there. And by flap: `lift`, how far that flap goes up if it gets all of it, `top`, how high it may lie, `out`, how far the belt goes out
  // there, `gone`, how far that takes its end; and `share`, how much of it the flap gets.
  const limbs = measured.limbs.map((t) => ({
    ...t, ...limb(), toward: vector(), axis: vector(), still: 0, across: 0, ahead: 0, lift: numbers(), top: numbers(), share: numbers(), slid: vectors(), out: vectors(), gone: vectors(),
  }));
  const trunk = above ? null : { ...measured.trunk, ...limb(), half: 0 }, fromBase = trunk && new Matrix4().makeTranslation(measured.trunk.base.clone().negate()); // it is seen from under it: its face is its front
  const { place, back, turned, centre, spin } = above ? above.belt : { place: new Matrix4(), back: new Matrix4(), turned: new Quaternion(), centre: vector(), spin: new Quaternion() }, unstood = measured.stood.clone().invert();
  const level = new Matrix4().makeRotationFromQuaternion(unstood).multiply(new Matrix4().makeTranslation(measured.middle)); // from the place of the belt to that of its bone

  // the flap before the angle `x`, and how much of the way to the next one that is
  const flapAt = (x) => { const angle = wholeTurn(x); let i = n - 1; while (flaps[i].place > angle) i--; return i; };
  const partOf = (x, i) => (wholeTurn(x) - flaps[i].place) / flaps[i].gap;
  const angleAt = (t, x) => t.ahead + Math.asin(between(-1, x / belt, 1)); // where the belt is `x` to the side of its middle, seen the way the thigh goes

  // How thick a limb is, `s` along it, on the side that is `u` across and `v` toward the cloth.
  const point = vector();
  function thick(l, s, u, v) {
    point.copy(l.base).addScaledVector(l.line, s).addScaledVector(l.side, u).addScaledVector(l.face, v);
    return l.skin(point.applyMatrix4(l.toSkin));
  }

  // The trunk seen in the plane that goes up from straight down through `toward`; `side` is across it.
  function seeTrunk(toward, side) {
    trunk.face.crossVectors(side, trunk.line).normalize(); if (trunk.face.dot(toward) < 0) trunk.face.negate();
    trunk.side.crossVectors(trunk.face, trunk.line); trunk.angle = wholeTurn(tilt(trunk.line, toward));
    trunk.half = (thick(trunk, trunk.long / 2, 1, 0) + thick(trunk, trunk.long / 2, -1, 0)) / 2;
  }
  // How far up in that plane the cloth goes that hangs from `hinge`, before it is in the trunk over it: asked at its middle and at its end.
  const away = vector();
  function roof(hinge, reach) {
    away.subVectors(hinge, trunk.base); const first = away.dot(trunk.line), high = away.dot(trunk.face), u = between(-1, away.dot(trunk.side) / trunk.half, 1), v = Math.sqrt(1 - u * u);
    let low = Infinity; for (let s = reach / 2; s <= reach; s += reach / 2) low = Math.min(low, trunk.angle - Math.atan2(v * thick(trunk, first + s, u, v) - high, s));
    return low;
  }

  // The cloth that hangs from the belt at the angle `x`, over a thigh: `laid.hinge`, where it hangs, `laid.up`, how far up it lies, asked at its middle and at its
  // end, `laid.out`, how far the belt goes out there, `laid.clear`, how far over the thigh it is then. Beside its middle the thigh is round. As it is at rest nothing pushes it, so the thigh counts for no more
  // than what is over it there.
  const hinge = vector(), hang = vector(), laid = { hinge: vector(), up: 0, out: 0, clear: 0 };
  function lay(t, x) {
    const i = flapAt(x), part = partOf(x, i), a = flaps[i], b = flaps[(i + 1) % n]; laid.up = -Infinity; laid.out = laid.clear = 0;
    // at rest: from where on the thigh, how high over it, and how much higher with every step along it
    hinge.lerpVectors(a.home, b.home, part).sub(t.home); hang.lerpVectors(a.hang, b.hang, part);
    const low = tilt(hang, t.toward), was = hinge.dot(t.toward), first = along(was, hinge.y, t.still), high = over(was, hinge.y, t.still), rise = over(Math.sin(low), -Math.cos(low), t.still) / along(Math.sin(low), -Math.cos(low), t.still);
    // now; the belt gives way to a thigh, the knee of the cloth is where it is
    hinge.copy(laid.hinge.lerpVectors(a.at, b.at, part)).sub(t.base);
    const u = between(-1, hinge.dot(t.side) / t.half, 1), v = Math.sqrt(1 - u * u), ahead = hinge.dot(t.toward), { y } = hinge;
    const from = along(ahead, y, t.angle), bare = over(ahead, y, t.angle), pushed = above ? bare : Math.max(bare, Math.min(v * thick(t, Math.max(0, from), u, v), high));
    const reach = Math.min(a.reach + (b.reach - a.reach) * part, t.long - from); if (reach <= 0) return; // the belt is past the knee
    laid.out = pushed - bare; laid.clear = Math.max(0, pushed - v * thick(t, Math.max(0, from), u, v));
    for (let s = reach / 2; s <= reach; s += reach / 2) {
      const skin = Math.min(v * thick(t, from + s, u, v), high + rise * Math.max(0, from + s - first));
      laid.up = Math.max(laid.up, t.angle + Math.atan2(skin - pushed, s));
    }
  }

  const lies = vector();

  // How much of it the flap `to` must have for the cloth from `c`, that has `got`, to reach it. `dir`: 1 if `to` comes after `c`.
  const span = vector();
  function needed(t, c, to, seam, dir, got) {
    span.copy(seam.span).multiplyScalar(dir).addScaledVector(t.gone[c], -got);
    const gone = t.gone[to], a = gone.lengthSq(), b = span.dot(gone), short = span.lengthSq() - seam.wide * seam.wide;
    return short <= 0 || !a ? 0 : between(0, (-b - Math.sqrt(Math.max(0, b * b - a * short))) / a, 1);
  }

  // From the middle of the thigh to both sides. The cloth between two flaps goes straight from one to the other, so both are up where the thigh is under any of
  // it: `held` is what the cloth has at a flap, `got` what the flap has. It changes by degrees when the side of the thigh goes from one stretch to the next.
  // Over a cut nothing is handed on, but the thigh lifts what it is under there too: the cloth of the flap after a cut begins half way to it.
  function handOn(t, middle, dir) {
    const i = flapAt(middle), part = partOf(middle, i), cut = !flaps[i].seam && part > 0;
    const wide = dir * (angleAt(t, t.across + dir * t.half) - middle); // so far the thigh goes on this side
    let c = dir > 0 ? i : (i + 1) % n, held = 1, got = 1; if (cut) c = part > 0.5 ? (i + 1) % n : i; // of two flaps beside a cut the nearer one has it all
    let far = dir * halfTurn(flaps[c].place - middle), beside = far > wide; t.share[c] = 1;
    for (let m = 1; m < n; m++) {
      const to = (c + dir + n) % n, { seam, gap } = flaps[dir > 0 ? c : to], last = held; if (!seam && beside) break;
      far += gap; const open = beside ? 1 : between(0, (far - wide) / gap, 1); // how much of the stretch to that flap is beside the thigh
      if (!seam) held = got = Math.max(0, 1 - 2 * open);
      else { held = beside ? needed(t, c, to, seam, dir, held) : 1 - open * (1 - needed(t, c, to, seam, dir, 1)); got = Math.max(last, needed(t, c, to, seam, dir, got)); }
      beside ||= open > 0; if (got <= 0) break;
      t.share[to] = Math.max(t.share[to], got); c = to;
    }
  }

  // One thigh: where it is, what that is for each flap, and how much of it each one gets.
  function lift(t) {
    const { toward } = t; t.share.fill(0); t.axis.set(0, 0, 0);
    t.base.setFromMatrixPosition(bones[t.id].matrixWorld).applyMatrix4(back); t.line.setFromMatrixPosition(bones[t.knee].matrixWorld).applyMatrix4(back).sub(t.base).normalize();
    toward.copy(t.line).setY(0); if (!toward.lengthSq()) return; // straight down
    toward.normalize(); t.axis.set(-toward.z, 0, toward.x); t.side.copy(t.axis).multiplyScalar(-sense);
    t.angle = tilt(t.line, toward); t.still = Math.max(0, tilt(t.rest, toward)); t.face.copy(toward).multiplyScalar(Math.cos(t.angle)).setY(Math.sin(t.angle));
    t.across = t.base.dot(t.side); t.ahead = sense * (bearing(toward) - start); t.toSkin.copy(bones[t.id].matrixWorld).invert().multiply(place);
    if (trunk) seeTrunk(toward, t.side); const middle = angleAt(t, t.across), low = angleAt(t, t.across - t.half) - middle, high = angleAt(t, t.across + t.half) - middle;
    for (let c = 0; c < n; c++) give(t, c, middle, low, high);
    handOn(t, middle, 1); handOn(t, middle, -1);
  }
  // One flap, if it got all of the thigh, that is under the belt from `low` to `high` beside `middle`.
  function give(t, c, middle, low, high) {
    // It carries the cloth half way to the next one, so it takes it from there, on the side of the middle of the thigh.
    const f = flaps[c], d = halfTurn(f.place - middle), nearer = flaps[d > 0 ? (c + n - 1) % n : c], half = nearer.seam ? nearer.gap / 2 : 0, out = t.out[c];
    lay(t, middle + between(low, Math.sign(d) * Math.max(0, Math.abs(d) - half), high));
    // As far as the trunk over it lets it: the belt slides along the trunk, not into it, and the flap does not go up into it.
    const steep = t.angle + Math.PI / 2, slope = trunk ? Math.min(steep, roof(laid.hinge, f.reach)) : steep;
    out.copy(t.toward).multiplyScalar(Math.sin(slope)).setY(-Math.cos(slope)).multiplyScalar(laid.out * Math.max(0, Math.cos(steep - slope)));
    laid.hinge.add(out); t.top[c] = trunk ? Math.min(laid.up, roof(laid.hinge, f.reach)) : laid.up; t.lift[c] = Math.max(0, t.top[c] - tilt(f.falls, t.toward));
    lies.copy(f.falls).applyAxisAngle(t.axis, t.lift[c]); if (f.bends) sink(t, f, c, laid.hinge);
    t.gone[c].copy(lies).sub(f.falls).multiplyScalar(f.long).add(out).add(t.slid[c]);
  }

  // Where the skirt bends once more the cloth goes round the knee. What of the flap `f` would go past it, hung at `hinge` as it `lies`, is slack: cloth is limp, so it sinks from the belt straight down on the
  // thigh, as far as there is any, and goes from there to the knee. What is left of it stays in the lap. `t.slid`: so far its hinge is from the belt then.
  const end = vector(), shin = vector();
  function sink(t, f, c, hinge) {
    end.copy(f.home).addScaledVector(f.hang, f.long).sub(t.home); const rest = along(end.dot(t.toward), end.y, t.still), slid = t.slid[c].set(0, 0, 0);
    shin.setFromMatrixPosition(bones[t.next].matrixWorld).applyMatrix4(back).sub(end.setFromMatrixPosition(bones[t.knee].matrixWorld).applyMatrix4(back));
    const fold = Math.max(0, tilt(lies, t.toward) - Math.max(0, tilt(shin, t.toward)));
    end.copy(hinge).addScaledVector(lies, f.long).sub(t.base);
    const past = along(end.dot(t.toward), end.y, t.angle) - Math.max(rest, t.long + thick(t, t.long, 0, 1) * Math.tan(fold / 2)); if (past <= 0) return;
    const straight = f.long - past; slid.copy(lies).multiplyScalar(straight); end.copy(slid);
    end.y += Math.min((f.long * f.long - straight * straight) / (2 * (f.long + end.y)), laid.clear / Math.sin(t.angle));
    const more = Math.max(0, tilt(end, t.toward) - tilt(lies, t.toward)); t.top[c] += more; t.lift[c] += more;
    slid.addScaledVector(lies.applyAxisAngle(t.axis, more), -f.long);
  }

  // Two thighs lifted the same way are one flat panel, two lifted against each other undo each other: along each axis the most of each side counts.
  const plus = vector(), minus = vector(), one = vector();
  const none = () => { plus.set(0, 0, 0); minus.set(0, 0, 0); }, count = (v, share) => { one.copy(v).multiplyScalar(share); plus.max(one); minus.min(one); };

  // the turn round `axis` that brings `a` to where `b` is
  const flatA = vector(), flatB = vector();
  function angleTo(axis, a, b) {
    flatA.copy(a).addScaledVector(axis, -a.dot(axis)); flatB.copy(b).addScaledVector(axis, -b.dot(axis));
    const cosine = flatA.dot(flatB); return Math.atan2(flatA.cross(flatB).dot(axis), cosine);
  }

  // One flap: what it gets from both limbs, and what stops it.
  const hung = vector(), told = vector(), slide = vector(), outward = vector(), facing = vector();
  function put(f, i, floor, k) {
    none(); for (const t of limbs) count(t.axis, t.lift[i] * t.share[i]);
    const by = told.addVectors(plus, minus).length(); told.normalize();
    lies.copy(f.falls).applyAxisAngle(told, by); f.rest.copy(lies).applyQuaternion(turned);
    if (!above) hangFrom(f, i, by); if (above || f.bends) foldOnFloor(f, floor, k);
    // Each thigh stops it as far below it as that thigh is: the less it has of a thigh, the less, and only the cloth before its own hip.
    for (let j = 0; j < limbs.length; j++) {
      const t = limbs[j], stop = f.under[j], share = t.share[i] * Math.max(0, facing.copy(f.at).sub(t.base).setY(0).normalize().dot(t.toward));
      stop.free = share ? share * Math.max(0, tilt(lies, t.toward) - t.top[i]) + (1 - share) * f.limit : Infinity; stop.axis.copy(t.axis).applyQuaternion(turned);
    }
  }

  // How far that is from both thighs: the nearer one is to it, and the more that one lifts it, the more its knee says.
  function slack(f, i) {
    let all = 0, most = 0; one.set(0, 0, 0);
    for (const t of limbs) { const d = facing.subVectors(f.home, t.base).dot(t.side), w = (t.share[i] * t.lift[i]) / (t.half * t.half + d * d); one.addScaledVector(t.slid[i], w); all += w; most = Math.max(most, t.share[i]); }
    return one.multiplyScalar(all && most / all);
  }
  // Limp cloth that is longer than the way to the floor. The upper part goes aside as it hangs, until its knee is on the floor; the lower one lies there in a heap: the hem stays under him and the fold goes out over it.
  function foldOnFloor(f, floor, k) {
    const high = Math.max(0, facing.copy(above ? f.at : slide).applyMatrix4(place).y - floor) / (k * f.reach); f.folded = high < -f.rest.y; if (!f.folded || !above) return;
    outward.copy(f.home).setY(0).applyQuaternion(turned).setY(0).normalize(); f.rest.copy(outward).multiplyScalar(-Math.sqrt(1 - high * high)).setY(-high);
  }
  // Where the belt has it, lifted `by` round `told`, and what stops it there: the trunk.
  function hangFrom(f, i, by) {
    none(); for (const t of limbs) count(t.out[i], t.share[i]);
    slide.addVectors(plus, minus).add(f.home); if (f.bends) slide.add(slack(f, i)); bones[f.id].position.copy(slide).applyMatrix4(level);
    // The trunk stops it as far in as it hung at rest, and thrown up under the belly, not in it.
    const { inward, upward } = f; outward.copy(f.home).setY(0).normalize();
    inward.axis.set(-outward.z, 0, outward.x).applyAxisAngle(told, by); inward.free = Math.max(0, angleTo(inward.axis, hung.copy(f.hang).applyAxisAngle(told, by), lies)); inward.axis.applyQuaternion(turned);
    upward.axis.set(outward.z, 0, -outward.x); seeTrunk(outward, upward.axis); upward.free = Math.max(0, roof(slide, f.reach) - tilt(lies, outward)); upward.axis.applyQuaternion(turned);
  }

  // When what it hangs from turns round its own axis the belt takes all of it round, and no flap is left behind. One by one, in a kick that turns the hips by 77
  // degrees in three ticks, their ends stayed where they were and the whole skirt stood out flat.
  const before = new Quaternion(), upright = vector(), lean = new Quaternion();
  function turnBelt() {
    parent.getWorldQuaternion(turned).multiply(unstood); spin.copy(turned).multiply(before.invert()); before.copy(turned);
    upright.copy(Y).applyQuaternion(turned); const about = spin.x * upright.x + spin.y * upright.y + spin.z * upright.z;
    spin.set(upright.x * about, upright.y * about, upright.z * about, spin.w).normalize();
    place.multiplyMatrices(parent.matrixWorld, level); back.copy(place).invert(); centre.setFromMatrixPosition(place);
  }
  // Where the flaps fall with no leg under them: between where the belt takes them and straight down.
  function fall() {
    lean.copy(turned).invert(); upright.copy(Y).applyQuaternion(lean); lean.setFromUnitVectors(Y, upright);
    for (const f of flaps) f.falls.copy(f.hang).applyQuaternion(lean).lerp(f.hang, f.follow).normalize();
  }
  // The second ring hangs where the first one has left its ends, and there is so much cloth between two flaps as there is from the end of one to the end of the other.
  function follow() {
    for (const f of flaps) f.at.setFromMatrixPosition(bones[f.id].matrixWorld).applyMatrix4(back);
    flaps.forEach((f, i) => { if (f.seam) { const next = flaps[(i + 1) % n]; f.seam.span.subVectors(next.at, f.at).addScaledVector(next.falls, next.long).addScaledVector(f.falls, -f.long); } });
  }
  function placeTrunk() {
    const { matrixWorld } = bones[trunk.id], { base, top } = measured.trunk;
    trunk.base.copy(base).applyMatrix4(matrixWorld).applyMatrix4(back); trunk.line.addVectors(base, top).applyMatrix4(matrixWorld).applyMatrix4(back).sub(trunk.base).normalize();
    trunk.toSkin.copy(matrixWorld).invert().multiply(place).premultiply(fromBase);
  }

  return {
    flaps, belt: { place, back, turned, centre, spin },
    // Where every flap lies in this pose, and what stops it. The trunk is where the springs left it in this tick.
    // `floor`: how high it is, `k`: the size of the model there.
    tell(floor, k) {
      if (!above) { turnBelt(); placeTrunk(); } fall(); if (above) follow();
      for (const t of limbs) lift(t);
      for (let i = 0; i < n; i++) put(flaps[i], i, floor, k);
    },
    // what the belt does to the end of a flap and to its speed, when it turns
    carry(end, speed) { end.sub(centre).applyQuaternion(spin).add(centre); speed.applyQuaternion(spin); },
    // a flap that points to `end`, no farther than what stops it; one that folds on the floor, to the side it folds to
    hold(f, end) {
      if (f.folded) { const { x, z } = f.rest, s = Math.sqrt(Math.max(0, 1 - end.y * end.y) / (x * x + z * z || 1)); end.set(x * s, end.y, z * s); }
      for (const { axis, free } of f.stops) { if (free === Infinity) continue; const deep = angleTo(axis, end, f.rest) - free; if (deep > 0) end.applyAxisAngle(axis, deep); }
    },
  };
}
