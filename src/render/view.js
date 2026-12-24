import { STAGE } from '../sim/constants.js';

export const FRAME = { W: 960, H: 540 }; // the picture at its full size, in units; the stage is wider, and seen through the camera

// Uniform scale of the frame into the screen, centred.
export function computeView(cssW, cssH) {
  const scale = Math.min(cssW / FRAME.W, cssH / FRAME.H);
  return { scale, offX: (cssW - FRAME.W * scale) / 2, offY: (cssH - FRAME.H * scale) / 2 };
}

export function worldToScreen(view, x, y) {
  return { sx: view.offX + x * view.scale, sy: view.offY + (STAGE.FLOOR_Y - y) * view.scale };
}

// The path of a rectangle with round corners. The canvas has one of its own, but not before Safari 16. `r`: half a side at most.
export function rounded(ctx, x, y, w, h, r) {
  const X = x + w, Y = y + h;
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(X, y, X, Y, r); ctx.arcTo(X, Y, x, Y, r); ctx.arcTo(x, Y, x, y, r); ctx.arcTo(x, y, X, y, r); ctx.closePath();
}

// What is drawn after this is turned about a point, clockwise where y goes down.
// He is pressed flat (figures/cast.js): so many times as wide and as tall, over a point, which stays.
export const pressedAt = (ctx, x, y, [wide, tall]) => { ctx.translate(x, y); ctx.scale(wide, tall); ctx.translate(-x, -y); };
export function aboutMiddle(ctx, x, y, angle) { ctx.translate(x, y); ctx.rotate(angle); ctx.translate(-x, -y); }
