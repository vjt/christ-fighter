import { createHead } from './head.js';
import { followers, mean, named, placeOf, surfaceOf, thickness, trunkOf } from './mesh.js';
import { least, valley } from './search.js';
import { createSerpent, measureTail } from './serpent.js';
import { Group, Matrix4, Quaternion, Vector3 } from '../../../vendor/three.js';
import { HUMANOID } from '../../../data/rigs/humanoid.js';
import { soleOf } from '../../rig.js';

// Moves the 3D model with the poses of the game (docs/model.md). The game gives the bones of a fighter as segments on a
// plane, and how far the shoulders and the hips are turned to the camera: 1 chest to it, 0 side on, that is, the cosine of the angle.
// Here x is the right of the screen, y up, z toward the camera.
//
// Who faces left is not a mirror image. The game draws a mirror; here it is the same man turned round, so the near arm of
// the pose is his right one when he faces right and his left one when he faces left. A turn goes from one to the other in TURN ticks,
// with the chest passing before the camera, and a blow cuts it.
const HIPS = 100;     // how high the hips are in the game, in rig units
const BEND = 0.4;     // how much of the lean of the back is in the hips
const LOOK = 45;      // degrees: how far the face is turned from the camera to the opponent
const STRAIGHT = 0.999; // of the length of a limb
const TURN = 8;       // ticks
const OUT = 0.6;      // how much an arm that is stretched comes to the plane where the two fight
const AROUND = 1.9;   // radians: how far an elbow may go out of the plane of the pose, to get round the belly
const STEPS = 5;      // in so many it gets out of it: each leaves half of what it could free going straight out
const CUFF = 0.8;     // of the forearm: from here on it is cuff
const HANGS = 0.35;   // radians: how far out the elbows are in guard
const STRIKE = 3;     // ticks from the guard to where the game says: less than the start-up of the quickest blow
const SPREAD = 0.97;  // of the length of his arms: on the cross they are nearly straight, and he hangs from them a little
const NAILED = 7;     // ticks from his own hand to the beam, as motion.js takes for the pose
const ARM = HUMANOID.bones.filter((b) => /^armF/.test(b.id)).reduce((sum, b) => sum + b.len, 0); // how long an arm of the game is
// How he holds his arms, a name in the `holds` of his file: in guard, when he blocks, when he is hit. null: a blow, the hands are where the game says.
export const guardOf = (action) => (['idle', 'walkF', 'walkB', 'crouch'].includes(action) ? 'guard' : action === 'blockstun' ? 'cover' : action === 'hitstun' ? 'hurt' : null);
// In Croce: how many hands are on the beam. The first is the one toward who has the hammer.
export const nailsOf = (action) => ({ nail1: 1, nail2: 2, crucified: 2 })[action] ?? 0;
export const FREE = new Set(['idle', 'walkF', 'walkB', 'crouch', 'jumpsquat', 'jump']); // nothing cuts what he is doing: he turns round by degrees
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export const HOME = new Vector3(0.62, -0.75, 0.25).normalize(); // from the trunk, where his left arm hangs when its turn is counted: a way from which twister() keeps the skin of every arm under 120 degrees in every move, and with others round it that do (tools/ways-home.mjs). A model may have another one of its own, `home` in its file
export const TWIN = (id) => id.replace(/^(arm|hand|leg|foot|toe|clog)([FB])/, (_, what, s) => what + (s === 'F' ? 'B' : 'F'));

const LIMBS = ['F', 'B'].flatMap((s) => [
  { kind: 'arm', upper: `arm${s}_u`, lower: `arm${s}_l`, end: `hand${s}`, from: 'torso', fold: -1 },
  { kind: 'leg', upper: `leg${s}_u`, lower: `leg${s}_l`, end: `foot${s}`, from: 'hips', fold: 1 },
]);

// The rotation that takes the way a bone points and its front from the rest pose to `way` and `front`.
const basis = (way, front) => {
  const f = front.clone().addScaledVector(way, -front.dot(way)).normalize();
  return new Matrix4().makeBasis(new Vector3().crossVectors(way, f), way, f);
};
// How far under the ankle a point of the foot is, [behind, under] in the rest pose, when the toes are `up` by so much.
const under = ([back, down], up) => down * Math.cos(up) + back * Math.sin(up);
const rotation = (rest, way, front) => new Quaternion().setFromRotationMatrix(basis(way, front).multiply(rest.clone().transpose()));

// For its elbow to fold where it has to, an upper arm turns round its own line, in some moves by more than half a turn. Skin that takes all of that at the shoulder is wrung there, so a model
// may have two bones that take less of it (docs/model.md). They hang from the upper arm, at its joint, and turn back round its line: `twistF_1` takes none of the turn, `twistF_2` half of it.
// No turn is what the arm has that swings, the short way, from rest to `home` and from there to where it points: the first bone is there. Halfway from it to the arm there are two places, one on each
// side of the arm. The second bone takes the one on the short way, which wrings the skin less, unless it moved farther to get there than its two neighbours together: the skin would jump, and it stays on
// its side. So an arm that goes on turning, past half a turn, keeps the skin where it is, and one that a hit or a throw takes elsewhere in one tick takes it along.
// `line`: the arm's own line, `rest`: where it hangs, `trunk`: from the stage to the trunk, `way`: HOME, or another one to try (tools/ways-home.mjs). Asked in every tick, it says where the first bone is and how far the arm turns from there.
export function twister(s, line, rest, trunk, way = HOME) {
  const home = new Vector3(s === 'F' ? -way.x : way.x, way.y, way.z).applyQuaternion(trunk), swung = new Quaternion().setFromUnitVectors(line.clone().applyQuaternion(rest), home).multiply(rest), over = new Quaternion().setFromAxisAngle(line, Math.PI);
  const first = new Quaternion(), second = new Quaternion(), other = new Quaternion(), aim = new Vector3(), was = [0, 1, 2].map(() => rest.clone()), moved = (q, i) => q.angleTo(was[i]), part = { first, turn: 0 };
  return (arm) => {
    first.setFromUnitVectors(home, aim.copy(line).applyQuaternion(arm)).multiply(swung);
    const { x, y, z, w } = second.copy(first).invert().multiply(arm);
    let turn = 2 * Math.atan((x * line.x + y * line.y + z * line.z) / w); second.setFromAxisAngle(line, turn / 2).premultiply(first); other.multiplyQuaternions(second, over);
    if (moved(second, 1) > Math.max(moved(first, 0) + moved(arm, 2), moved(other, 1))) { turn -= 2 * Math.PI * Math.sign(turn); second.copy(other); }
    [first, second, arm].forEach((q, i) => was[i].copy(q)); part.turn = turn; return part;
  };
}

// What a puppet reads from the mesh. It belongs to the model: once for each file, however many are made of it (scene.js, readModel). `model`: in its rest pose.
// `body` and `skin` are tables, of the trunk and of the skin of the head, and both fighters of one model ask the same two: they hand back numbers, to be read before the next one asks.
export function measurePuppet(model, look) {
  model.updateMatrixWorld(true);
  const points = followers(model), bones = named(model), chains = Object.values(look.chains), solid = (id) => (points[id] || []).filter(([, w]) => w > 0.5).map(([p]) => p.clone().applyMatrix4(bones[id].matrixWorld)), feet = {}, fists = {}, thick = {};
  // A foot is turned by its sole and not by its bone, which goes down to the ball more or less steeply: `down` and `long` are from the ankle to the ball,
  // `tip` is how far the toes go past it (0: the file does not say), `heel` the points it stands on while its toes are up: [how far behind the ankle, how far under it].
  for (const s of ['F', 'B']) {
    const hand = points[`hand${s}`]; fists[`hand${s}`] = new Vector3(mean(hand, (p) => p.x), mean(hand, (p) => p.y), mean(hand, (p) => p.z)); // the middle of each hand, in its bone
    if (!bones[`foot${s}`]) continue; // who has a tail
    const foot = `foot${s}`, toe = `toe${s}`, ankle = placeOf(bones[foot]), toBall = placeOf(bones[toe]).sub(ankle), sole = toBall.clone().setY(0).normalize(), turn = bones[toe].matrixWorld.clone().setPosition(0, 0, 0);
    const own = solid(foot).map((p) => { p.sub(ankle); return [-p.dot(sole), -p.y]; });
    const heel = [...new Set(Array.from({ length: 91 }, (_, d) => (d * Math.PI) / 180).map((up) => own.reduce((m, q) => (under(q, up) > under(m, up) ? q : m), own[0])))].filter(Boolean);
    feet[foot] = { toe, sole, heel, down: -toBall.y, long: toBall.dot(sole), tip: (points[toe] || []).reduce((m, [p]) => Math.max(m, p.clone().applyMatrix4(turn).dot(sole)), 0) };
  }
  // The trunk goes up as far as its own flesh does: over the shoulders of an ox that is higher than the joint of his neck.
  const top = Math.max(...solid('torso').map((p) => p.y));
  const body = trunkOf(points, bones, ['hips', 'torso', ...chains.filter((c) => c.body).flatMap((c) => c.bones)], placeOf(bones.hips), placeOf(bones.head).setY(top));
  const { position: hand } = bones.handF, arm = 0.9 * thickness(points.armF_l, hand), fist = 0.9 * Math.max(thickness(points.handF), thickness(points.armF_l.filter(([p]) => p.dot(hand) > CUFF * hand.lengthSq()), hand)); // the cuff is thicker than the fist
  for (const c of chains) if (c.arms) c.bones.forEach((id, i) => { thick[id] = thickness(points[id], bones[c.bones[i + 1]]?.position); });
  const at = Object.fromEntries(Object.entries(bones).map(([id, b]) => [id, placeOf(b)])), tail = look.tail && measureTail(look.tail, at, points, at.hips.y / HIPS);
  return { feet, fists, body, arm, fist, thick, tail, skin: surfaceOf(points.head, bones.head_top.position) };
}

// `model`: the scene of the file, `look`: what is his own (models/). `stands`: the turn of the pose in which he stands: there the model is turned by `look.shown`, the poses
// near that one go along, up to side on, and the others, where the arms need it all, are left as they are. `root` goes on the stage: its position is where the feet are, its scale the size.
export function createPuppet(model, look, stands = 0.8, { feet, fists, body, arm, fist, thick, skin, tail: measured } = measurePuppet(model, look)) {
  const usual = Math.acos(stands), SIDE = Math.PI / 2, SHOWN = (look.shown * Math.PI) / 180, WAIST = (look.waist * Math.PI) / 180, chains = Object.values(look.chains);
  const root = new Group(); root.add(model); root.updateMatrixWorld(true);
  const bones = named(model), at = {}, turned = {};
  for (const [id, b] of Object.entries(bones)) { at[id] = placeOf(b); turned[id] = b.getWorldQuaternion(new Quaternion()); }
  const size = at.hips.y / HIPS; // units of the file for one of the game
  const offset = (id, from) => at[id].clone().sub(at[from]);
  const rest = {}, bone = (id, to) => { rest[id] = basis(offset(to, id).normalize(), Z); };
  for (const id of ['hips', 'torso']) bone(id, 'head');
  bone('head', 'head_top');
  const limbs = LIMBS.filter((l) => bones[l.upper]); // who has a tail has no legs
  for (const { upper, lower, end } of limbs) { bone(upper, lower); bone(lower, end); }
  for (const [foot, { toe, sole }] of Object.entries(feet)) rest[foot] = rest[toe] = basis(sole, Y);
  const tail = measured && createSerpent(measured), tailTurns = new Float64Array(4 * (look.tail?.length ?? 0)), tailFrom = 3 + 2 * limbs.length + 2 * Object.keys(feet).length;
  const order = ['hips', 'torso', 'head', ...limbs.flatMap((l) => [l.upper, l.lower]), ...Object.keys(feet), ...Object.values(feet).map((f) => f.toe), ...(look.tail ?? [])];
  const outer = bones.hips.parent, outerTurn = outer.getWorldQuaternion(new Quaternion()), toOuter = outer.matrixWorld.clone().invert();

  // Where every bone is for this pose: the place of the hips, and the turn of each in its parent.
  function solve(segs, pose, face, apart = 0) {
    const turn = pose.turn;
    const by = Object.fromEntries(segs.map((s) => [s.id, s])), k = size, world = {};
    const flat = (x, y, z = 0) => new Vector3(face * x, y, z); // from the game's way of counting, x toward the opponent
    const way = (s) => flat(s.x2 - s.x1, s.y2 - s.y1).normalize();
    // the front of what stands up, turned from the camera by `yaw`; and of what hangs down, or points ahead: up from there
    const chest = (d, yaw) => new Vector3(face * d.y, -face * d.x, 0).multiplyScalar(Math.sin(yaw)).addScaledVector(Z, Math.cos(yaw));
    const ahead = (d) => new Vector3(-face * d.y, face * d.x, 0);
    const turnOf = (c) => {
      const yaw = Math.acos(Math.max(-1, Math.min(1, c)));
      return yaw >= SIDE ? yaw : yaw <= usual ? (yaw * SHOWN) / usual : SHOWN + ((yaw - usual) * (SIDE - SHOWN)) / (SIDE - usual);
    };

    const spine = way(by.torso), hips = flat(by.torso.x1 * k, by.torso.y1 * k);
    // the hips lean less than the back, but for who lies: he is all along the floor
    const lean = Math.atan2(-spine.x, spine.y), low = lean * (BEND + (1 - BEND) * Math.min(1, (2 * Math.abs(lean)) / Math.PI) ** 2), pelvis = new Vector3(-Math.sin(low), Math.cos(low), 0);
    // who has a tail: it is laid first, and the hips point halfway between the back and its first bone
    if (tail) { tail.lay(pose, face * by.torso.x1, by.torso.y1, face, spine.x, spine.y); pelvis.fromArray(tail.pelvis); }
    // the hips go with the shoulders as far as the feet still get where they are in the pose
    const shoulders = turnOf(turn.arms), still = turnOf(turn.legs), along = Math.max(shoulders - WAIST, Math.min(shoulders + WAIST, still)), turnHips = (x) => { world.hips = rotation(rest.hips, pelvis, chest(pelvis, along + (still - along) * x)); };
    turnHips(least(1, (x) => { turnHips(x); return limbs.every((l) => l.kind === 'arm' || short(l) <= 0); }));
    if (tail) { const q = world.hips.clone().multiply(turned.hips); tail.turn(q.x, q.y, q.z, q.w, tailTurns); }
    world.torso = rotation(rest.torso, spine, chest(spine, shoulders));
    const face3 = way(by.head), nose = chest(face3, (LOOK * Math.PI) / 180); world.head = rotation(rest.head, face3, nose);
    const place = { hips, torso: offset('torso', 'hips').applyQuaternion(world.hips).add(hips) };
    place.head = offset('head', 'torso').applyQuaternion(world.torso).add(place.torso);
    raised.stand(place.head, basis(face3, nose));
    const headed = (p, r) => { const l = p.clone().sub(place.head).applyQuaternion(world.head.clone().multiply(turned.head).invert()), high = l.dot(skull.way); return high > -r && high < skull.high + r && Math.sqrt(l.lengthSq() - high * high) < skull.skin(l) + r; };
    // how much a leg is too short for its foot
    function short({ upper, lower, end }) {
      const [u, w, e] = [upper, lower, end].map((id) => (face > 0 ? id : TWIN(id))), s = offset(u, 'hips').applyQuaternion(world.hips).add(hips);
      return Math.hypot(face * by[lower].x2 * k - s.x, by[lower].y2 * k - s.y) - STRAIGHT * (offset(w, u).length() + offset(e, w).length());
    }
    const unturn = world.torso.clone().invert(), sunk = (p, r) => Math.max(inTrunk(p, unturn, place.torso, r), inBeard(p, r));
    for (const l of limbs) {
      const his = (id) => (face > 0 ? id : TWIN(id)), upper = his(l.upper), lower = his(l.lower), end = his(l.end);
      const s = offset(upper, l.from).applyQuaternion(world[l.from]).add(place[l.from]);
      const a = offset(lower, upper).length(), b = offset(end, lower).length(), goal = by[l.lower];
      const e = flat(goal.x2 * k, goal.y2 * k, s.z);
      const near = l.upper.endsWith('F_u') ? 1 : -1; // of the pose, not of the man
      if (l.kind === 'leg') e.z += near * apart * k;
      if (l.kind === 'arm') {
        const g = by[l.upper], drawn = Math.hypot(goal.x2 - g.x1, goal.y2 - g.y1) / ARM, off = Math.hypot(e.x - s.x, e.y - s.y);
        const back = guard.on * Math.max(0, 1 - (guard.bent * drawn * (a + b)) / off); // of the way to the shoulder
        e.x += (s.x - e.x) * back; e.y += (s.y - e.y) * back - guard.on * guard.lower * k;
        e.z *= 1 - OUT * Math.max(0, Math.min(1, (face * (e.x - s.x)) / (a + b)));
        // as far as the arm still gets there: where the hand is on the screen comes first
        const z = e.z, room = Math.sqrt(Math.max(0, (STRAIGHT * (a + b)) ** 2 - (e.x - s.x) ** 2 - (e.y - s.y) ** 2)) + near * (s.z - z);
        e.z += near * least(Math.max(0, room), (x) => { e.z = z + near * x; const ok = !sunk(e, fist) && !headed(e, fist); e.z = z; return ok; });
        sockets[l.end] = { at: s, long: a + b };
        if (nails[l.end]) e.lerp(flat((l.end === 'handB' ? reach.near : -reach.far) * k, reach.high * k, s.z), nails[l.end]);
      }
      // The elbow is somewhere on a ring round the line from `s` to `e`: so far `along` it, so `wide` from it. `side`: where the plane of the pose has it, `away`: out of that plane, on the side of this arm.
      const line = new Vector3(), side = new Vector3(), away = new Vector3(), longest = STRAIGHT * (a + b); let far, along, wide;
      const ring = () => {
        far = Math.max(Math.abs(a - b) + 1e-4, Math.min(longest, line.subVectors(e, s).length() || 1e-6)); line.normalize();
        side.copy(ahead(line)).multiplyScalar(l.fold); side.addScaledVector(line, -side.dot(line)).normalize(); away.crossVectors(line, side); if (away.z * near < 0) away.negate();
        along = (a * a - b * b + far * far) / (2 * far); wide = Math.sqrt(Math.max(0, a * a - along * along));
      };
      // From the shoulder to the elbow when that is `x` round the line, and how the limb folds there. `hinge`: what it folds round.
      const elbow = (x, to) => to.copy(line).multiplyScalar(along).addScaledVector(side, wide * Math.cos(x)).addScaledVector(away, wide * Math.sin(x));
      const fold = (x) => {
        const first = elbow(x, new Vector3()), hinge = side.clone().multiplyScalar(Math.cos(x)).addScaledVector(away, Math.sin(x)).cross(line).multiplyScalar(l.fold);
        return { first, second: line.clone().multiplyScalar(far).sub(first), hinge };
      };
      ring(); let round = 0;
      if (l.kind === 'arm') {
        const down = side.y > 0 ? Math.PI : 0, nailed = nails[l.end] ?? 0;
        // Out of what it is in by steps, each of which goes as far as what it gets out is worth the way it makes: a hair of depth is a hair of turn. When the elbow went round until it
        // was free, all or nothing, it jumped from before the belly to over it and back.
        if (guard.on < 1) for (let i = 0; i < STEPS; i++) { const was = round; round = valley((x) => sunk(elbow(x, joint).add(s), arm) ** 2 + ((x - was) * wide) ** 2, was, AROUND, AROUND / 16); }
        // An arm that goes up past the head opens (head.js): the hand comes nearer or goes farther, and the elbow goes round, together; then the elbow alone, to the side of his back.
        if (guard.on < 1) {
          const z = e.z, from = round, spare = Math.max(0, Math.sqrt(Math.max(0, longest ** 2 - (e.x - s.x) ** 2 - (e.y - s.y) ** 2)) + near * (s.z - z)), to = (u, v) => { e.z = z + near * u * spare; ring(); const out = from + u * (AROUND - from); return out + v * (Math.PI - out); };
          const [open, aside] = raised.open(upper, s, (u, v) => fold(to(u, v))); round = to(open, aside); e.z = z + near * open * spare * (1 - guard.on) * (1 - nailed); ring();
        }
        round += (HANGS - round) * guard.on; round += (down - round) * nailed; // on the cross the elbow is under the line from the shoulder to the hand
      }
      // where a knee points, and where a forearm folds to: square to the bone, round the hinge, or it would change side when the limb is bent so much that a bone goes back past the middle
      const { first, second, hinge } = fold(round), front = (d) => new Vector3().crossVectors(d, hinge), ankle = s.y + first.y + second.y;
      world[upper] = rotation(rest[upper], first.normalize(), front(first)); world[lower] = rotation(rest[lower], second.normalize(), front(second));
      if (l.kind === 'leg') {
        const { under, ball } = soleOf(HUMANOID, by[l.end]), foot = tread(feet[end], Math.atan2(under.y - ball.y, ball.x - under.x), ankle);
        for (const [id, dip] of [[end, foot.sole], [feet[end].toe, foot.toes]]) { const d = flat(Math.cos(dip), -Math.sin(dip)); world[id] = rotation(rest[id], d, ahead(d)); }
      }
    }
    const parentOf = (id) => (id === 'hips' ? outerTurn : bones[id].parent.name in world ? world[bones[id].parent.name].clone().multiply(turned[bones[id].parent.name]) : null);
    return { hips: hips.applyMatrix4(toOuter), turns: order.map((id, i) => (i < tailFrom ? parentOf(id).clone().invert().multiply(world[id]).multiply(turned[id]) : new Quaternion().fromArray(tailTurns, 4 * (i - tailFrom)))) };
  }

  // How a boot stands on the floor. `dip`: how much the sole points down in the pose, `ankle`: how high the ankle is. A boot is longer than the foot
  // of the game: the floor pushes its ball up, and then the toes, that stay flat on it while the heel is up. In the air nothing changes.
  function tread({ down, long, tip, heel }, drawn, ankle) {
    const floor = -Math.max(0, root.position.y) / root.scale.y, all = Math.hypot(down, long), own = Math.atan2(down, long), high = (sole) => ankle - floor - all * Math.sin(sole + own);
    const dip = drawn < 0 ? drawn + least(-drawn, (x) => heel.every((q) => under(q, -drawn - x) <= ankle - floor)) : drawn;
    const sole = high(dip) < 0 ? Math.asin(Math.max(-1, Math.min(1, (ankle - floor) / all))) - own : dip, over = Math.max(0, high(sole));
    return { sole, toes: tip * Math.sin(sole) > over ? Math.asin(over / tip) : sole };
  }

  // The arms go round the body and the beard, not through them, and the hands round the head too: the near one before, the far one behind. `p`: a point, in the place of
  // the model, `r`: how thick what is there. The beard, or whatever else they go round, is where the springs left it in the last tick.
  const hair = chains.filter((c) => c.arms).flatMap((c) => c.bones.map((id, i) => ({ id, next: c.bones[i + 1], a: new Vector3(), b: new Vector3(), r: thick[id] })));
  const skull = { way: bones.head_top.position.clone().normalize(), high: bones.head_top.position.length(), skin };
  const raised = createHead(model, limbs.filter((l) => l.kind === 'arm').map((l) => [l.upper, l.lower, l.end]), chains.filter((c) => c.from === 'head').flatMap((c) => c.bones), rest, at);
  const toModel = new Matrix4(), away = new Vector3(), line = new Vector3(), joint = new Vector3();
  function lookAtBeard() {
    toModel.copy(root.matrixWorld).invert();
    const joint = (id, to) => to.setFromMatrixPosition(bones[id].matrixWorld).applyMatrix4(toModel);
    for (const h of hair) { joint(h.id, h.a); if (h.next) joint(h.next, h.b); else h.b.copy(h.a); }
  }
  // How deep something at `p` is in the beard, and in a trunk that has its joint in `joint` and is turned back by `unturn`. 0: it is not in it. Under the skin of the trunk it is how far
  // the skin is; farther in it grows less and less, and it is flat in the middle, from where every way out is as good.
  function inBeard(p, r) {
    let most = 0;
    for (const h of hair) {
      line.subVectors(h.b, h.a); const t = Math.max(0, Math.min(1, away.subVectors(p, h.a).dot(line) / (line.lengthSq() || 1)));
      most = Math.max(most, h.r + r - away.addScaledVector(line, -t).length());
    }
    return most;
  }
  function inTrunk(p, unturn, joint, r) {
    const { x, y, z } = away.subVectors(p, joint).applyQuaternion(unturn), [side, front, back] = body(y), deep = z > 0 ? front : back; if (!(side > 0)) return 0;
    return Math.max(0, (1 - (x / (side + r)) ** 2 - (z / (deep + r)) ** 2) / 2) * (Math.min(side, deep) + r);
  }

  // `guard.on`: 1 in guard, 0 where the game says; it goes from one to the other, and from one guard to the other, by degrees
  const guard = { on: 1, ...look.holds.guard }; let from = { ...guard }, to = look.holds.guard, gone = TURN;
  function raise(next, ticks) {
    if (next !== to) { from = { ...guard }; to = next; gone = 0; }
    gone += ticks; const u = Math.min(1, gone / (next ? TURN : STRIKE)), t = u * u * (3 - 2 * u), end = { on: next ? 1 : 0, ...(next || { bent: from.bent, lower: from.lower }) };
    for (const id of Object.keys(guard)) guard[id] = from[id] + (end[id] - from[id]) * t;
  }

  // How far from the middle the hands get on the cross: near and far, as in in-croce.js, for a height of 200. `segs`: the bones in that pose, `high`: how high the beam is, whoever hangs there.
  const sockets = {}, nails = { handB: 0, handF: 0 }, reach = { near: 0, far: 0, high: 0 };
  function spread(segs, pose, high) {
    solve(segs, pose, 1);
    const wide = ({ at: s, long }) => (Math.abs(s.x) + Math.sqrt((SPREAD * long) ** 2 - (high * size - s.y) ** 2)) / size;
    return Object.assign(reach, { near: wide(sockets.handB), far: wide(sockets.handF), high });
  }

  const TWISTS = ['F', 'B'].filter((s) => bones[`twist${s}_1`]).map((s) => {
    const arm = bones[`arm${s}_u`].quaternion, line = bones[`arm${s}_l`].position.clone().normalize();
    return { swing: bones[`swing${s}`], arm, line, part: twister(s, line, arm, turned.torso.clone().invert(), look.home && new Vector3(...look.home).normalize()), takers: [1, 2].map((i) => bones[`twist${s}_${i}`]).map((b, i) => ({ b, own: b.quaternion.clone(), share: i / 2 })) };
  });
  function untwist() {
    for (const { swing, arm, line, part, takers } of TWISTS) {
      const { first, turn } = part(arm); swing?.quaternion.identity().slerp(first, 0.5); // halfway from the trunk
      for (const { b, own, share } of takers) b.quaternion.setFromAxisAngle(line, turn * share - turn).multiply(own);
    }
  }

  // Who turns round has his front to the camera on the way. Hips that look to one side and then to the other have two ways round, as short as each other: before him, and behind.
  const front = new Vector3(0, 0, 1).applyQuaternion(turned.hips.clone().invert()), half = new Quaternion(), ahead = new Vector3();
  function round(a, b, t) {
    const d = a.dot(b) < 0 ? -1 : 1; half.set(a.x + d * b.x, a.y + d * b.y, a.z + d * b.z, a.w + d * b.w).normalize();
    if (ahead.copy(front).applyQuaternion(half).applyQuaternion(outerTurn).z < 0) half.set(a.x - d * b.x, a.y - d * b.y, a.z - d * b.z, a.w - d * b.w).normalize();
    return t < 0.5 ? a.slerp(half, 2 * t) : half.slerp(b, 2 * t - 1);
  }
  let was = 0, since = TURN; const time = { ticks: 1 };
  return {
    root, bones, size, look, spread, fists, time, // how many ticks he stands so: the springs, that go tick by tick, read from it how fast he flies
    // `ticks` after the last pose. `facing`: the way the body is turned, `cut`: he is there at once, or in the middle of a blow, `spins`: but he turns round in it, on one leg, and the one that is up stays up, `held`: how he holds his hands (guardOf), `nailed`: how many are on the beam (nailsOf), `apart`: units each foot goes to its own side, one to the camera and one from it.
    pose(segs, pose, facing, { cut = false, spins = false, held = null, nailed = 0, apart = 0, ticks = 1 } = {}) {
      if (was && facing !== was) since = 0;
      since = cut && !spins ? TURN : Math.min(TURN, since + ticks); was = facing; time.ticks = ticks;
      lookAtBeard(); raise(look.holds[held] ?? null, ticks);
      ['handB', 'handF'].forEach((id, i) => { nails[id] = nailed > i ? Math.min(1, nails[id] + ticks / NAILED) : 0; });
      const now = solve(segs, pose, facing, apart);
      if (since < TURN) {
        const old = solve(spins ? segs.map((s) => (/^(leg|foot)/.test(s.id) ? { ...s, id: TWIN(s.id) } : s)) : segs, pose, -facing), u = since / TURN, t = u * u * (3 - 2 * u);
        now.hips.lerpVectors(old.hips, now.hips, t); now.turns.forEach((q, i) => q.copy(i ? old.turns[i].slerp(q, t) : round(old.turns[0], q, t)));
        if (tail) { // and a tail comes round her whole (serpent.js), not bone by bone
          const q = half.copy(outerTurn).multiply(now.turns[0]); tail.round(facing, t, q.x, q.y, q.z, q.w, tailTurns);
          for (let i = tailFrom; i < order.length; i++) now.turns[i].fromArray(tailTurns, 4 * (i - tailFrom));
        }
      }
      bones.hips.position.copy(now.hips);
      order.forEach((id, i) => bones[id].quaternion.copy(now.turns[i])); untwist();
      root.updateMatrixWorld(true);
    },
  };
}
