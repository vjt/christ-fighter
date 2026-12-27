// Is this file what docs/model.md asks for? Says what is wrong with it; no packages, only node.
//   node tools/check-glb.mjs <file.glb> [character]     without it, by how the name of the file begins
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { modelOf, MODELS } from '../src/render/figures/solid/models/index.js';
import { SERPENT } from '../src/data/rigs/serpent.js';
import { TAIL } from '../src/data/rigs/serpent-poses.js';
import { lossless, readGlb, sizeOf } from './glb.mjs';

const LIMIT = { triangles: 20000, side: 1024, meshes: 2 }, EXTENSIONS = ['KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_transform'];
const arm = (s) => ({ [`arm${s}_u`]: 'torso', [`arm${s}_l`]: `arm${s}_u`, [`hand${s}`]: `arm${s}_l` }), leg = (s) => ({ [`leg${s}_u`]: 'hips', [`leg${s}_l`]: `leg${s}_u`, [`foot${s}`]: `leg${s}_l`, [`toe${s}`]: `foot${s}` });
// Every bone of a character and what it hangs from: trunk and arms, legs or the tail his file names, and its chains.
export const parentsOf = ({ chains, tail }) => ({
  hips: null, torso: 'hips', head: 'torso', head_top: 'head', ...arm('F'), ...arm('B'),
  ...(tail ? Object.fromEntries(tail.map((id, i) => [id, i ? tail[i - 1] : 'hips'])) : { ...leg('F'), ...leg('B') }),
  ...Object.fromEntries(Object.values(chains).flatMap(({ bones, from, ring, end }) => [...bones.map((id, i) => [id, ring ? chains[from]?.bones[i] ?? from : i ? bones[i - 1] : from]), ...(end ? [[end, bones.at(-1)]] : [])])),
});
// The bones that keep the shoulders from being wrung, and those that keep them from falling in when an arm is up, which go with the first: a model has all of a kind, or none.
const TWIST = Object.fromEntries(['F', 'B'].flatMap((s) => [1, 2].map((i) => [`twist${s}_${i}`, `arm${s}_u`]))), SWING = { swingF: 'torso', swingB: 'torso' };
const EMPTY = ['head_top', 'toeF', 'toeB', 'handF', 'handB']; // the others must carry something
const LIMB = /^(arm|leg)[FB]_[ul]$|^(hand|foot)[FB]$/;
const ARM = 0.64, LEG = 0.86, SOLE = 0.02; // of the height of the hips: a limb that is shorter ends a blow before its hitbox; how far from the floor the ball of the foot may be
const LONG = (TAIL.bone * (TAIL.thick.length - 1)) / SERPENT.root.y; // and a tail: as long as the game lays it

const times = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[4 * Math.floor(i / 4) + k], 0));
function local({ matrix, translation: [x, y, z] = [0, 0, 0], rotation: [a, b, c, d] = [0, 0, 0, 1], scale: [i, j, k] = [1, 1, 1] }) {
  return matrix || [(1 - 2 * (b * b + c * c)) * i, 2 * (a * b + c * d) * i, 2 * (a * c - b * d) * i, 0, 2 * (a * b - c * d) * j, (1 - 2 * (a * a + c * c)) * j, 2 * (b * c + a * d) * j, 0,
    2 * (a * c + b * d) * k, 2 * (b * c - a * d) * k, (1 - 2 * (a * a + b * b)) * k, 0, x, y, z, 1];
}

// How much of what is seen from a point is the inner side of these triangles: 1 from within a body, 0 from without, whatever is open in it.
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const roundOf = (at, triangles) => triangles.reduce((sum, corners) => {
  const [a, b, c] = corners.map((p) => less(p, at)), [x, y, z] = [a, b, c].map((p) => Math.hypot(...p));
  return sum + Math.atan2(dot(a, cross(b, c)), x * y * z + dot(a, b) * z + dot(b, c) * x + dot(c, a) * y);
}, 0) / (2 * Math.PI);
// Where a joint is among the points of the mesh, before any bone moves: what its inverse bind matrix takes to 0.
export function boundAt(m) { const [x, y, z, t] = [0, 4, 8, 12].map((i) => m.slice(i, i + 3)), all = dot(x, cross(y, z)); return [cross(y, z), cross(z, x), cross(x, y)].map((row) => -dot(row, t) / all); }

// `look`: the file of the character in src/render/figures/solid/models/. His chains are all there, whole, and no other bone is but those of the shoulders.
export function checkGlb(bytes, look) {
  const wrong = [], { json, rows, image } = readGlb(bytes), { nodes } = json, parents = { ...parentsOf(look), ...(nodes.some((n) => n.name in TWIST || n.name in SWING) && TWIST), ...(nodes.some((n) => n.name in SWING) && SWING) }, say = (ok, text) => { if (!ok) wrong.push(text); };
  const parent = new Map(nodes.flatMap((n, i) => (n.children || []).map((c) => [c, i]))), world = (i) => (parent.has(i) ? times(world(parent.get(i)), local(nodes[i])) : local(nodes[i]));
  const byName = new Map(nodes.map((n, i) => [n.name, i])), at = {};
  for (const [id, up] of Object.entries(parents)) {
    if (!byName.has(id)) { wrong.push(`no bone ${id}`); continue; }
    at[id] = world(byName.get(id)).slice(12, 15);
    if (up && byName.has(up)) say(parent.get(byName.get(id)) === byName.get(up), `${id} is not a child of ${up}`);
  }
  for (const x of json.extensionsRequired || []) say(EXTENSIONS.includes(x), `needs the extension ${x}`);
  for (const [what, list] of [['animations', json.animations], ['cameras', json.cameras]]) say(!list?.length, `has ${what}`);

  for (const id of new Set((json.skins || []).flatMap((s) => s.joints.map((j) => nodes[j].name)))) say(id in parents, `a bone he does not have: ${id}`);

  const skinned = nodes.filter((n) => n.mesh !== undefined), carried = new Map(), last = look.tail?.at(-1); let tip = Infinity; const skin = []; // the lowest point of the last bone of a tail; the triangles of all of him
  say(skinned.length > 0 && skinned.length <= LIMIT.meshes, `${skinned.length} meshes`);
  let triangles = 0;
  for (const n of skinned) {
    say(n.skin !== undefined, `the mesh ${n.name} has no skin`);
    for (const p of json.meshes[n.mesh].primitives) {
      say((p.mode ?? 4) === 4, 'not made of triangles'); say(!p.targets, 'has morph targets'); say(p.attributes.JOINTS_1 === undefined, 'more than four weights a point');
      for (const a of ['NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']) say(p.attributes[a] !== undefined, `no ${a}`);
      triangles += (p.indices === undefined ? json.accessors[p.attributes.POSITION].count : json.accessors[p.indices].count) / 3;
      const { count } = json.accessors[p.attributes.POSITION];
      if (p.indices !== undefined) say(rows(p.indices).every(([i]) => i < count), `a triangle with a point over the ${count} there are`);
      const places = rows(p.attributes.POSITION), order = p.indices === undefined ? places.map((_, i) => i) : rows(p.indices).flat(); for (let i = 0; i + 2 < order.length; i += 3) skin.push([places[order[i]], places[order[i + 1]], places[order[i + 2]]]);
      if (n.skin === undefined || p.attributes.WEIGHTS_0 === undefined) continue;
      const joints = rows(p.attributes.JOINTS_0), { joints: bones } = json.skins[n.skin], where = last ? rows(p.attributes.POSITION) : null; let bad = 0;
      rows(p.attributes.WEIGHTS_0).forEach((w, i) => {
        if (Math.abs(w.reduce((s, x) => s + x, 0) - 1) > 0.02) bad += 1;
        w.forEach((x, k) => { const id = nodes[bones[joints[i][k]]].name; if (x) carried.set(id, (carried.get(id) || 0) + x); if (id === last && x >= 0.5) tip = Math.min(tip, where[i][1]); });
      });
      say(!bad, `the weights of ${bad} points do not add up to 1`);
    }
  }
  say(triangles <= LIMIT.triangles, `${triangles} triangles, at most ${LIMIT.triangles}`);
  for (const id of Object.keys(parents)) if (at[id] && !EMPTY.includes(id)) say(carried.get(id) > 0, `no point follows ${id}`);
  // A limb folds round its joint, so that is in the limb. Round a point before the crook of the elbow all of the sleeve swings, and is a hose on a drum.
  for (const { joints, inverseBindMatrices } of (json.skins || []).slice(0, 1)) for (const [i, bound] of (inverseBindMatrices === undefined ? [] : rows(inverseBindMatrices)).entries()) {
    const { name } = nodes[joints[i]]; if (LIMB.test(name)) say(roundOf(boundAt(bound), skin) > 0.5, `${name} is not in the body: what follows it would swing round a point outside`);
  }
  const sizes = (json.images || []).map((_, i) => sizeOf(image(i)));
  sizes.forEach((s, i) => say(s && Math.max(...s) <= LIMIT.side, `picture ${i}: ${s ? s.join(' x ') : 'not a PNG, a JPEG or a WebP'}`));

  // the mask of the cloth is in the red of the roughness: no other use of it, and no loss, or the edge of the cloth would be dyed in blocks. What is in it is seen on the page.
  for (const { name, occlusionTexture, pbrMetallicRoughness: { metallicRoughnessTexture: rough } = {} } of json.materials || []) {
    say(!occlusionTexture, `${name}: a picture of the occlusion, which is where the mask of the cloth is`);
    if (!rough) { wrong.push(`${name}: no picture of the roughness, with the mask of the cloth in its red`); continue; }
    const { source, extensions } = json.textures[rough.index]; say(lossless(image(extensions?.EXT_texture_webp?.source ?? source)), `${name}: the picture with the mask of the cloth is not saved without loss`);
  }

  // the rest pose
  const way = (a, b) => { if (!at[a] || !at[b]) return null; const d = at[b].map((x, i) => x - at[a][i]), n = Math.hypot(...d) || 1; return d.map((x) => x / n); };
  const points = (a, b, want, what) => { const d = way(a, b); if (d) say(d.reduce((s, x, i) => s + x * want[i], 0) > Math.cos((25 * Math.PI) / 180), `${what} (${d.map((x) => x.toFixed(2)).join(', ')})`); };
  points('torso', 'head', [0, 1, 0], 'he does not stand up along y');
  if (last && at.hips) {
    points('hips', last, [0, -1, 0], 'the tail does not hang straight down');
    const long = (at.hips[1] - tip) / at.hips[1]; say(Math.abs(long - LONG) < 0.01, `the tail is ${long.toFixed(3)} of the height of the hips, the game lays ${LONG}`);
  }
  for (const [s, x] of [['F', -1], ['B', 1]]) {
    points(`arm${s}_u`, `hand${s}`, [x * Math.SQRT1_2, -Math.SQRT1_2, 0], `arm${s} is not 45 degrees down on his ${x < 0 ? 'right, -x' : 'left, +x'}`);
    points(`leg${s}_u`, `foot${s}`, [0, -1, 0], `leg${s} is not straight down`);
    const d = way(`foot${s}`, `toe${s}`); if (d) say(d[2] > 0.5, `foot${s} does not point to +z`);
    if (!at.hips) continue;
    const high = at.hips[1], long = (...ids) => (ids.every((id) => at[id]) ? ids.slice(1).reduce((sum, id, i) => sum + Math.hypot(...at[id].map((x, k) => x - at[ids[i]][k])), 0) / high : null);
    const arm = long(`arm${s}_u`, `arm${s}_l`, `hand${s}`), leg = long(`leg${s}_u`, `leg${s}_l`, `foot${s}`), drop = at[`leg${s}_u`] ? 1 - at[`leg${s}_u`][1] / high : 0;
    if (arm !== null) say(arm > ARM - 1e-3, `arm${s} is ${arm.toFixed(3)} of the height of the hips, at least ${ARM}`);
    if (leg !== null) say(leg + drop > LEG - 1e-3, `leg${s} gets ${(leg + drop).toFixed(3)} under the hips, at least ${LEG}`);
    if (at[`toe${s}`]) say(Math.abs(at[`toe${s}`][1]) < SOLE * high, `toe${s} is not on the floor, y = 0`);
  }
  return { wrong, says: `${triangles} triangles, ${sizes.map((s) => s?.join('x')).join(', ') || 'no pictures'}, ${(bytes.length / 1e6).toFixed(2)} MB` };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [, , file, who = modelOf(file)] = process.argv; if (!Object.hasOwn(MODELS, who)) { console.error(`nobody is called ${who}: ${Object.keys(MODELS).join(', ')}`); process.exit(2); }
  const { wrong, says } = checkGlb(fs.readFileSync(file), MODELS[who]);
  console.log(`${who}: ${says}`); for (const w of wrong) console.log(`WRONG: ${w}`);
  console.log(wrong.length ? `${wrong.length} to fix` : 'OK'); process.exitCode = wrong.length ? 1 : 0;
}
