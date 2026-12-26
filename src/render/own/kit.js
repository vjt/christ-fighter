import { canvas, picture } from '../props.js';
import { worldToScreen } from '../view.js';

// Small things to draw with, for the files of this folder.
export const noise = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }; // 0 to 1, the same for the same number
export const INK = '#1c120a', TAU = 2 * Math.PI;
export const part = (t) => Math.max(0, Math.min(1, t)), smooth = (t) => t * t * (3 - 2 * t);
export const boneOf = (bones, id) => bones.find((b) => b.id === id);
export const inked = (g, wide = 1.4) => { g.strokeStyle = INK; g.lineWidth = wide; g.lineJoin = 'round'; g.stroke(); };
export const line = (g, color, wide, ...at) => { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.moveTo(at[0], at[1]); for (let i = 2; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]); g.stroke(); };
export const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
export const star = (g, r, thin, n = 4) => { g.beginPath(); for (let i = 0; i < 2 * n; i++) { const a = (i * Math.PI) / n, far = i % 2 ? r * thin : r; g.lineTo(far * Math.sin(a), -far * Math.cos(a)); } g.closePath(); };
// A picture of `w` by `h` units with (0, 0) in its middle, and to put it there: `k` its size, `a` how far it is turned, `dir` the way it looks.
const PX = 4;
export const painted = (name, w, h, paint) => picture(name, () => Object.assign(canvas(w * PX, h * PX, (g) => { g.scale(PX, PX); g.translate(w / 2, h / 2); g.lineCap = g.lineJoin = 'round'; paint(g); }), { units: [w, h] }));
export function put(ctx, view, img, x, y, k = 1, a = 0, dir = 1) { const c = worldToScreen(view, x, y), [w, h] = img.units, s = k * view.scale; ctx.save(); ctx.translate(c.sx, c.sy); ctx.scale(dir * s, s); if (a) ctx.rotate(a); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); }
// A soft light, from its middle out: `stops` of a gradient.
export const glow = (name, w, h, stops) => painted(name, w, h, (g) => { g.scale(1, h / w); const f = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); for (const [at, color] of stops) f.addColorStop(at, color); g.fillStyle = f; g.fillRect(-w / 2, -w / 2, w, w); });
// What it breaks into, in the `colors` it had: `n` bits that fly from there and fall.
export function drawBits(ctx, view, { x, y, dir = 0, colors, n = 7, size = 1, lasts }, t) {
  const k = view.scale; ctx.save(); ctx.globalAlpha = 1 - (t / lasts) ** 2; ctx.lineWidth = 1.2 * k; ctx.strokeStyle = INK;
  for (let i = 0; i < n; i++) { const a = 0.4 + (6.2 * i) / n, v = (2.4 + 1.8 * noise(i)) * size, c = worldToScreen(view, x + (v * Math.cos(a) + 0.8 * dir) * t, Math.max(3, y + (v * Math.sin(a) + 1.4) * t - 0.22 * t * t)), r = (3 + 2.4 * noise(i + 9)) * size * k; ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); for (let j = 0; j < 4; j++) ctx.lineTo(c.sx + r * Math.cos(j * 1.7 + 0.5 * t + i), c.sy + r * Math.sin(j * 1.7 + 0.5 * t + i)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
