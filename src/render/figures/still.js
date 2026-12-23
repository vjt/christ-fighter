import { isHere, loadPicture } from '../picture.js';

// The two of the title, who wait and do nothing: one picture of them with their shadows, made of their models (test/browser/portraits.phone.spec.js). `left`, `top`, `w`, `h`:
// the part of the stage that is in it, in view units.
export const TITLE = { file: 'assets/title.webp', left: 470, top: 130, w: 660, h: 370 };

// `then()`: it is here.
export function createStill(then = () => {}) {
  const img = loadPicture(TITLE.file); img.addEventListener('load', then);
  return { ready: () => isHere(img), draw(ctx, view) { if (isHere(img)) ctx.drawImage(img, view.offX + TITLE.left * view.scale, view.offY + TITLE.top * view.scale, TITLE.w * view.scale, TITLE.h * view.scale); } };
}
