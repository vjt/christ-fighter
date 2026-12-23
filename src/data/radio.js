import { MUSIC } from './music.js';
import { T } from './strings.js';

// What the radio plays (app/radio.js), one line a piece, in this order: how it is called, and the piece as in music.js. The pieces of the game are those that it has; a bonus track is heard here only, and
// has no loop. One more is one more file in assets/music/, at -18.6 LUFS as all of them are, and one more line here.
const bonus = (n) => ({ name: `BONUS TRACK #${n}`, piece: { file: `bonus-${n}`, gain: MUSIC.menu.gain } });
export const RADIO = [
  ...Object.entries(MUSIC).map(([where, piece]) => ({ name: { menu: 'IL MENU', ...T.places }[where], piece })),
  bonus(1),
  bonus(2),
  bonus(3),
  bonus(4),
  bonus(5),
  bonus(6),
  bonus(7),
];
// The words of its page, which come with it.
export const WORDS = {
  by: 'Musica di IvoErMejo. Zero pubblicità, zero rosari.',
  coming: 'ARRIVA…',
  lost: 'NON ARRIVA, PORCO DIO',
  off: 'VOTO DI SILENZIO', // of the piece that he has chosen, while the music is off
  hush: 'La musica è spenta', // beside the button that turns it on
};
