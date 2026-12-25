import { rigOf } from '../data/rigs/index.js';
import { STAGE } from '../sim/constants.js';
import { loadPicture } from './picture.js';
import { poseFor } from './poses.js';
import { solve } from './rig.js';
import { lay } from './rigs.js';
import { dustOf } from './supers.js';
import { fontOf, widthOf } from './words.js';

// What the scenes of the finishers are made with (finishers.js). A scene has one sheet of pictures, assets/finishers/<name>.webp; a thing of it is [x, y, w, h, pixels
// a unit]. `view`: of the stage or of the screen, the floor is at the same height in both.
export const sheetOf = (name) => loadPicture(`assets/finishers/${name}.webp`);
export const part = (v) => Math.max(0, Math.min(1, v));
export const smooth = (t) => t * t * (3 - 2 * t);
// What lands, what is pulled tight: from 1 it swings past 0 and back, less each time, and is still at the end. `t`: 0 to 1.
export const spring = (t) => (t <= 0 || t >= 1 ? 0 : Math.cos(9 * t) * (1 - t) * (1 - t));
// When all is done one small thing is still alive: once 40 ticks after the match is over, twice at 90. `e`: ticks since then; `lasts`: of one stir.
// From 0 to 1 and back in each: how far it is from rest.
const STIRS = [40, 90];
export function stir(e, lasts) {
  for (let i = 0; i < STIRS.length; i++) for (let k = 0; k <= i; k++) { const u = (e - STIRS[i] - k * (lasts + 2)) / lasts; if (u > 0 && u < 1) return 4 * u * (1 - u); }
  return 0;
}
// The two that are drawn, as a scene wants them: its own copies, the same two objects at every frame. `i`: his place among them.
export function copyOf(copies, i, f) { const mine = (copies[i] ??= {}); Object.assign(mine, f); mine.hidden = false; mine.front = false; mine.turn = 0; mine.scale = 1; mine.pressed = null; return mine; }

// How high over his feet the neck of somebody is, as he stands when he is finished. Each has his own: they are not equally tall, and one has a tail.
const necks = new Map();
export function neckOf(char) {
  if (!necks.has(char.id)) necks.set(char.id, solve(rigOf(char), poseFor({ action: 'finished', y: 0, vy: 0, crouching: false }, char, 0), char.stats.h / 200).find((bone) => bone.id === 'head').y1);
  return necks.get(char.id);
}

// The circle that somebody fits in, in the pose of an action: its middle, from the middle of his feet, and how far it goes from there. `hangs`: he is off the floor, and a tail is as long as it is.
const circles = new Map(), FLESH = 12, HIGH = 1000;
export function circleOf(char, action, hangs) {
  const key = `${char.id} ${action} ${hangs}`;
  if (!circles.has(key)) {
    const rig = rigOf(char), pose = lay(rig, poseFor({ action, y: 0, vy: 0, crouching: action === 'crouch' }, char, 0), { floor: hangs ? -HIGH : 0 }), at = solve(rig, pose, char.stats.h / 200).flatMap((b) => [[b.x1, b.y1], [b.x2, b.y2]]), middle = (i) => (Math.min(...at.map((p) => p[i])) + Math.max(...at.map((p) => p[i]))) / 2, x = middle(0), y = middle(1);
    circles.set(key, { x, y, r: Math.max(...at.map((p) => Math.hypot(p[0] - x, p[1] - y))) + FLESH });
  }
  return circles.get(key);
}

// One bone of who is drawn, by its name (figures/cast.js: `bones`): from the middle of his feet, x the way he looks.
export function boneOf(bones, id) { for (let i = 0; i < bones.length; i++) if (bones[i].id === id) return bones[i]; return null; }

// A thing with the middle of its foot at `x`, `up` over the floor. `size` times as big as it is painted; `wide` times as wide as that and as much less
// tall: squeezed, it weighs the same. `shown`: the part of its width that is there, from its left.
export function put(ctx, view, img, cell, x, up, size = 1, wide = 1, shown = 1) {
  if (img.naturalWidth === 0) return; // it has not come: the scene goes on without
  const k = (view.scale * size) / cell[4], w = cell[2] * k * wide, h = (cell[3] * k) / wide;
  ctx.drawImage(img, cell[0], cell[1], cell[2] * shown, cell[3], view.offX + x * view.scale - w / 2, view.offY + (STAGE.FLOOR_Y - up) * view.scale - h, w * shown, h);
}
// The same thing as it comes out of the floor: the part `out` of its height is over it, from its top.
export function risen(ctx, view, img, cell, x, size, out, flip = 1) {
  if (img.naturalWidth === 0 || out <= 0) return;
  const k = (view.scale * size) / cell[4], w = cell[2] * k, h = cell[3] * k * out;
  ctx.save(); ctx.translate(view.offX + x * view.scale, view.offY + STAGE.FLOOR_Y * view.scale); ctx.scale(flip, 1);
  ctx.drawImage(img, cell[0], cell[1], cell[2], cell[3] * out, -w / 2, -h, w, h);
  ctx.restore();
}
// A thing with its middle at a point, turned by `turn` radians, as much there as `alpha`. `flip`: -1, seen from its other side. `own`: the point of its cell
// that is there in the stead of its middle, and that it turns about.
export function turned(ctx, view, img, cell, x, up, size, turn = 0, alpha = 1, flip = 1, own = null) {
  if (img.naturalWidth === 0 || alpha <= 0) return;
  const k = (view.scale * size) / cell[4], w = cell[2] * k, h = cell[3] * k;
  ctx.save(); ctx.translate(view.offX + x * view.scale, view.offY + (STAGE.FLOOR_Y - up) * view.scale); ctx.rotate(turn); ctx.scale(flip, 1); ctx.globalAlpha = alpha;
  ctx.drawImage(img, cell[0], cell[1], cell[2], cell[3], own ? -own[0] * k : -w / 2, own ? -own[1] * k : -h / 2, w, h);
  ctx.restore();
}
// A puff of dust, its middle at a point, `r` units from side to side.
export function puff(ctx, view, x, up, r, alpha) {
  if (alpha <= 0) return;
  const k = view.scale;
  ctx.globalAlpha = alpha; ctx.drawImage(dustOf().img, view.offX + (x - r / 2) * k, view.offY + (STAGE.FLOOR_Y - up - r / 2) * k, r * k, r * k); ctx.globalAlpha = 1;
}
// A soft light of one colour, painted once: full in its middle, nothing at its rim. `rgb`: as '255, 211, 90'.
const lights = new Map();
function lightOf(rgb) {
  if (!lights.has(rgb)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, `rgba(${rgb}, 1)`); fade.addColorStop(1, `rgba(${rgb}, 0)`); g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    lights.set(rgb, cv);
  }
  return lights.get(rgb);
}
// It is added to what is there: its middle at a point, `r` units from side to side.
export function glow(ctx, view, rgb, x, up, r, alpha) {
  if (alpha <= 0) return;
  const k = view.scale;
  ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(lightOf(rgb), view.offX + (x - r / 2) * k, view.offY + (STAGE.FLOOR_Y - up - r / 2) * k, r * k, r * k);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
// A word written on a thing: its middle at a point of the stage, its letters `px` units high, made narrower if it is wider than `most` units.
// It leans by `turn` with what it is written on, and is `big` times its size while it slams. `edge`: the colour around the letters, or null.
export function written(ctx, view, text, x, up, px, most, fill, edge = null, turn = 0, big = 1) {
  const k = view.scale, font = fontOf(Math.round(px * k)), fit = Math.min(1, (most * k) / widthOf(ctx, font, text)) * big;
  ctx.save(); ctx.translate(view.offX + x * k, view.offY + (STAGE.FLOOR_Y - up) * k); ctx.rotate(turn); ctx.scale(fit, fit);
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (edge) { ctx.lineWidth = Math.max(2, px * 0.16 * k); ctx.strokeStyle = edge; ctx.strokeText(text, 0, 0); }
  ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
  ctx.restore();
}
