// The music of each place of a fight: `file` is in assets/music/, `loop` from where to where it goes round, in seconds of the file: what is before the first point is the
// lead-in, heard once, what is after the second is never heard. `gain`: how loud, before the desk (audio/player.js).
// A place without a piece is silent.
export const MUSIC = {
  stable: { file: 'stalla', loop: [0.4, 96.4], gain: 0.355 }, // Tu scendi dalle stelle, an old free tune; the arrangement and its sounds are ours
};
