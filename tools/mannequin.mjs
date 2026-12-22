// Writes trial/mannequin.glb: the stand-in for the model of Babbo until it comes. It is what docs/model.md asks for, bones,
// weights, triangles and textures, so the page that loads it will load the real one. It is not meant to be good to look at.
//   node tools/mannequin.mjs
import fs from 'node:fs';
import { createGlb, png } from './glb.mjs';

const S = Math.SQRT1_2, both = (make) => [make('F', -1), make('B', 1)].flat(); // F: his right, -x
const HEM = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return [`hem_${i + 1}`, 'hips', [0.41 * Math.sin(a), 1.0, 0.05 + 0.37 * Math.cos(a)]]; });
const BONES = [
  ['hips', null, [0, 1, 0]], ['torso', 'hips', [0, 1, 0]], ['head', 'torso', [0, 1.7, 0]], ['head_top', 'head', [0, 2, 0]],
  ...both((s, x) => [
    [`arm${s}_u`, 'torso', [x * 0.34, 1.615, 0]], [`arm${s}_l`, `arm${s}_u`, [x * (0.34 + 0.3 * S), 1.615 - 0.3 * S, 0]], [`hand${s}`, `arm${s}_l`, [x * (0.34 + 0.64 * S), 1.615 - 0.64 * S, 0]],
    [`leg${s}_u`, 'hips', [x * 0.2, 1, 0]], [`leg${s}_l`, `leg${s}_u`, [x * 0.3, 0.5, 0]], [`foot${s}`, `leg${s}_l`, [x * 0.372, 0.14, 0]], [`toe${s}`, `foot${s}`, [x * 0.372, 0, 0.17]],
  ]),
  ['belly', 'torso', [0, 1.16, 0]],
  ['beard_1', 'head', [0, 1.77, 0.14]], ['beard_2', 'beard_1', [0, 1.67, 0.25]], ['beard_3', 'beard_2', [0, 1.57, 0.31]],
  ['hat_1', 'head', [0, 1.99, -0.02]], ['hat_2', 'hat_1', [0, 2.04, -0.12]], ['hat_3', 'hat_2', [0, 1.98, -0.25]], ['pompom', 'hat_3', [0, 1.84, -0.34]],
  ...HEM,
];
const IDS = BONES.map(([id]) => id), JOINT = Object.fromEntries(BONES.map(([id, , at]) => [id, at]));

// the pieces of the picture, four by two
const CELLS = ['cloth', 'fur', 'skin', 'leather', 'brass', 'beard', 'glove', 'dark'];
const COLORS = { cloth: [150, 18, 22], fur: [232, 226, 214], skin: [214, 158, 128], leather: [30, 24, 22], brass: [196, 148, 62], beard: [236, 234, 228], glove: [44, 38, 34], dark: [12, 10, 10] };
const ROUGH = { cloth: 0.85, fur: 0.95, skin: 0.55, leather: 0.35, brass: 0.3, beard: 0.9, glove: 0.5, dark: 0.2 };

const v = { pos: [], nor: [], uv: [], joints: [], weights: [] }, faces = [];
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((x) => x / n); };
const clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

// A tube along `path`, closed at both ends. `at(t)`, t from 0 to 1 along it: [centre, half width, half thickness toward `front`,
// half thickness away from it]; `weights(p, t)`: how much of each bone.
function tube(cell, rings, around, front, at, weights) {
  const first = v.pos.length / 3, [cu, cv] = [CELLS.indexOf(cell) % 4, Math.floor(CELLS.indexOf(cell) / 4)], grid = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, [c, wide, fore, back] = at(t), along = unit(sub(at(Math.min(1, t + 0.01))[0], at(Math.max(0, t - 0.01))[0]));
    const z = unit(sub(front, along.map((x) => x * dot(front, along)))), x = cross(along, z);
    grid.push(Array.from({ length: around + 1 }, (_, j) => { const a = (2 * Math.PI * j) / around, s = Math.sin(a), k = Math.cos(a); return add(add(c, x, wide * s), z, (k > 0 ? fore : back) * k); }));
  }
  grid.forEach((ring, i) => ring.forEach((p, j) => {
    const up = grid[Math.min(rings, i + 1)][j], down = grid[Math.max(0, i - 1)][j], l = ring[(j + around - 1) % around], r = ring[(j + 1) % around];
    let n = cross(sub(r, l), sub(up, down)); // out of the tube; at its two ends, along it
    if (Math.hypot(...n) < 1e-9) n = sub(at(i ? 1 : 0)[0], at(i ? 0.95 : 0.05)[0]);
    v.pos.push(...p); v.nor.push(...unit(n)); v.uv.push((cu + 0.02 + 0.96 * (j / around)) / 4, (cv + 0.02 + 0.96 * (i / rings)) / 2);
    const w = Object.entries(weights(p, i / rings)).filter(([, x]) => x > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((s, [, x]) => s + x, 0);
    const q = w.map(([, x]) => Math.round((255 * x) / sum)); q[0] += 255 - q.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 4; k++) { v.joints.push(w[k] ? IDS.indexOf(w[k][0]) : 0); v.weights.push(w[k] ? q[k] : 0); }
  }));
  const row = around + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) { const a = first + i * row + j; faces.push(a, a + 1, a + row + 1, a, a + row + 1, a + row); }
}
// Along a list of [t, value...] rows, smoothly.
const curve = (rows) => (t) => { let i = 1; while (i < rows.length - 1 && t > rows[i][0]) i += 1; const [a, b] = [rows[i - 1], rows[i]], u = smooth((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((x, j) => lerp(x, b[j + 1], u)); };
const ball = (cell, c, r, weights, n = 12, around = 18) => tube(cell, n, around, [0, 0, 1], (t) => { const a = Math.PI * t, k = Math.sin(a); return [add(c, [0, -r[1] * Math.cos(a), 0]), r[0] * k, r[2] * k, r[2] * k]; }, weights);
const Z = [0, 0, 1];

// the body: y, half width, forward, back
const trunk = curve([[0, 0.8, 0, 0, 0], [0.06, 0.82, 0.33, 0.32, 0.29], [0.3, 1.02, 0.4, 0.42, 0.33], [0.5, 1.18, 0.42, 0.47, 0.34], [0.72, 1.4, 0.4, 0.38, 0.32], [0.88, 1.58, 0.35, 0.25, 0.25], [0.97, 1.68, 0.16, 0.14, 0.14], [1, 1.71, 0, 0, 0]]);
const inTrunk = (p) => { // hips below, torso above, and the belly on what is in front
  const torso = smooth((p[1] - 0.92) / 0.25), front = 0.75 * smooth((p[2] - 0.12) / 0.3) * smooth(1 - Math.abs(p[1] - 1.17) / 0.33);
  return { hips: 1 - torso, torso: torso * (1 - front), belly: torso * front };
};
tube('cloth', 38, 44, Z, (t) => { const [y, w, f, b] = trunk(t); return [[0, y, 0], w, f, b]; }, inTrunk);
const belt = (cell, y0, y1, out, n) => tube(cell, n, 48, Z, (t) => { // a band around the body
  const y = lerp(y0, y1, t), near = trunk([...Array(101).keys()].map((i) => i / 100).reduce((a, b) => (Math.abs(trunk(b)[0] - y) < Math.abs(trunk(a)[0] - y) ? b : a))), k = out * Math.sin(Math.PI * t) ** 0.5;
  return [[0, y, 0], near[1] + k, near[2] + k, near[3] + k];
}, inTrunk);
belt('leather', 1.0, 1.09, 0.025, 6);
ball('brass', [0, 1.045, 0.475], [0.07, 0.055, 0.02], inTrunk, 6, 12);

// the skirt of the coat, on the eight bones around the belt
const onHem = (p, t) => {
  const a = (Math.atan2(p[0], p[2] - 0.05) / (Math.PI / 4) + 8) % 8, i = Math.floor(a), u = a - i, k = smooth(t * 2.2);
  return { hips: 1 - k, [`hem_${(i % 8) + 1}`]: k * (1 - u), [`hem_${((i + 1) % 8) + 1}`]: k * u };
};
const skirt = (t) => [[0, lerp(1.04, 0.86, t), 0], lerp(0.41, 0.45, t), lerp(0.43, 0.46, t), lerp(0.34, 0.39, t)]; // a short jacket
tube('cloth', 8, 48, Z, skirt, onHem);
tube('fur', 8, 48, Z, (t) => { const [, w, f, b] = skirt(1), k = 0.055 * Math.sin(Math.PI * t) - 0.015; return [[0, lerp(0.91, 0.78, t), 0], w + k, f + k, b + k]; }, (p) => onHem(p, 1));

both((s, x) => {
  const [u, l, h, hu, hl, foot, toe] = [`arm${s}_u`, `arm${s}_l`, `hand${s}`, `leg${s}_u`, `leg${s}_l`, `foot${s}`, `toe${s}`];
  const along = (from, to, a, b) => (t) => add(JOINT[from], sub(JOINT[to], JOINT[from]), lerp(a, b, t)), arm = along(u, h, -0.12, 0.86);
  const where = (p, from, to) => dot(sub(p, JOINT[from]), unit(sub(JOINT[to], JOINT[from])));
  const inArm = (p) => { const d = where(p, u, h), low = smooth((d - 0.24) / 0.12), on = smooth((d + 0.06) / 0.16); return { torso: 1 - on, [u]: on * (1 - low), [l]: on * low }; };
  const sleeve = curve([[0, 0.02], [0.08, 0.13], [0.3, 0.15], [0.6, 0.12], [1, 0.105]]);
  tube('cloth', 24, 20, Z, (t) => { const [r] = sleeve(t); return [arm(t), r, r, r]; }, inArm);
  tube('fur', 8, 24, Z, (t) => { const r = 0.1 + 0.035 * Math.sin(Math.PI * t); return [along(u, h, 0.76, 0.9)(t), r, r, r]; }, () => ({ [l]: 1 }));
  ball('glove', JOINT[h], [0.095, 0.1, 0.095], () => ({ [h]: 1 }));
  const inLeg = (p) => { const low = smooth((0.58 - p[1]) / 0.16), top = smooth((p[1] - 0.86) / 0.14); return { hips: 0.6 * top, [hu]: (1 - 0.6 * top) * (1 - low), [hl]: low }; };
  const inside = (y) => x * lerp(0.372, 0.2, (y - 0.14) / 0.86); // his legs are apart
  const trouser = curve([[0, 0.1], [0.12, 0.2], [0.5, 0.18], [1, 0.14]]);
  tube('cloth', 22, 24, Z, (t) => { const [r] = trouser(t), y = lerp(1.02, 0.32, t); return [[inside(y), y, 0], r, r, r]; }, inLeg);
  tube('fur', 6, 24, Z, (t) => { const r = 0.12 + 0.055 * Math.sin(Math.PI * t), y = lerp(0.4, 0.27, t); return [[inside(y), y, 0], r, r, r]; }, () => ({ [hl]: 1 }));
  const boot = curve([[0, 0.12], [0.7, 0.115], [1, 0.1]]), ankle = (p) => { const f = smooth((0.2 - p[1]) / 0.12); return { ...inLeg(p), [hl]: Math.max(0, (inLeg(p)[hl] || 0) - f), [foot]: f }; };
  tube('leather', 14, 24, Z, (t) => { const [r] = boot(t); const y = lerp(0.36, 0.09, t); return [[inside(y), y, 0], r, r, r]; }, ankle);
  tube('leather', 14, 18, [0, 1, 0], (t) => { const k = Math.sin(Math.PI * t) ** 0.4; return [[x * 0.372, 0.065, lerp(-0.12, 0.29, t)], 0.085 * k, lerp(0.1, 0.05, t) * k, 0.065 * k]; }, () => ({ [foot]: 1 }));
  void toe;
  ball('dark', [x * -0.055, 1.86, 0.17], [0.014, 0.016, 0.01], () => ({ head: 1 }), 5, 8);
  return [];
});

const onHead = () => ({ head: 1 });
ball('skin', [0, 1.84, 0.02], [0.155, 0.18, 0.165], onHead, 20, 28);
ball('skin', [0, 1.82, 0.19], [0.03, 0.03, 0.035], onHead, 8, 12);
// how much of each bone of a chain, for a point that far along it: from one joint to the next
const chain = (ids, first, p) => { const d = ids.map((id) => Math.hypot(...sub(p, JOINT[id])) + 1e-6), near = d.indexOf(Math.min(...d)), next = [near - 1, near + 1].filter((i) => i >= 0 && i < ids.length).sort((a, b) => d[a] - d[b])[0], k = d[next] / (d[next] + d[near]); return { [ids[near] ?? first]: k, [ids[next]]: 1 - k }; };
const BEARD = curve([[0, 1.81, 0.12, 0.12, 0.05], [0.3, 1.71, 0.2, 0.17, 0.09], [0.6, 1.59, 0.29, 0.16, 0.08], [0.85, 1.49, 0.33, 0.1, 0.05], [1, 1.43, 0.35, 0.005, 0.005]]);
tube('beard', 24, 20, Z, (t) => { const [y, z, w, d] = BEARD(t); return [[0, y, z], w, d, d]; }, (p, t) => (t < 0.18 ? { head: 1 - t / 0.18, beard_1: t / 0.18 } : chain(['beard_1', 'beard_2', 'beard_3'], 'head', p)));
const HAT = curve([[0, 1.9, 0.0, 0.17], [0.25, 1.98, -0.02, 0.15], [0.5, 2.04, -0.12, 0.1], [0.75, 1.98, -0.25, 0.065], [1, 1.86, -0.33, 0.03]]);
tube('cloth', 30, 28, [0, 1, 0.3], (t) => { const [y, z, r] = HAT(t); return [[0, y, z], r, r, r]; }, (p, t) => (t < 0.25 ? { head: 1 - t / 0.25, hat_1: t / 0.25 } : chain(['hat_1', 'hat_2', 'hat_3'], 'head', p)));
tube('fur', 8, 32, Z, (t) => { const r = 0.165 + 0.035 * Math.sin(Math.PI * t); return [[0, lerp(1.89, 1.97, t), 0.005], r, r, r]; }, onHead);
ball('fur', JOINT.pompom, [0.06, 0.06, 0.06], () => ({ pompom: 1 }), 12, 16);

// a cloth that is woven, hair that runs down: a height for each point of the picture, and the normal from it
const SIDE = 1024, cellAt = (x, y) => CELLS[Math.floor((4 * x) / SIDE) + 4 * Math.floor((2 * y) / SIDE)];
const high = (x, y) => { const c = cellAt(((x % SIDE) + SIDE) % SIDE, ((y % SIDE) + SIDE) % SIDE); return c === 'cloth' ? 0.35 * Math.sin(x * 0.8) * Math.sin(y * 0.8) : c === 'fur' || c === 'beard' ? 1.6 * Math.sin(x * 0.45 + 2 * Math.sin(y * 0.05)) : 0; };
const byte = (x) => Math.max(0, Math.min(255, Math.round(x)));
const color = png(SIDE, (x, y) => { const c = cellAt(x, y), k = 1 + 0.06 * high(x, y); return COLORS[c].map((n) => byte(n * k)); });
const normal = png(SIDE, (x, y) => { const n = unit([high(x - 1, y) - high(x + 1, y), high(x, y + 1) - high(x, y - 1), 2]); return n.map((k) => byte(127.5 * (k + 1))); });
const rough = png(SIDE, (x, y) => { const c = cellAt(x, y); return [c === 'cloth' ? 255 : 0, byte(255 * ROUGH[c]), c === 'brass' ? 255 : 0]; }); // red: the mask of the cloth

const json = {
  asset: { version: '2.0', generator: 'tools/mannequin.mjs' }, scene: 0,
  scenes: [{ nodes: [0, BONES.length] }],
  nodes: [
    ...BONES.map(([id, parent, at]) => ({ name: id, translation: parent ? sub(at, JOINT[parent]) : at, ...(IDS.some((_, i) => BONES[i][1] === id) && { children: BONES.flatMap(([, p], i) => (p === id ? [i] : [])) }) })),
    { name: 'babbo', mesh: 0, skin: 0 },
  ],
  materials: [{ name: 'babbo', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 } }],
  textures: [{ source: 0, sampler: 0 }, { source: 1, sampler: 0 }, { source: 2, sampler: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987 }],
};
const glb = createGlb(json), axis = (i, f) => { let m = v.pos[i]; for (let k = i; k < v.pos.length; k += 3) m = f(m, v.pos[k]); return Math.fround(m); };
const attributes = {
  POSITION: glb.accessor(new Float32Array(v.pos), 'VEC3', { min: [0, 1, 2].map((i) => axis(i, Math.min)), max: [0, 1, 2].map((i) => axis(i, Math.max)) }),
  NORMAL: glb.accessor(new Float32Array(v.nor), 'VEC3'), TEXCOORD_0: glb.accessor(new Float32Array(v.uv), 'VEC2'),
  JOINTS_0: glb.accessor(new Uint8Array(v.joints), 'VEC4'), WEIGHTS_0: glb.accessor(new Uint8Array(v.weights), 'VEC4', { normalized: true }),
};
json.meshes = [{ name: 'babbo', primitives: [{ attributes, indices: glb.accessor(new Uint16Array(faces), 'SCALAR'), material: 0 }] }];
json.skins = [{ joints: IDS.map((_, i) => i), skeleton: 0, inverseBindMatrices: glb.accessor(new Float32Array(BONES.flatMap(([, , [x, y, z]]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1])), 'MAT4') }];
json.images = [['color', color], ['normal', normal], ['rough', rough]].map(([name, data]) => ({ name, mimeType: 'image/png', bufferView: glb.put(data) }));
fs.writeFileSync(new URL('../trial/mannequin.glb', import.meta.url), glb.bytes());
console.log(`${v.pos.length / 3} points, ${faces.length / 3} triangles, pictures ${[color, normal, rough].map((b) => Math.round(b.length / 1000)).join(' + ')} KB`);
