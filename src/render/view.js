import { STAGE } from '../sim/constants.js';

// Uniform scale of the 960x540 view into the screen, centred.
export function computeView(cssW, cssH) {
  const scale = Math.min(cssW / STAGE.W, cssH / STAGE.H);
  return { scale, offX: (cssW - STAGE.W * scale) / 2, offY: (cssH - STAGE.H * scale) / 2 };
}

export function worldToScreen(view, x, y) {
  return { sx: view.offX + x * view.scale, sy: view.offY + (STAGE.FLOOR_Y - y) * view.scale };
}
