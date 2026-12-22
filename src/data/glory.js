// La Trasfigurazione, which everybody has: PUGNO FORTE and CALCIO FORTE together. He stands still for three seconds, in the pose of who has won, and then his next blow is worth
// more (`charged` in sim/status.js). Whatever he does before that, it is lost: so he can guard at once.
export const GLORY = {
  kind: 'glory', still: true, startup: 180, active: 0, recovery: 0, guard: 'mid', hitbox: null, cancel: [], pose: 'win', gives: { id: 'charged', ticks: 1 },
};
