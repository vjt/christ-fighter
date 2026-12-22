// The throw that everybody has: PUGNO VELOCE and CALCIO VELOCE together. It takes who guards. The same numbers for all; it reaches 40 past the edge of the body that
// throws. `w`: how wide that is.
export const throwOf = (w) => ({
  kind: 'throw', grab: true, startup: 5, active: 2, recovery: 25, damage: 90, chip: 0,
  knockdown: true, launch: { vx: 4, vy: 9 }, blockstun: 0, hitstop: 10, push: 0, guard: 'mid',
  hitbox: { x: (w / 2 + 40) / 2, y: 60, w: w / 2 + 40, h: 110 }, cancel: [], pose: 'grip', then: 'fling',
});
