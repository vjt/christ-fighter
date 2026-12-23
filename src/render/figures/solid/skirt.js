import { clothRound, lowest, placeOf, surfaceOf } from './mesh.js';
import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.js';

// A skirt: flaps that hang one beside the other from a belt, with cloth from each to the next (a `ring` in models/). No bar pushes it, as it does the rest of what hangs. A lifted
// thigh tells the cloth over it where to lie: on the thigh, from the belt as far as the knee, and where the belt itself is in the thigh, how far that goes
// out; but under the trunk, that leans over it, and not in it. From the sides of the thigh on it fades: of two neighbours the farther one stays behind by
// as much as the cloth between them, with all its folds, lets it. Over a cut nothing is handed on. A leg that does not lift a flap keeps it on the side on
// which it hangs at rest: out of the leg there is where it is told to lie, and there the leg stops it when it swings. All of it comes from the pose alone:
// when the pose is still, so is what is told. How a flap swings round that is in springs.js.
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
  const flaps = rods.map(({ id, axis, long, reach, follow }, i) => {
    const home = hangs[i].clone().sub(middle), stood = bones[id].getWorldQuaternion(new Quaternion()), hang = axis.clone().applyQuaternion(stood);
    return { id, stood, bends: !!below, home, hang, end: home.clone().addScaledVector(hang, long), long, reach: long * reach, follow };
  });
  const start = bearing(flaps[0].home), sense = wholeTurn(bearing(flaps[1].home) - start) < Math.PI ? 1 : -1, clothBetween = clothRound(model, ids, middle);
  for (const f of flaps) f.place = wholeTurn(sense * (bearing(f.home) - start));
  // How much of it hangs before the trunk, and not before the legs.
  const end = above ? 0 : lowest(model, chain.clear.map(([a]) => a)); for (const f of flaps) f.held = above ? 0 : between(0, (f.home.y + middle.y - end) / f.reach, 1);
  flaps.forEach((f, i) => {
    const next = flaps[(i + 1) % n], cut = above ? !above.flaps[i].seam : (chain.cuts || []).some((two) => two.includes(f.id) && two.includes(next.id));
    f.gap = (i < n - 1 ? next.place : FULL) - f.place;
    // the cloth to the next one: from end to end, and how wide it is with its folds; null: it is cut
    f.seam = cut ? null : { span: next.end.clone().sub(f.end), wide: Math.max(f.end.distanceTo(next.end), clothBetween(f.end, next.end)) };
  });
  // How far round the belt its cloth goes from it, toward the one before it and toward the next: half way, or, over a cut, as far as there is any of its own.
  flaps.forEach((f, i) => {
    const own = points[f.id].filter(([, w]) => w > 0.5).map(([p]) => halfTurn(sense * (bearing(bones[f.id].localToWorld(p.clone()).sub(middle)) - start) - f.place)), before = flaps[(i + n - 1) % n];
    f.wide = [before.seam ? before.gap / 2 : Math.max(0, ...own.map((x) => -x)), f.seam ? f.gap / 2 : Math.max(0, ...own)];
  });
  // For each leg: the side of it on which each flap hangs, and how deep that one is in it there, half way down and at its end.
  const limbs = chain.clear.map(([a, b]) => {
    const t = { ...measureLimb(bones, points, a, b, middle), next: below && below.clear.find(([c]) => c === b)[1] }, toSkin = bones[a].matrixWorld.clone().invert().multiply(new Matrix4().makeTranslation(middle));
    const sides = flaps.map((f) => { const side = f.home.clone().sub(t.home).setY(0); return side.addScaledVector(t.rest, -side.dot(t.rest)).normalize(); });
    return { ...t, sides, atRest: toSkin, deep: flaps.map((f, i) => HALVES.map((h) => Math.max(0, outOf(t, f.home.clone().addScaledVector(f.hang, h * f.long).sub(t.home), t.home, t.rest, sides[i], toSkin)))) };
  });
  return {
    from, origin: middle, stood: parent.getWorldQuaternion(new Quaternion()), middle: middle.clone().sub(placeOf(parent)), start, sense, belt: flaps.reduce((sum, f) => sum + Math.hypot(f.home.x, f.home.z), 0) / n, flaps,
    trunk: above ? null : measureTrunk(bones, points, body, middle, Math.max(...flaps.map((f) => f.reach))),
    limbs,
  };
}
// How far `p`, seen from the hip, has to go toward `side` to be out of the limb `t`, that goes from `base` along `line` and has round ends. Below 0 there is so much room, -Infinity: it goes past it.
// `toSkin`: from there to the place of its bone. A flap stays on the side of a leg on which it hangs at rest, however deep it is in it, so there is always one way out.
const HALVES = [0.5, 1], spot = new Vector3();
function outOf(t, p, base, line, side, toSkin) {
  const s = p.dot(line), a = p.dot(side), past = Math.max(-s, 0, s - t.long), beside = Math.max(0, p.lengthSq() - s * s - a * a) + past * past; if (beside >= t.skin.most * t.skin.most) return -Infinity;
  const thick = t.skin(spot.copy(line).multiplyScalar(between(0, s, t.long)).add(side).add(base).applyMatrix4(toSkin)); if (beside >= thick * thick) return -Infinity;
  const open = Math.sqrt(thick * thick - beside); return open - (a > 0 ? a : (a * open) / Math.sqrt(thick * thick - past * past));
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
  // hangs before, `upward` the trunk over it, and each leg, on the side on which it hangs of it: it swings round `axis` as far as `free` from where it lies. `stands`: how its bone stands there.
  const flaps = measured.flaps.map((f) => {
    const [inward, upward, ...under] = [null, null, ...measured.limbs].map(() => ({ axis: vector(), free: 0 }));
    return { ...f, at: f.home.clone(), seam: f.seam && { ...f.seam, span: f.seam.span.clone() }, falls: vector(), fell: new Quaternion(), rest: vector(), stands: new Quaternion(), inward, upward, under, stops: above ? under : [inward, upward, ...under] };
  });
  // A limb: from `base` along `line`, and seen from where the cloth lies on it: `face` toward the cloth, `side` across.
  const limb = () => ({ base: vector(), line: vector(), face: vector(), side: vector(), toSkin: new Matrix4(), way: vector(), angle: 0 }); // `way`: its `face`, in the place of its bone
  // For each thigh: it is lifted `toward` there, round `axis`, `still`: how far at rest; the belt goes over its hip `across` from its middle, which is at `ahead`
  // for one that goes there. And by flap: `lift`, how far that flap goes up if it gets all of it, `top`, how high it may lie, `out`, how far the belt goes out
  // there, `gone`, how far that takes its end; and `share`, how much of it the flap gets. `bears`: the thigh is under the cloth of that flap itself, not only under that of its neighbours. `swung`: how the leg has turned from rest, `ways`: which way is out of it for each flap, `free`: how much room there is.
  const limbs = measured.limbs.map((t) => ({
    ...t, ...limb(), toward: vector(), axis: vector(), stoodFace: vector(), stoodWay: vector(), still: 0, across: 0, ahead: 0, lift: numbers(), top: numbers(), bears: new Uint8Array(n), share: numbers(), slid: vectors(), out: vectors(), gone: vectors(), swung: new Quaternion(), ways: vectors(), free: numbers(),
  }));
  const trunk = above ? null : { ...measured.trunk, ...limb() }, fromBase = trunk && new Matrix4().makeTranslation(measured.trunk.base.clone().negate()); // it is seen from under it: its face is its front
  const { place, back, turned, centre, spin } = above ? above.belt : { place: new Matrix4(), back: new Matrix4(), turned: new Quaternion(), centre: vector(), spin: new Quaternion() }, unstood = measured.stood.clone().invert();
  const level = new Matrix4().makeRotationFromQuaternion(unstood).multiply(new Matrix4().makeTranslation(measured.middle)); // from the place of the belt to that of its bone

  // the flap before the angle `x`, and how much of the way to the next one that is
  const flapAt = (x) => { const angle = wholeTurn(x); let i = n - 1; while (flaps[i].place > angle) i--; return i; };
  const partOf = (x, i) => (wholeTurn(x) - flaps[i].place) / flaps[i].gap;
  const angleAt = (t, x) => t.ahead + Math.asin(between(-1, x / belt, 1)); // where the belt is `x` to the side of its middle, seen the way the thigh goes

  // How far a limb goes toward the cloth, `s` along it and `x` to its side: there and not beside it, a limb is not round.
  const point = vector(), look = (l) => l.way.copy(l.face).transformDirection(l.toSkin);
  const height = (l, s, x) => l.skin.over(point.copy(l.base).addScaledVector(l.line, s).addScaledVector(l.side, x).applyMatrix4(l.toSkin), l.way);
  // How far the place `p` of the cloth, seen from the hip, is under that at rest: in the limb, or behind it.
  const under = (t, p) => Math.max(0, t.skin.over(point.copy(p).add(t.home).applyMatrix4(t.atRest), t.stoodWay) - p.dot(t.stoodFace));

  // The trunk seen in the plane that goes up from straight down through `toward`; `side` is across it.
  function seeTrunk(toward, side) {
    trunk.face.crossVectors(side, trunk.line).normalize(); if (trunk.face.dot(toward) < 0) trunk.face.negate();
    trunk.side.crossVectors(trunk.face, trunk.line); trunk.angle = wholeTurn(tilt(trunk.line, toward)); look(trunk);
  }
  // How far up in that plane the cloth goes that hangs from `hinge`, before it is in the trunk over it: asked at its middle and at its
  // end, as far to the side as it hangs. The cloth spreads from there, and what is nearest to the middle of the trunk meets it first.
  const away = vector();
  function roof(hinge, reach) {
    away.subVectors(hinge, trunk.base); const first = away.dot(trunk.line), high = away.dot(trunk.face), x = away.dot(trunk.side);
    let low = Infinity; for (let s = reach / 2; s <= reach; s += reach / 2) low = Math.min(low, trunk.angle - Math.atan2(height(trunk, first + s, x) - high, s));
    return low;
  }

  // The cloth that hangs from the belt at the angle `x`, over a thigh, asked for the flap `f`: `laid.up`, how far up that flap lies for it, asked at the middle
  // and at the end of the cloth, `laid.hinge`, where what turns it hangs, `laid.out`, how far the belt goes out there, `laid.clear`, how far over the thigh it
  // is then. As it is at rest nothing pushes it: a place of the cloth that is under the skin there, in the thigh or behind it, may be as far under it wherever
  // the thigh goes. Between two flaps the cloth goes with both. Beside a cut it is all of `f`, and `aside` from it, as a stiff piece: it is turned round the
  // joint of that flap, not round its own place on the belt.
  const hinge = vector(), hang = vector(), home = vector(), cloth = vector(), down = vector(), aside = vector(), laid = { hinge: vector(), up: 0, out: 0, clear: 0 };
  function lay(t, x, f) {
    const i = flapAt(x), part = partOf(x, i), a = flaps[i], b = flaps[(i + 1) % n], own = !a.seam && (f === a || f === b); laid.up = -Infinity; laid.out = laid.clear = 0;
    home.lerpVectors(a.home, b.home, part); aside.set(0, 0, 0);
    if (own) { aside.copy(home).sub(f.home); laid.hinge.copy(f.at); hang.copy(f.hang); down.copy(f.falls); }
    else { laid.hinge.lerpVectors(a.at, b.at, part); hang.lerpVectors(a.hang, b.hang, part); down.lerpVectors(a.falls, b.falls, part); }
    // now; the belt gives way to a thigh, the knee of the cloth is where it is
    home.sub(t.home); cloth.copy(laid.hinge).sub(t.base).add(aside); let from = along(cloth.dot(t.toward), cloth.y, t.angle), bare = over(cloth.dot(t.toward), cloth.y, t.angle);
    const reach = Math.min(own ? f.reach : a.reach + (b.reach - a.reach) * part, t.long - from); if (reach <= 0) return; // the belt is past the knee
    const skin = height(t, Math.max(0, from), cloth.dot(t.side)) - under(t, home), pushed = above ? bare : Math.max(bare, skin);
    laid.out = pushed - bare; laid.clear = Math.max(0, pushed - skin);
    // Seen from the joint, how far the thigh lifts a place of the cloth from where it is with no leg under it: so far the flap goes up. `far`: how far from the joint that place is.
    // `before`: so much farther up than that place the flap is. A piece of its own goes with it as it fell. Of the cloth between two it is as at rest, however far each of them has fallen: on the thigh they lie side by side again.
    if (own) aside.applyQuaternion(f.fell); hinge.copy(laid.hinge).sub(t.base); from = along(hinge.dot(t.toward), hinge.y, t.angle); bare = over(hinge.dot(t.toward), hinge.y, t.angle);
    for (let s = reach / 2; s <= reach; s += reach / 2) {
      const deep = under(t, cloth.copy(home).addScaledVector(hang, s)); cloth.copy(aside).addScaledVector(down, s);
      const before = own ? tilt(f.falls, t.toward) - tilt(cloth, t.toward) : tilt(f.hang, t.toward) - tilt(hang, t.toward);
      const ahead = cloth.dot(t.toward), far = Math.sqrt(ahead * ahead + cloth.y * cloth.y), skin = height(t, from + far, hinge.dot(t.side) + cloth.dot(t.side)) - deep;
      laid.up = Math.max(laid.up, t.angle + Math.atan2(skin - bare - laid.out, far) + before);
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
  function find(t) { t.base.setFromMatrixPosition(bones[t.id].matrixWorld).applyMatrix4(back); t.line.setFromMatrixPosition(bones[t.knee].matrixWorld).applyMatrix4(back).sub(t.base).normalize(); }
  function lift(t) {
    const { toward } = t; t.share.fill(0); t.bears.fill(0); t.axis.set(0, 0, 0);
    t.swung.setFromUnitVectors(t.rest, t.line); t.toSkin.copy(bones[t.id].matrixWorld).invert().multiply(place);
    toward.copy(t.line).setY(0); if (!toward.lengthSq()) return; // straight down
    toward.normalize(); t.axis.set(-toward.z, 0, toward.x); t.side.copy(t.axis).multiplyScalar(-sense);
    t.angle = tilt(t.line, toward); t.still = Math.max(0, tilt(t.rest, toward)); t.face.copy(toward).multiplyScalar(Math.cos(t.angle)).setY(Math.sin(t.angle)); look(t);
    t.stoodFace.copy(toward).addScaledVector(t.rest, -toward.dot(t.rest)).normalize(); t.stoodWay.copy(t.stoodFace).transformDirection(t.atRest);
    t.across = t.base.dot(t.side); t.ahead = sense * (bearing(toward) - start);
    // Cloth that goes on beside the thigh is asked where it leaves it, half way round its side: farther out the skin goes straight down, and the least step to the side would be a long way.
    const off = t.half * Math.SQRT1_2; if (trunk) seeTrunk(toward, t.side); const middle = angleAt(t, t.across), low = angleAt(t, t.across - off) - middle, high = angleAt(t, t.across + off) - middle;
    for (let c = 0; c < n; c++) give(t, c, middle, low, high);
    handOn(t, middle, 1); handOn(t, middle, -1);
  }
  // One flap, if it got all of the thigh, that is under the belt from `low` to `high` beside `middle`.
  function give(t, c, middle, low, high) {
    // It takes it from where its cloth begins on the side of the middle of the thigh.
    const f = flaps[c], d = halfTurn(f.place - middle), begins = Math.sign(d) * Math.max(0, Math.abs(d) - f.wide[d > 0 ? 0 : 1]), asked = between(low, begins, high), out = t.out[c];
    lay(t, middle + asked, f); t.bears[c] = asked === begins ? 1 : 0;
    // As far as the trunk over it lets it: the belt slides along the trunk, not into it, and the flap does not go up into it.
    const steep = t.angle + Math.PI / 2, slope = trunk ? Math.min(steep, roof(laid.hinge, f.reach)) : steep;
    out.copy(t.toward).multiplyScalar(Math.sin(slope)).setY(-Math.cos(slope)).multiplyScalar(laid.out * Math.max(0, Math.cos(steep - slope)));
    laid.hinge.add(out); t.top[c] = trunk ? Math.min(laid.up, roof(laid.hinge, f.reach)) : laid.up; t.lift[c] = Math.max(0, t.top[c] - tilt(f.falls, t.toward));
    lies.copy(f.falls).applyAxisAngle(t.axis, t.lift[c]); if (f.bends) sink(t, f, c, laid.hinge);
    t.gone[c].copy(lies).sub(f.falls).multiplyScalar(f.long).add(out).add(t.slid[c]);
  }

  // Where the skirt bends once more the cloth goes round the knee, half way between where it lies on the thigh and where it hangs or lies on the shin. What of the flap `f` would go past that, hung at `hinge` as
  // it `lies`, is slack: cloth is limp, so it sinks from the belt straight down on the thigh, as far as there is any, and goes from there to the knee. What is left of it stays in the lap. `t.slid`: so far its
  // hinge is from the belt then.
  const end = vector(), knee = vector(), shin = vector();
  function sink(t, f, c, hinge) {
    end.copy(f.home).addScaledVector(f.hang, f.long).sub(t.home); const rest = along(end.dot(t.toward), end.y, t.still), slid = t.slid[c].set(0, 0, 0);
    knee.setFromMatrixPosition(bones[t.knee].matrixWorld).applyMatrix4(back); shin.setFromMatrixPosition(bones[t.next].matrixWorld).applyMatrix4(back).sub(knee); knee.sub(t.base);
    const up = tilt(lies, t.toward), low = between(0, tilt(shin, t.toward), up), thickness = height(t, t.long, 0), out = (thickness * (1 + 1 / Math.cos((up - low) / 2))) / 2; // between the knee and the corner of two straight pieces that touch it: the cloth bends by degrees
    knee.addScaledVector(t.toward, out * Math.cos((up + low) / 2)).y += out * Math.sin((up + low) / 2);
    end.copy(hinge).addScaledVector(lies, f.long).sub(t.base);
    const past = along(end.dot(t.toward), end.y, t.angle) - Math.max(rest, along(knee.dot(t.toward), knee.y, t.angle)); if (past <= 0) return;
    // from the belt to where it goes round the knee: back the way it lies, and as there is more slack down to the knee itself
    slid.copy(lies).multiplyScalar(f.long - past); end.copy(hinge).add(slid).sub(t.base);
    slid.addScaledVector(t.face, (over(knee.dot(t.toward), knee.y, t.angle) - over(end.dot(t.toward), end.y, t.angle)) * Math.min(1, past / thickness)); const straight = slid.length(); end.copy(slid);
    end.y += Math.min(Math.max(0, f.long * f.long - straight * straight) / (2 * (f.long + end.y)), laid.clear / Math.sin(t.angle));
    const more = tilt(end, t.toward) - tilt(lies, t.toward); t.top[c] += more; t.lift[c] = Math.max(0, t.lift[c] + more);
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

  // the turn that brings `a` to where `b` is, round an axis that lies level in the belt
  function levelTurn(a, b, out) {
    one.subVectors(b, a).cross(Y).negate(); if (!one.lengthSq()) return out.identity(); one.normalize();
    return out.setFromAxisAngle(one, angleTo(one, a, b));
  }

  // One flap: what it gets from both limbs, and what stops it.
  const first = vector(), moved = new Quaternion(), hung = vector(), told = vector(), slide = vector(), outward = vector(), facing = vector();
  function put(f, i, floor, k) {
    none(); for (const t of limbs) count(t.axis, t.lift[i] * t.share[i]);
    const by = told.addVectors(plus, minus).length(); told.normalize();
    lies.copy(f.falls).applyAxisAngle(told, by); first.copy(lies).applyQuaternion(turned); if (!above) hangFrom(f, i, by); else slide.copy(f.at);
    beside(f, i); f.rest.copy(lies).applyQuaternion(turned);
    if (above || f.bends) foldOnFloor(f, floor, k);
    // Its cloth goes with what lifts it, as if it were a piece of it: it falls as the belt leans, the thigh takes it up, and from there it goes aside the shortest way. Turned the shortest way from where it hung, it stood on its edge.
    if (!above) f.stands.setFromAxisAngle(told, by).multiply(f.fell).premultiply(turned).multiply(f.stood).premultiply(moved.setFromUnitVectors(first, f.rest));
    // Each leg stops it, on the side on which it hangs of it, as far from where it lies as there is room.
    for (let j = 0; j < limbs.length; j++) {
      const t = limbs[j], stop = f.under[j]; stop.axis.crossVectors(lies, t.ways[i]); const turns = stop.axis.length();
      stop.free = turns && t.free[i] < Infinity ? Math.atan(Math.max(0, t.free[i])) / turns : Infinity; stop.axis.normalize().applyQuaternion(turned);
      // But one that is under its cloth stops it where that lies on it: a cloth wider than its line meets the thigh before the line does.
      const room = t.bears[i] ? Math.max(0, told.dot(t.axis) * by - t.top[i] + tilt(f.falls, t.toward)) : Infinity; if (room < stop.free) { stop.free = room; stop.axis.copy(t.axis).applyQuaternion(turned); }
    }
  }

  // `low`, that points under the height `y`, turned toward `high`, that points over it, until it is there.
  function sinkTo(low, high, y) {
    aside.copy(high).addScaledVector(low, -high.dot(low)).normalize(); const most = Math.hypot(low.y, aside.y), angle = Math.atan2(aside.y, low.y) - Math.acos(between(-1, y / most, 1));
    low.multiplyScalar(Math.cos(angle)).addScaledVector(aside, Math.sin(angle));
  }

  // A leg it hangs beside and that does not lift it, as the back of a thigh that the other one pulls it against, pushes it out on the side on which it hangs at rest; but as far as it was in it there it stays.
  const push = vector();
  function beside(f, i) {
    push.set(0, 0, 0);
    for (const t of limbs) {
      const way = t.ways[i].copy(t.sides[i]).applyQuaternion(t.swung); let most = -Infinity;
      for (let h = 0; h < 2; h++) { const s = HALVES[h] * f.long; most = Math.max(most, (outOf(t, down.copy(slide).addScaledVector(lies, s).sub(t.base), t.base, t.line, way, t.toSkin) - t.deep[i][h]) / s); }
      t.free[i] = -most; if (most > 0) push.addScaledVector(way, most * (1 - t.share[i]));
    }
    lies.add(push).normalize();
  }

  // How far that is from both thighs: the nearer one is to it, and the more that one lifts it, the more its knee says.
  function slack(f, i) {
    let all = 0, most = 0; one.set(0, 0, 0);
    for (const t of limbs) { const d = facing.subVectors(f.home, t.base).dot(t.side), w = (t.share[i] * t.lift[i]) / (t.half * t.half + d * d); one.addScaledVector(t.slid[i], w); all += w; most = Math.max(most, t.share[i]); }
    return one.multiplyScalar(all && most / all);
  }
  // Limp cloth that is longer than the way to the floor. Held by the belt over the floor, as when he lies there, it sinks from there and no farther than the floor. Else the upper part goes aside as it hangs, until its
  // knee is on the floor, and the lower one lies there in a heap: the hem stays under him and the fold goes out over it.
  // As much of it as the belt holds over the floor goes the way it hangs, and only the rest under him: so it does not jump from the one to the other when he lies and the belt has it just at the floor.
  const taken = vector();
  function foldOnFloor(f, floor, k) {
    const high = Math.max(0, facing.copy(above ? f.at : slide).applyMatrix4(place).y - floor) / (k * f.reach); if (high >= -f.rest.y) return;
    taken.copy(f.hang).applyQuaternion(turned); if (taken.y > -high) { sinkTo(f.rest, taken, -high); return; } if (!above) return;
    outward.copy(f.home).setY(0).applyQuaternion(turned).setY(0).normalize(); f.rest.copy(taken).multiplyScalar(high).addScaledVector(outward, taken.y + high).setY(0).normalize().multiplyScalar(Math.sqrt(1 - high * high)).setY(-high);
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
  // Where the flaps fall with no leg under them: between where the belt takes them and straight down. Inward only what hangs lower than the trunk falls, the rest of it stays before that as it hung at rest: the flap is one piece, so it goes in by so much of the way.
  // Behind a thigh that goes forward there is room, and before one that goes back: where both have gone away from it, it goes after them.
  // What the trunk stops lies on it, and does not slide off to the side of it either: the more it presses, the less it slides.
  function fall() {
    lean.copy(turned).invert(); upright.copy(Y).applyQuaternion(lean); lean.setFromUnitVectors(Y, upright);
    for (const f of flaps) { f.falls.copy(f.hang).applyQuaternion(lean).lerp(f.hang, f.follow).normalize(); if (f.held) stopFall(f); if (!above) levelTurn(f.hang, f.falls, f.fell); }
  }
  function stopFall(f) {
    one.set(-f.home.z, 0, f.home.x).normalize(); const into = angleTo(one, f.falls, f.hang); if (into <= 0) return;
    outward.copy(f.home).setY(0).normalize(); let room = Infinity; for (const t of limbs) room = Math.min(room, tilt(t.rest, outward) - tilt(t.line, outward));
    const stop = Math.max(0, into * f.held - Math.max(0, room)), press = Math.max(0, f.falls.dot(aside.crossVectors(f.hang, one)));
    aside.crossVectors(f.falls, f.hang).normalize(); f.falls.applyAxisAngle(aside, (f.falls.angleTo(f.hang) * press * stop) / into);
    f.falls.applyAxisAngle(one, Math.max(0, angleTo(one, f.falls, f.hang) - into + stop));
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
      if (!above) { turnBelt(); placeTrunk(); } for (const t of limbs) find(t);
      fall(); if (above) follow();
      for (const t of limbs) lift(t);
      for (let i = 0; i < n; i++) put(flaps[i], i, floor, k);
    },
    // what the belt does to the end of a flap and to its speed, when it turns
    carry(end, speed) { end.sub(centre).applyQuaternion(spin).add(centre); speed.applyQuaternion(spin); },
    // How the bone of a flap of the first ring stands when it points to `way`. One of the second ring goes with the flap it hangs from, as any rod.
    turn: above ? null : (f, way, out) => out.setFromUnitVectors(f.rest, way).multiply(f.stands),
    // a flap that points to `end`, no farther than what stops it
    hold(f, end) {
      for (const { axis, free } of f.stops) { if (free === Infinity) continue; const deep = angleTo(axis, end, f.rest) - free; if (deep > 0) end.applyAxisAngle(axis, deep); }
    },
  };
}
