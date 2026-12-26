import { DYES, FLAT } from './dyes.js';

// A flat picture of somebody in one of his other sets, painted once: the same sums as those of the bodies in 3D (figures/solid/scene.js), there for each point of each frame. This file is asked for
// when somebody is in one, and not before.

const LINEAR = Float32Array.from({ length: 256 }, (_, v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)), FINE = 4095;
const SCREEN = Uint8ClampedArray.from({ length: FINE + 1 }, (_, i) => { const v = i / FINE; return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055); });
const lightOf = (hex) => [1, 3, 5].map((at) => LINEAR[parseInt(hex.slice(at, at + 2), 16)]);

// `px`: the points of a picture, as a canvas gives them; `colours`: of the parts, see dyes.js. `share(i, w)`: writes in `w` how much of point `i` is on each of the parts.
// How light a part usually is (`usual`) is measured on the picture itself; the last of them is of what lies on none of the first three.
// It takes a phone longer than a frame: so it is a generator, which stops after every `STEP` points, for whoever has something else to do.
export const STEP = 512; // few: the first ones, before the browser has compiled this, take thirty times as long as the others
export function* dye(px, colours, share) {
  const w = [0, 0, 0, 0, 0], sum = [0, 0, 0, 0], all = [0, 0, 0, 0], n = px.length / 4;
  for (let i = 0; i < n; i++) {
    if (i % STEP === STEP - 1) yield;
    if (px[4 * i + 3] < 128) continue; share(i, w); const bright = LINEAR[Math.max(px[4 * i], px[4 * i + 1], px[4 * i + 2])];
    w[3] = w[4] * (1 - w[1]) * (1 - w[2]); for (let k = 0; k < 4; k++) { sum[k] += bright * w[k]; all[k] += w[k]; }
  }
  const usual = sum.map((s, k) => (s > 0 ? s / all[k] : 1)), to = colours.map((hex) => (hex ? lightOf(hex) : null));
  const shade = usual.slice(0, 3).map((own, k) => { const a = to[k] ? Math.min(1.5, Math.max(0.5, (own / Math.max(...to[k])) ** 0.25)) : 1; return LINEAR.map((v) => (Math.max(v, 0.001) / own) ** a); });
  for (let i = 0; i < n; i++) {
    if (i % STEP === STEP - 1) yield;
    const at = 4 * i; if (px[at + 3] === 0) continue; share(i, w); if (!(w[0] + w[1] + w[2] + w[3] + w[4] > 0)) continue;
    const top = Math.max(px[at], px[at + 1], px[at + 2]), over = Math.max(LINEAR[top], 0.001) * (((1 - w[1]) / usual[w[0] > 0 ? 0 : 3] + w[1] / usual[1]) * (1 - w[2]) + w[2] / usual[2]);
    for (let c = 0; c < 3; c++) {
      let v = LINEAR[px[at + c]];
      for (let k = 0; k < to.length; k++) if (to[k] && w[k] > 0) v += w[k] * (to[k][c] * (k < 3 ? shade[k][top] : over) - v);
      px[at + c] = SCREEN[Math.min(FINE, Math.round(v * FINE))];
    }
  }
}
const SLICE = 4, rest = () => new Promise((go) => { setTimeout(go); }); // ms at a time, a quarter of a frame: then the page has its turn, as after every picture that is read
async function slowly(steps) { for (let from = performance.now(); !steps.next().done;) if (performance.now() - from >= SLICE) { await rest(); from = performance.now(); } await rest(); }
// The points of a picture, unpacked beside the page where the browser can.
async function pointsOf(img) {
  await img.decode?.().catch(() => {}); const cv = document.createElement('canvas'), w = cv.width = img.naturalWidth, h = cv.height = img.naturalHeight, g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0); const all = g.getImageData(0, 0, w, h); cv.width = 0; await rest(); return all;
}
async function changed(all, id, set, share, flat) { await slowly(dye(all.data, DYES[id][set].map((color, part) => flat?.[set]?.[part] ?? color), share)); const cv = document.createElement('canvas'); cv.width = all.width; cv.height = all.height; cv.getContext('2d').putImageData(all, 0, 0); return cv; }

// The sheet of his pieces. `where`: which part each point of it is of (tools/art/cut.py): red, green and blue are the first three, and under them, as high again, is what lies over them.
export async function coatOf(img, id, set, where) {
  const { data: of } = await pointsOf(where), low = of.length / 2;
  return changed(await pointsOf(img), id, set, (i, w) => { const at = 4 * i, more = of[low + at] / 255; for (let k = 0; k < 3; k++) w[k] = of[at + k] / 255; w[3] = more * w[0]; w[4] = more * (1 - w[0]); }, FLAT[id]);
}
// The coils of la Madonna: her scales are what is blue there, the rest is their belly. `wide`: how much of the picture is of her, from its left.
export async function coilsOf(img, set, wide = img.naturalWidth) {
  const all = await pointsOf(img), px = all.data.slice();
  return changed(all, 'madonna', set, (i, w) => { w.fill(0); if (i % all.width >= wide) return; const blue = Math.max(0, Math.min(1, (px[4 * i + 2] - px[4 * i] + 8) / 24)); w[1] = blue; w[4] = 1 - blue; });
}
