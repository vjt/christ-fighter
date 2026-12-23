import { FONT, wood } from './brushes.js';

// The boards with words on them, in the places away from the stable. `g`: the canvas of a plane, in view units.
// The lines of what a board says: its words, as many to a line as have no more than `most` letters.
export const lines = (text, most) => text.split(' ').reduce((rows, word) => {
  if (rows.length && `${rows.at(-1)} ${word}`.length <= most) rows[rows.length - 1] += ` ${word}`; else rows.push(word);
  return rows;
}, []);

// A board with words on it, round (x, y): the pale wood and the dark letters of the one on the manger. `rows`: what it says, a line each; `size`: of its letters;
// `wide`: no wider than this; `turn`: how crooked it is; `tone`: its wood, darker where the night is.
export function board(g, rnd, x, y, rows, { size = 14, wide = 104, turn = -0.05, tone = [190, 160, 112] } = {}) {
  g.save(); g.translate(x, y); g.rotate(turn);
  g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(wide, Math.max(...rows.map((row) => g.measureText(row).width)) + size), h = (rows.length * 1.1 + 0.6) * size;
  wood(g, rnd, -w / 2, -h / 2, w, h, tone, 'x');
  g.fillStyle = '#2a1608';
  rows.forEach((row, i) => g.fillText(row, 0, (i - (rows.length - 1) / 2) * 1.1 * size + 0.5, w - size / 2));
  g.restore();
}
// The string a board hangs by, from a nail over its middle.
export function hung(g, x, y, half, up) {
  g.strokeStyle = 'rgba(24, 14, 8, 0.85)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - half, y); g.lineTo(x, y - up); g.lineTo(x + half, y); g.stroke();
  g.fillStyle = '#0c0806'; g.fillRect(x - 0.8, y - up - 0.8, 1.6, 1.6);
}
