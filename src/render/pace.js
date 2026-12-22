// How fast the time of the fight goes against that of the screen: 1, and less where a moment is to be seen slowly.
// The simulation does not know of it: its ticks are the same ones.
// The K.O.: the stop of the last blow and the fall, at half speed.
export const KO_SLOW = 40; // ticks of the phase
export const paceOf = (state) => (state.phase === 'ko' && state.phaseTicks < KO_SLOW ? 0.5 : 1);
