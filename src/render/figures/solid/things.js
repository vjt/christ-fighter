import { Bone, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, TorusGeometry, Vector3 } from '../../../vendor/three.js';
import { held } from '../../props.js';

// What a body in 3D has that is not in its file: the tools in the hand and the halo, made here of a few solids. They take the light and give shadow as he does.
// A tool lies along +x, held at (0, 0, 0), in the units of the bones, as the painted one of props.js: what it hits with is on the side of -y.
const WOOD = { color: 0xb47a40, roughness: 0.75 }, STEEL = { color: 0xb9c2c8, roughness: 0.4, metalness: 0.25 }, PINE = { color: 0xd9a663, roughness: 0.8 }, BURLAP = { color: 0xa9793f, roughness: 1 }, GOLD = { color: 0xe0a93a, roughness: 0.5 }, RED = { color: 0xb8322a, roughness: 0.9 };
const BLUE = { color: 0x4d7c9b, roughness: 0.45 }, WHITE = { color: 0xd9e4ea, roughness: 0.45 }, DARK = { color: 0x10151a, roughness: 0.3 }, CLOTH = { color: 0xb08d58, roughness: 0.95 }, COPPER = { color: 0xb5652f, roughness: 0.4, metalness: 0.25 }, IRON = { color: 0x3a4149, roughness: 0.5, metalness: 0.25 };
const FISH = [[-1, 2.2, 1.6], [6, 5, 3], [16, 8.6, 4.8], [27, 9.4, 5.4], [37, 7.6, 4.6], [45, 4, 2.8], [49, 0.8, 0.8]];
const BRASS = { color: 0xe0a63a, roughness: 0.35, metalness: 0.25 }, LEATHER = { color: 0x7a4a2a, roughness: 0.8 };
const NAVY = { color: 0x3a4c98, roughness: 0.8 }, CREAM = { color: 0xe6dabc, roughness: 0.85 }, SHADE = { color: 0x1c2550, roughness: 1 }, DOME = [[17, 52, 52], [30, 46, 46], [40, 35, 35], [47, 19, 19], [50, 0.5, 0.5]]; // of an umbrella, from its hem to its point
const CROOK = [[WOOD, 'bar', [13, 2], [-1, 0, 0], 0], [WOOD, 'bar', [7, 2], [-9.6, -2.4, 0], 45], [WOOD, 'bar', [6, 2], [-11.4, -7, 0], -70]];
const DISC = (r, deep) => [-1, -0.85, -0.5, 0, 0.5, 0.85, 1].map((u) => [r * u, Math.max(0.4, r * Math.sqrt(1 - u * u)), deep]); // its round side to us
const WORN = { color: 0x7b858f, roughness: 0.5, metalness: 0.25 }, PAN = [[WOOD, 'bar', [24, 2.8], [5, 0, 0], 0], [STEEL, 'bar', [14, 1.6], [22, 0, 0], 0], [STEEL, 'round', [DISC(18, 3), 0, 2], [45, 0, 0], 0], [WORN, 'round', [DISC(14, 3.6), 0, 2], [45, 0, 0], 0]];
const PARTS = { // [what of, shape, its size, where its middle is, degrees it is turned in the plane]
  hammer: [
    [WOOD, 'bar', [46, 2.2], [15, 0, 0], 0],
    [STEEL, 'box', [8, 12, 8], [34.5, 0, 0], 0], [STEEL, 'bar', [8, 5], [34.5, -10, 0], 90], // the eye with the handle in it, and the face
    [STEEL, 'box', [13, 3, 6], [28, 9.5, 0], -28], // the claw, bent back over the handle
  ],
  saw: [[STEEL, 'box', [57, 8, 0.9], [36, -0.5, 0], 1.5], [WOOD, 'box', [18, 13, 5], [1, -0.5, 0], 0]],
  plane: [[WOOD, 'box', [56, 10, 13], [10, -4, 0], 0], [WOOD, 'bar', [9, 3], [27, 4.5, 0], 90], [WOOD, 'bar', [10, 3], [-10, 5, 0], 90], [STEEL, 'box', [4, 19, 9], [9, 6, 0], 22], [STEEL, 'box', [56, 1.6, 13], [10, -9.8, 0], 0]],
  // round, from one end to the other, [x, half as high, half as wide, how high its middle is]: the upper half, the lower half, or both
  fish: [
    [BLUE, 'round', [FISH, 0, 1], [0, 0, 0], 0], [WHITE, 'round', [FISH, 1, 2], [0, 0, 0], 0],
    [BLUE, 'round', [[[-10, 13, 0.5], [-5, 7, 0.8], [1, 2, 1.2]], 0, 2], [0, 0, 0], 0], [BLUE, 'round', [[[12, 0.4, 0.3], [18, 4, 0.5], [27, 3, 0.5], [31, 0.4, 0.3]], 0, 2], [0, 9, 0], 0], // tail and back fin
    [BLUE, 'round', [[[18, 0.4, 0.3], [21, 5, 0.5], [25.6, 5, 0.5], [27, 0.4, 0.3]], 0, 2], [0, -10, 0], 0], // the one under it
    ...[-3.4, 3.4].map((z) => [DARK, 'round', [[[-1.8, 0.1, 0.1], [0, 1.8, 1.2], [1.8, 0.1, 0.1]], 0, 2], [39.5, 2, z], 0]),
  ],
  load: [
    [CLOTH, 'round', [[[-6, 2, 2], [-2, 10, 9], [7, 16, 15], [18, 17, 16], [29, 14, 14], [33, 5, 5]], 0, 2], [0, -1, 0], 0],
    [COPPER, 'round', [[[-8, 6, 6], [-7, 7.5, 7.5], [6, 7.5, 7.5], [7, 1, 1]], 0, 2], [13, 17, 0], 0],
    [IRON, 'box', [22, 7.5, 13], [41, 7.5, 0], 0], [IRON, 'round', [[[0, 3.7, 6], [5, 3, 4], [9, 0.7, 0.9]], 0, 2], [51.8, 7.6, 0], 0], [IRON, 'box', [10, 10, 8], [44, -0.5, 0], 0], [IRON, 'box', [23, 5, 14], [44, -9.3, 0], 0],
  ],
  emptied: [[CLOTH, 'round', [[[-6, 2, 2], [2, 6, 8], [12, 7, 12], [16, 6, 12]], 0, 2], [0, 0, 0], 0], [CLOTH, 'round', [[[-6, 6, 12], [6, 6, 13], [20, 7, 14], [24, 3, 12]], 0, 2], [15, -3, 0], -58]], // empty, and it hangs
  sack: [ // open at the neck, tied, and full: the corners of what is in it push out
    [BURLAP, 'bar', [10, 10, 2.5], [-4, 0, 0], 0], [GOLD, 'bar', [5, 5], [2.5, 0, 0], 0], [BURLAP, 'bar', [15, 4, 19], [12, 0, 0], 0], [BURLAP, 'bar', [18, 19, 26], [28, 0, 0], 0], [BURLAP, 'bar', [12, 26, 19], [43, 0, 0], 0], [BURLAP, 'bar', [5, 19, 8], [51.5, 0, 0], 0],
    [BURLAP, 'box', [22, 22, 30], [38, 13, 4], 38], [BURLAP, 'box', [20, 20, 30], [28, -14, 0], 20], [RED, 'box', [13, 13, 54], [30, -4, 0], 12],
  ],
  plank: [[PINE, 'box', [84, 8, 15], [34, 0, 0], 0]],
  stub: [[PINE, 'box', [32, 8, 15], [8, 0, 0], 0], [PINE, 'box', [12, 2.4, 5], [28, 2, 4], 4], [PINE, 'box', [10, 2.4, 6], [27, -1.6, -4], -5]],
  bell: [
    [BRASS, 'bar', [26, 9, 14], [16, 0, 0], -90], [BRASS, 'bar', [4, 15], [16, -13, 0], 90], [BRASS, 'box', [9, 5, 4], [16, 15, 0], 0], // its side before the knuckles; the rim, and what it hangs by
    [LEATHER, 'box', [11, 21, 21], [-1, 0, 0], 0], [STEEL, 'bar', [6, 4], [16, -17, 0], 90], // the strap, and the clapper
  ],
  umbrella: [...CROOK, [NAVY, 'round', [[[6, 4, 4], [12, 8.6, 8.6], [21, 7.6, 7.6], [36, 5.4, 5.4], [49, 2.2, 2.2]], 0, 2], [0, 0, 0], 0], [GOLD, 'bar', [2.6, 8.8], [16, 0, 0], 0], [STEEL, 'bar', [9, 0.5, 1.6], [51.5, 0, 0], 0]],
  pan: PAN, dented: [...PAN, [STEEL, 'round', [DISC(10, 5), 0, 2], [45, 0, 0], 0], [STEEL, 'box', [7, 3.6, 13], [47, 0, 0], 0], ...[-4.4, 4.4].map((y) => [DARK, 'box', [3.4, 3.4, 11], [41, y, 0], 0]), [DARK, 'box', [2, 8, 10.4], [51.6, 0, 0], 0]], // his face is in it
  opened: [...CROOK, [STEEL, 'bar', [50, 1.4], [30, 0, 0], 0], ...[...Array(8).keys()].map((i) => [i % 2 ? CREAM : NAVY, 'round', [DOME, i / 4, (i + 1) / 4], [0, 0, 0], 0]), [SHADE, 'round', [DOME.map(([x, r]) => [x - 0.8, r, r]).reverse(), 0, 2], [0, 0, 0], 0]], // and from inside
};
const AROUND = 10; // corners of what is round
const SHAPES = {
  round: ([rows, from, to]) => {
    const at = [], faces = [], wide = AROUND + 1;
    for (const [x, high, deep] of rows) for (let i = 0; i < wide; i++) { const a = Math.PI * (from + ((to - from) * i) / AROUND); at.push(x, high * Math.sin(a), deep * Math.cos(a)); }
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < AROUND; i++) { const a = r * wide + i, b = a + wide; faces.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(faces); g.computeVertexNormals(); return g;
  },
  box: ([x, y, z]) => new BoxGeometry(x, y, z),
  bar: ([long, r, end = r]) => new CylinderGeometry(r, end, long, 10).rotateZ(Math.PI / 2), // along x; `end`: how thick it is at the far one
};
function createTool(name) {
  const tool = new Group(), made = new Map(), of = (what) => { if (!made.has(what)) made.set(what, new MeshStandardMaterial(what)); return made.get(what); };
  for (const [what, shape, size, at, turn] of PARTS[name]) {
    const part = new Mesh(SHAPES[shape](size), of(what));
    part.position.set(...at); part.rotation.z = (turn * Math.PI) / 180; part.castShadow = part.receiveShadow = true; tool.add(part);
  }
  return tool;
}

// A shoe that he takes off (cast.js, `bare`) is that piece of his own mesh, in his own colours and as large as it is on him, only that its bones stand still: so the chip draws it, and its shadow,
// with the shaders of his body, and has nothing to make at the blow. There are his right one and his left one, and the one that is seen is that of the side he shows. As a tool it lies along +x from
// the heel, the sole on the side of -y, and he has it `HEEL` units from its end and `SOLE` over the floor, as the drawn one.
const HEEL = 5.5, SOLE = 2.4, UP = new Vector3(0, 1, 0);
function createShoes(name, { root, size }) {
  const shoes = new Group(); shoes.userData.his = true;
  root.traverse((o) => {
    const side = ['F', 'B'].find((s) => o.geometry?.userData.part === name + s); if (!side) return;
    const { bones, boneInverses } = o.skeleton, still = boneInverses.map((inv) => { const b = new Bone(); b.matrixAutoUpdate = false; b.matrix.copy(inv).invert(); return b; });
    const [ankle, ball] = ['foot', 'toe'].map((id) => new Vector3().setFromMatrixPosition(still[bones.findIndex((b) => b.name === id + side)].matrix));
    const { position } = o.geometry.attributes, along = ball.sub(ankle).setY(0).normalize(), turn = new Matrix4().makeBasis(along, UP, along.clone().cross(UP)).transpose(), rest = turn.clone().multiply(o.bindMatrix);
    const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(rest)), low = points[0].clone(), high = low.clone(); for (const p of points) { low.min(p); high.max(p); }
    const shoe = new SkinnedMesh(o.geometry, o.material); shoe.add(...still); shoe.bind(new Skeleton(still, boneInverses), o.bindMatrix); shoe.frustumCulled = false; shoe.userData.side = side; shoe.castShadow = shoe.receiveShadow = true; shoes.add(shoe);
    shoe.applyMatrix4(turn.premultiply(new Matrix4().makeTranslation(-low.x - HEEL * size, -low.y - SOLE * size, -(low.z + high.z) / 2)).premultiply(new Matrix4().makeScale(1 / size, 1 / size, 1 / size)));
  });
  return shoes;
}

// A ring that shines by itself, `OVER` the head, turned so that we see it as in the drawing: three times as wide as it is high.
const RING = 21.6, THICK = 2, OVER = 12, TILT = Math.PI / 2 - Math.asin(1 / 3);
function createHalo() {
  return new Mesh(new TorusGeometry(RING, THICK, 8, 40), new MeshBasicMaterial({ color: new Color('#ffd54a') }));
}

// What a character may have in a match that is not in his file: read from what he is, as cast.js gives it to each pose.
export const thingsOf = ({ skin, moves }) => ({ halo: !!skin.halo || skin.hat === 'halo', tools: [...new Set(Object.values(moves).flatMap((m) => [m.prop, m.snaps]).filter(Boolean))] });

// The things of one of them, by the bones of his `puppet`. They are put on the `stage` beside him, each made when he first needs it, and then given to `ready`.
export function createThings(stage, puppet, ready = () => {}) {
  const made = {}, toolOf = (name) => (PARTS[name] ? createTool(name) : createShoes(name, puppet)), get = (name, make) => { if (!made[name]) { stage.add(made[name] = make()); ready(made[name]); } made[name].visible = true; return made[name]; };
  const at = new Vector3();
  return {
    made,
    hide() { for (const t of Object.values(made)) t.visible = false; },
    // All of them at once (thingsOf), when he comes on the stage: none is then made at the blow that first needs it.
    make({ halo, tools }) { if (halo) get('halo', createHalo); for (const name of tools) get(name, () => toolOf(name)); this.hide(); },
    // After his pose. `halo`, `tool`: see cast.js; `segs`: the bones of the game, `way`: which way his body faces, `unit`: one of theirs on the stage.
    put({ halo, tool }, segs, way, unit) {
      this.hide();
      if (halo) { const h = get('halo', createHalo); const { quaternion: turned } = puppet.root; h.position.set(0, OVER * unit, 0).applyQuaternion(turned).add(at.setFromMatrixPosition(puppet.bones.head_top.matrixWorld)); h.rotation.set(TILT, 0, 0); h.quaternion.premultiply(turned); h.scale.setScalar(unit); }
      if (!tool) return;
      const t = get(tool.prop, () => toolOf(tool.prop)), side = way > 0 ? 'F' : 'B', hand = `hand${side}`; for (const o of t.children) o.visible = !o.userData.side || o.userData.side === side;
      puppet.bones[hand].localToWorld(t.position.copy(puppet.fists[hand])); t.scale.setScalar(unit);
      t.rotation.set(0, way > 0 ? 0 : Math.PI, held(segs, tool.pose).a, 'YXZ'); t.quaternion.premultiply(puppet.root.quaternion); // who faces left is turned round, he is not a mirror image
    },
    leave() { for (const t of Object.values(made)) { stage.remove(t); t.traverse((o) => { o.skeleton?.dispose(); if (!t.userData.his) { o.geometry?.dispose(); o.material?.dispose(); } }); } },
  };
}
