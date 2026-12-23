// The music of each place, and of the pages that are no fight (`menu`): `file` is in assets/music/, `loop` from where to where it goes round, in seconds of the file: what is before the first point is the
// lead-in, heard once, what is after the second is never heard. `gain`: how loud, before the desk (audio/player.js).
// A place without a piece is silent. Two places that have one piece are given the same line here: then it is read once for both.
export const MUSIC = {
  menu: { file: 'menu', loop: [26.24, 3874889 / 48000], gain: 0.355 }, // made with a model whose licence is not for commercial use: see the README
  stable: { file: 'stalla', loop: [0.4, 96.4], gain: 0.355 }, // Tu scendi dalle stelle, an old free tune; the arrangement and its sounds are ours
};
