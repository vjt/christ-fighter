// The throw that everybody has: PUGNO VELOCE and CALCIO VELOCE together. It takes who guards. The same numbers for all; it reaches 40 past the edge of the body that
// throws. `w`: how wide that is. `hold`: how he takes and throws him, if it is not with his hands: `{ pose, then, by }`, `by` the bone that holds.
export function throwOf(w, hold = {}) {
  const edge = w / 2 + 40, half = Math.floor(edge / 2); // from the middle of him, in whole numbers
  return {
    kind: 'throw', grab: true, startup: 5, active: 2, recovery: 25, damage: 90, chip: 0,
    knockdown: true, launch: { vx: 4, vy: 9 }, blockstun: 0, hitstop: 10, push: 0, guard: 'mid',
    hitbox: { x: edge - half, y: 60, w: 2 * half, h: 110 }, cancel: [], pose: 'grip', then: 'fling', ...hold,
  };
}
