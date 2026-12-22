import { IN } from '../sim/constants.js';

// dy is positive when the finger moved down the screen. The jump threshold is the largest
// on purpose: an accidental jump is the classic complaint about touch sticks.
export function stickBits(dx, dy, R) {
  let bits = 0;
  if (dx < -0.22 * R) bits |= IN.LEFT;
  if (dx > 0.22 * R) bits |= IN.RIGHT;
  if (dy < -0.55 * R) bits |= IN.UP;
  if (dy > 0.45 * R) bits |= IN.DOWN;
  return bits;
}
