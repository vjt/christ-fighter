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

// What is drawn after this is turned about a point, clockwise where y goes down.
export function aboutMiddle(ctx, x, y, angle) { ctx.translate(x, y); ctx.rotate(angle); ctx.translate(-x, -y); }
