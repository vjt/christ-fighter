import { FADE } from './player.js';

// The radio in the player: one piece at a time, in the place of the music of the pages, which is back when the page of the radio is left. This file comes with that page (app/radio.js).
// What it is given is `radio` in player.js: the piece that is here or on its way (`song`), the files that the game has, and the way to bring one.
export function createTuner({ song, files, patient, asks, chosen, off, time, dial }) {
  // The file of a piece: the one that the game has, or else it is brought, and nothing of it is kept, for they are many. He waits for it, so it is not what comes last on the line.
  const fileOf = (piece) => {
    const { file } = piece;
    if (!files.has(file)) files.set(file, patient(`music/${file}`, () => asks() === piece, {}, false).then((data) => { files.delete(file); return data; }));
    return files.get(file);
  };
  return {
    // This piece from its beginning, once, and then `over()`. Without one, silence.
    tune(piece, over) {
      dial({ piece, fileOf,
        // One that goes round has no end: at its second point it has been heard whole, and it goes away while it begins again, as the music does with a match. Another one is heard to the end of its file.
        begins(on, { duration }) {
          const { node, volume: { gain }, since } = on, { loop } = piece; on.lasts = loop ? loop[1] + FADE : duration;
          if (loop) { gain.setValueAtTime(piece.gain, since + loop[1]); gain.linearRampToValueAtTime(0, since + on.lasts); node.stop(since + on.lasts); }
          node.onended = () => { node.buffer = null; song.on = null; over(); };
        } });
    },
    // What the page shows, null while nothing is chosen: the piece, whether the music is `off` or the piece `lost`, and once it is heard, where it is and how long it lasts, in seconds.
    // A piece that did not come is not in `song` any more. Without a clock the browser gives no sound at all.
    get now() {
      const piece = chosen(), quiet = off(), at = time(); if (!piece) return null;
      return { piece, off: quiet, lost: !quiet && (at === undefined || song.piece !== piece), ...(song.on && { at: at - song.on.since, lasts: song.on.lasts }) };
    },
  };
}
