// Draws the 3D model of a fighter in the poses of the game, in software, with the bones of the game over it (green F, blue B, yellow
// trunk): to see on this machine, without a screen, whether bones, arms and springs are right. The colours are those of the file (ImageMagick opens the picture), the light is one lamp.
//   [GLB=file] [AS=id] node tools/look-model.mjs out.png <scale> <what>[:tick[:facing]] ...     AS: in the poses, and with the tools, of another character
// what: idle, walk, crouch, block, hit, win, jump, turn, down, or a move (L1, H, K2, cU, cH, slitta ...). Four a row.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const R = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), imp = (p) => import(R + p);
const { loadBare } = await imp('/test/helpers/model.js'); const { readGlb } = await imp('/tools/glb.mjs'); const { createPuppet, guardOf, nailsOf } = await imp('/src/render/figures/solid/puppet.js'); const { createSprings } = await imp('/src/render/figures/solid/springs.js');
const { Scene, Vector3 } = await imp('/src/vendor/three.js'); const { castOf } = await imp('/src/render/figures/cast.js'); const { createThings } = await imp('/src/render/figures/solid/things.js'); const { newFight, place, run, tap } = await imp('/test/helpers/sim.js'); const { createMotion } = await imp('/src/render/motion.js'); const { bonesOf } = await imp('/src/render/body.js'); const { getChar } = await imp('/src/data/roster.js'); const { rigOf } = await imp('/src/data/rigs/index.js'); const { IN } = await imp('/src/sim/constants.js');
const [out, scale, ...views] = process.argv.slice(2), K = Number(scale), W = 420, H = 400, file = process.env.GLB || R + '/trial/mannequin.glb';
const glb = readGlb(fs.readFileSync(file)), { materials: [skin], textures } = glb.json, tex = textures[skin.pbrMetallicRoughness.baseColorTexture.index], SKIN = 512;
const paint = execFileSync('convert', ['-', '-resize', `${SKIN}x${SKIN}!`, '-depth', '8', 'rgb:-'], { input: glb.image(tex.source ?? tex.extensions.EXT_texture_webp.source), maxBuffer: 1e8 });
const texel = (u, v) => 3 * (Math.min(SKIN - 1, Math.floor((v - Math.floor(v)) * SKIN)) * SKIN + Math.min(SKIN - 1, Math.floor((u - Math.floor(u)) * SKIN)));
const w = Math.round(W * K), h = Math.round(H * K), cols = Math.min(views.length, 4), rowsN = Math.ceil(views.length / 4), img = new Uint8Array(w * cols * h * rowsN * 3).fill(28);
const { modelOf, MODELS } = await imp('/src/render/figures/solid/models/index.js'), who = modelOf(file), as = process.env.AS || who, c = getChar(as), sc = c.stats.h / 200;
for (const [n, name] of views.entries()) {
  const model = await loadBare(file), puppet = createPuppet(model, MODELS[who]), springs = createSprings(puppet), stage = new Scene(), things = createThings(stage, puppet), [what, tickS, faceS] = name.split(':'), tick = Number(tickS || 0), facing = Number(faceS || 1);
  const s = place(newFight({ chars: [as, as] }), facing > 0 ? 400 : 700, facing > 0 ? 700 : 400), [f] = s.fighters, motion = createMotion(); run(s, 1);
  const { onCross } = rigOf(c).poses; puppet.spread(bonesOf(c, onCross, 1), onCross, 155 / sc);
  const root = puppet.root; root.scale.setScalar(sc / 100 / puppet.size);
  const win = what === 'win', show = () => { const p = motion.pose(s, f, c, { win }), eff = p.flip ? -f.facing : f.facing; root.position.set(f.x / 100, f.y / 100, 0); puppet.pose(bonesOf(c, p, 1, f.y / sc), p, eff, { cut: f.action === 'attack', held: win ? null : guardOf(f.action), nailed: nailsOf(f.action) }); springs.tick(); const [one] = castOf(s, [f], [p]); things.put(one, bonesOf(c, p, 1, f.y / sc), eff, sc / 100); };
  for (let i = 0; i < 40; i++) { run(s, 1); show(); }
  const hold = facing > 0 ? IN.RIGHT : IN.LEFT;
  if (what === 'walk') for (let i = 0; i < tick; i++) { tap(s, hold); show(); }
  else if (what === 'crouch') for (let i = 0; i < tick; i++) { tap(s, IN.DOWN); show(); }
  else if (what === 'jump') for (let i = 0; i < tick; i++) { tap(s, IN.UP); show(); }
  else if (what === 'turn') { s.fighters[1].x = f.x - facing * 300; for (let i = 0; i < tick; i++) { run(s, 1); show(); } }
  else if (what === 'block') { for (let i = 0; i < tick; i++) { Object.assign(f, { action: 'blockstun', stun: 60, held: 0 }); run(s, 1); show(); } }
  else if (what === 'hit') { Object.assign(f, { action: 'hitstun', actionTick: 0, stun: 60 }); for (let i = 0; i < tick; i++) { run(s, 1); show(); } }
  else if (win) for (let i = 0; i < tick; i++) { run(s, 1); show(); }
  else if (what === 'down') { Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 }); for (let i = 0; i < tick; i++) { run(s, 1); show(); } }
  else if (what === 'crucified') { Object.assign(f, { action: what, actionTick: 0 }); for (let i = 0; i < tick; i++) { run(s, 1); f.action = what; show(); } }
  else if (what !== 'idle') { Object.assign(f, { action: 'attack', moveId: what, actionTick: 0, moveConnect: null, y: c.moves[what].air ? 90 : 0 }); show(); for (let i = 0; i < tick; i++) { run(s, 1); show(); } }
  const x0 = w * (n % 4), y0 = h * Math.floor(n / 4), deep = new Float32Array(w * h).fill(-1e9), cx = f.x / 100;
  const D = 9, eye = 1.5;
  stage.add(root); stage.updateMatrixWorld(true);
  stage.traverse((m) => { if (!m.isMesh || !(m.visible && m.parent.visible)) return; m.skeleton?.update(); const flat = m.isSkinnedMesh ? null : m.material.color.clone().convertLinearToSRGB().toArray().map((x) => 255 * x), g = m.geometry, N = g.attributes.position.count, P = [], uv = g.attributes.uv;
    for (let i = 0; i < N; i++) { const v = new Vector3().fromBufferAttribute(g.attributes.position, i); if (!flat) m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); const z = D / (D - v.z); P.push([v, w / 2 + (v.x - cx) * z * 100 * K, h - 50 * K - (eye + (v.y - eye) * z) * 100 * K]); }
    const ix = g.index.array, L = new Vector3(-0.55, 0.65, 0.53), a = new Vector3(), b = new Vector3();
    for (let i = 0; i < ix.length; i += 3) { const [A, B, C] = [P[ix[i]], P[ix[i + 1]], P[ix[i + 2]]]; const area = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]); if (area >= 0) continue; // y down: front faces are negative
      const nrm = a.subVectors(B[0], A[0]).cross(b.subVectors(C[0], A[0])).normalize(), lit = 0.3 + 0.75 * Math.max(0, nrm.dot(L)), [ia, ib, ic] = [ix[i], ix[i + 1], ix[i + 2]];
      for (let y = Math.max(0, Math.ceil(Math.min(A[2], B[2], C[2]))); y <= Math.min(h - 1, Math.max(A[2], B[2], C[2])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); x <= Math.min(w - 1, Math.max(A[1], B[1], C[1])); x++) {
        const u = ((B[1] - x) * (C[2] - y) - (B[2] - y) * (C[1] - x)) / area, v = ((C[1] - x) * (A[2] - y) - (C[2] - y) * (A[1] - x)) / area, q = 1 - u - v; if (u < 0 || v < 0 || q < 0) continue;
        const z = u * A[0].z + v * B[0].z + q * C[0].z; if (z <= deep[y * w + x]) continue; deep[y * w + x] = z; const o = 3 * ((y0 + y) * w * cols + x0 + x), c = flat ? 0 : texel(u * uv.getX(ia) + v * uv.getX(ib) + q * uv.getX(ic), u * uv.getY(ia) + v * uv.getY(ib) + q * uv.getY(ic)); for (let k = 0; k < 3; k++) img[o + k] = Math.min(255, (flat ? flat[k] : paint[c + k]) * lit); } } });
  const p = motion.pose(s, f, c, { win }); for (const g of bonesOf(c, p, sc, f.y)) { const face = p.flip ? -f.facing : f.facing; for (let t = 0; t <= 1; t += 0.01) { const X = Math.round(x0 + w / 2 + face * (g.x1 + (g.x2 - g.x1) * t) * K), Y = Math.round(y0 + h - 50 * K - (f.y + g.y1 + (g.y2 - g.y1) * t) * K); if (Y >= y0 && Y < y0 + h && X >= x0 && X < x0 + w) img.set(g.id.includes('F') ? [0, 255, 120] : g.id.includes('B') ? [80, 160, 255] : [255, 255, 0], 3 * (Y * w * cols + X)); } }
}
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); const chunk = (n, d) => { const b = Buffer.concat([Buffer.from(n), d]), o = Buffer.alloc(b.length + 8); let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE((c ^ 0xffffffff) >>> 0, b.length + 4); return o; };
const TW = w * cols, TH = h * rowsN, raw = Buffer.alloc(TH * (1 + TW * 3)); for (let y = 0; y < TH; y++) Buffer.from(img.buffer, y * TW * 3, TW * 3).copy(raw, y * (1 + TW * 3) + 1); const hd = Buffer.alloc(13); hd.writeUInt32BE(TW, 0); hd.writeUInt32BE(TH, 4); hd[8] = 8; hd[9] = 2;
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
