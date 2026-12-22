import fs from 'node:fs';
import { GLTFLoader } from '../../trial/vendor/three.js';

// The model of a file as the page loads it, but for its pictures: node has nothing to open them with.
export async function loadBare(file) {
  const b = fs.readFileSync(file), long = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + long).toString());
  for (const k of ['images', 'textures', 'samplers', 'materials']) delete json[k];
  for (const m of json.meshes) for (const p of m.primitives) delete p.material;
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const head = Buffer.from(b.subarray(0, 20)); head.writeUInt32LE(20 + text.length + b.length - 20 - long, 8); head.writeUInt32LE(text.length, 12);
  const all = Buffer.concat([head, text, b.subarray(20 + long)]);
  return (await new GLTFLoader().parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length), '')).scene;
}
// Another character made of this one, to try data for which there is no file yet: what followed the bones in `drop` goes with what they hung from, `rename` gives others a new name.
export function recast(model, { drop, rename }) {
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { bones, boneInverses } = m.skeleton, kept = bones.map((b) => { while (drop.includes(b.name)) b = b.parent; return bones.indexOf(b); });
    m.skeleton.bones = kept.map((i) => bones[i]); m.skeleton.boneInverses = kept.map((i) => boneInverses[i]);
  });
  const all = []; model.traverse((o) => all.push(o));
  for (const o of all) { if (drop.includes(o.name)) o.removeFromParent(); else o.name = rename[o.name] ?? o.name; }
  return model;
}
