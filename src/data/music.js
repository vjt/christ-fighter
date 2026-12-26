// The music of each place, by its name, and of the pages that are no fight (`menu`): `file` is in assets/music/, `loop` from where to where it goes round, in seconds of the file: what is before the first point is the
// lead-in, heard once, what is after the second is never heard. `gain`: how loud, before the desk (audio/player.js): the files are at -18.6 LUFS, all six, and here they are as loud as a player wants them against the blows.
// A place without a piece is silent. Two places that have one piece are given the same line here: then it is read once for both.
// All of them were made with a model whose licence is not for commercial use: see the README. In the places the whole piece goes round, two minutes.
export const MUSIC = {
  menu: { file: 'menu', loop: [26.24, 3874889 / 48000], gain: 0.5 },
  stable: { file: 'stalla', loop: [0.1, 118.6], gain: 0.5 },
  workshop: { file: 'bottega', loop: [0.573, 5719739 / 48000], gain: 0.5 },
  pole: { file: 'polo', loop: [0.08, 120.08], gain: 0.5 },
  grotto: { file: 'grotta', loop: [0.1, 120], gain: 0.5 },
  golgotha: { file: 'golgota', loop: [0.285, 120.285], gain: 0.5 },
};
MUSIC.square = MUSIC.newsroom = MUSIC.school = MUSIC.observatory = MUSIC.convent = MUSIC.stable;
