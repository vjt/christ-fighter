// The words of a fight, as in a comic: they come in, they are not only there.
import { FONT } from '../data/font.js';

const CREAM = '#fff3b0';
const fonts = new Map(); // the size of the letters in pixels -> what the canvas is told: made once for each
function fontOf(px) { let f = fonts.get(px); if (!f) { f = `900 ${px}px ${FONT}`; fonts.set(px, f); } return f; }
const bands = new Map(), DIM = 0.7; // a colour, '#rrggbb' -> the same, darker: the cream of the letters is read on every one of them, also on a white tunic
function bandOf(color) {
  let b = bands.get(color);
  if (!b) { const n = parseInt(color.slice(1), 16); b = `rgb(${Math.round((n >> 16) * DIM)}, ${Math.round(((n >> 8) & 255) * DIM)}, ${Math.round((n & 255) * DIM)})`; bands.set(color, b); }
  return b;
}
const starts = new Map(); // a text -> all its beginnings: made once for each
function startsOf(text) { let s = starts.get(text); if (!s) { s = Array.from({ length: text.length + 1 }, (_, n) => text.slice(0, n)); starts.set(text, s); } return s; }

// The name of a super: on a band of the colour of who does it, slanted, low on the screen, where no body is hidden by it. The band comes in from his side
// (`side`: -1 the left, 1 the right) and the name is written a letter a tick. `t`: ticks since the super began; Infinity: all of it, at once.
const TITLE = { y: 478, h: 58, px: 44, slant: -0.2, come: 4, first: 4 }; // frame units; ticks for the band to come in; the tick of the first letter
export function drawTitle(ctx, view, text, color, t, side) {
  const k = view.scale, here = Math.min(1, (t + 1) / TITLE.come), n = Math.max(0, Math.min(text.length, t - TITLE.first + 1));
  ctx.save();
  ctx.transform(1, 0, TITLE.slant, 1, view.offX + (480 + side * 960 * (1 - here)) * k, view.offY + TITLE.y * k); // from here on: slanted, and from the middle of the band
  ctx.fillStyle = bandOf(color); ctx.fillRect(-720 * k, (-TITLE.h / 2) * k, 1440 * k, TITLE.h * k);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'; ctx.fillRect(-720 * k, (TITLE.h / 2 - 7) * k, 1440 * k, 7 * k);
  ctx.font = fontOf(Math.round(TITLE.px * k)); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const x = -ctx.measureText(text).width / 2; // of the whole name: every letter stays where it was written
  ctx.lineWidth = Math.max(2, TITLE.px * 0.14 * k); ctx.strokeStyle = '#000'; ctx.strokeText(startsOf(text)[n], x, 0);
  ctx.fillStyle = CREAM; ctx.fillText(startsOf(text)[n], x, 0);
  ctx.restore();
}
