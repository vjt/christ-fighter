import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, TorusGeometry, Vector3 } from '../../../vendor/three.js';
import { held } from '../../props.js';

// What a body in 3D has that is not in its file: the tools in the hand and the halo, made here of a few solids. They take the light and give shadow as he does.
// A tool lies along +x, held at (0, 0, 0), in the units of the bones, as the painted one of props.js: what it hits with is on the side of -y.
const WOOD = { color: 0xb47a40, roughness: 0.75 }, STEEL = { color: 0xb9c2c8, roughness: 0.4, metalness: 0.25 };
const BRASS = { color: 0xe0a63a, roughness: 0.35, metalness: 0.25 }, LEATHER = { color: 0x7a4a2a, roughness: 0.8 };
const PARTS = { // [what of, shape, its size, where its middle is, degrees it is turned in the plane]
  hammer: [
    [WOOD, 'bar', [46, 2.2], [15, 0, 0], 0],
    [STEEL, 'box', [8, 12, 8], [34.5, 0, 0], 0], [STEEL, 'bar', [8, 5], [34.5, -10, 0], 90], // the eye with the handle in it, and the face
    [STEEL, 'box', [13, 3, 6], [28, 9.5, 0], -28], // the claw, bent back over the handle
  ],
  saw: [[STEEL, 'box', [57, 8, 0.9], [36, -0.5, 0], 1.5], [WOOD, 'box', [18, 13, 5], [1, -0.5, 0], 0]],
  plane: [[WOOD, 'box', [56, 10, 13], [10, -4, 0], 0], [WOOD, 'bar', [9, 3], [27, 4.5, 0], 90], [WOOD, 'bar', [10, 3], [-10, 5, 0], 90], [STEEL, 'box', [4, 19, 9], [9, 6, 0], 22], [STEEL, 'box', [56, 1.6, 13], [10, -9.8, 0], 0]],
  bell: [
    [BRASS, 'cup', [26, 9, 14], [16, 0, 0], -90], [BRASS, 'bar', [4, 15], [16, -13, 0], 90], [BRASS, 'box', [9, 5, 4], [16, 15, 0], 0], // its side before the knuckles; the rim, and what it hangs by
    [LEATHER, 'box', [11, 21, 21], [-1, 0, 0], 0], [STEEL, 'bar', [6, 4], [16, -17, 0], 90], // the strap, and the clapper
  ],
};
const SHAPES = {
  box: ([x, y, z]) => new BoxGeometry(x, y, z),
  bar: ([long, r]) => new CylinderGeometry(r, r, long, 10).rotateZ(Math.PI / 2), // along x
  cup: ([long, r, wide]) => new CylinderGeometry(r, wide, long, 12).rotateZ(Math.PI / 2), // the same, wider ahead
};
function createTool(name) {
  const tool = new Group(), made = new Map(), of = (what) => { if (!made.has(what)) made.set(what, new MeshStandardMaterial(what)); return made.get(what); };
  for (const [what, shape, size, at, turn] of PARTS[name]) {
    const part = new Mesh(SHAPES[shape](size), of(what));
    part.position.set(...at); part.rotation.z = (turn * Math.PI) / 180; part.castShadow = part.receiveShadow = true; tool.add(part);
  }
  return tool;
}

// A ring that shines by itself, `OVER` the head, turned so that we see it as in the drawing: three times as wide as it is high.
const RING = 21.6, THICK = 2, OVER = 12, TILT = Math.PI / 2 - Math.asin(1 / 3);
function createHalo() {
  return new Mesh(new TorusGeometry(RING, THICK, 8, 40), new MeshBasicMaterial({ color: new Color('#ffd54a') }));
}

// What a character may have in a match that is not in his file: read from what he is, as cast.js gives it to each pose.
export const thingsOf = ({ skin, moves }) => ({ halo: !!skin.halo || skin.hat === 'halo', tools: [...new Set(Object.values(moves).map((m) => m.prop).filter(Boolean))] });

// The things of one of them, by the bones of his `puppet`. They are put on the `stage` beside him, each made when he first needs it, and then given to `ready`.
export function createThings(stage, puppet, ready = () => {}) {
  const made = {}, get = (name, make) => { if (!made[name]) { stage.add(made[name] = make()); ready(made[name]); } made[name].visible = true; return made[name]; };
  const at = new Vector3();
  return {
    made,
    hide() { for (const t of Object.values(made)) t.visible = false; },
    // All of them at once (thingsOf), when he comes on the stage: none is then made at the blow that first needs it.
    make({ halo, tools }) { if (halo) get('halo', createHalo); for (const name of tools) get(name, () => createTool(name)); this.hide(); },
    // After his pose. `halo`, `tool`: see cast.js; `segs`: the bones of the game, `way`: which way his body faces, `unit`: one of theirs on the stage.
    put({ halo, tool }, segs, way, unit) {
      this.hide();
      if (halo) { const h = get('halo', createHalo); const { quaternion: turned } = puppet.root; h.position.set(0, OVER * unit, 0).applyQuaternion(turned).add(at.setFromMatrixPosition(puppet.bones.head_top.matrixWorld)); h.rotation.set(TILT, 0, 0); h.quaternion.premultiply(turned); h.scale.setScalar(unit); }
      if (!tool) return;
      const t = get(tool.prop, () => createTool(tool.prop)), hand = way > 0 ? 'handF' : 'handB';
      puppet.bones[hand].localToWorld(t.position.copy(puppet.fists[hand])); t.scale.setScalar(unit);
      t.rotation.set(0, way > 0 ? 0 : Math.PI, held(segs, tool.pose).a, 'YXZ'); t.quaternion.premultiply(puppet.root.quaternion); // who faces left is turned round, he is not a mirror image
    },
    leave() { for (const t of Object.values(made)) { stage.remove(t); t.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } },
  };
}
