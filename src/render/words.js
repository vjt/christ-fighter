// The words of a fight, as in a comic: they come in, they are not only there.
import { FONT } from '../data/font.js';

const CREAM = '#fff3b0';
const fonts = new Map(); // the size of the letters in pixels -> what the canvas is told: made once for each
export function fontOf(px) { let f = fonts.get(px); if (!f) { f = `900 ${px}px ${FONT}`; fonts.set(px, f); } return f; }
// How wide a text is in a font: the canvas is asked once for each, and again when the letters of the game come in place of those of the device.
const widths = new Map(); // a font -> a text -> pixels
globalThis.document?.fonts?.addEventListener?.('loadingdone', () => widths.clear());
export function widthOf(ctx, font, text) {
  let of = widths.get(font); if (!of) widths.set(font, (of = new Map()));
  let w = of.get(text);
  if (w === undefined) { ctx.font = font; w = ctx.measureText(text).width; of.set(text, w); }
  return w;
}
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
  const k = view.scale, half = view.offX + 492 * k, here = Math.min(1, (t + 1) / TITLE.come), n = Math.max(0, Math.min(text.length, t - TITLE.first + 1));
  ctx.save();
  ctx.transform(1, 0, TITLE.slant, 1, view.offX + (480 + side * 960 * (1 - here)) * k, view.offY + TITLE.y * k); // from here on: slanted, and from the middle of the band
  ctx.fillStyle = bandOf(color); ctx.fillRect(-half, (-TITLE.h / 2) * k, 2 * half, TITLE.h * k); // from side to side of the screen, and a little more: it is slanted
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'; ctx.fillRect(-half, (TITLE.h / 2 - 7) * k, 2 * half, 7 * k);
  const font = fontOf(Math.round(TITLE.px * k)), x = -widthOf(ctx, font, text) / 2; // of the whole name: every letter stays where it was written
  ctx.font = font; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, TITLE.px * 0.14 * k); ctx.strokeStyle = '#000'; ctx.strokeText(startsOf(text)[n], x, 0);
  ctx.fillStyle = CREAM; ctx.fillText(startsOf(text)[n], x, 0);
  ctx.restore();
}

// A word with a black edge, its middle at a point of the screen: `big` times its size, leaning by `tilt` radians. `font`: from fontOf; `edge`: pixels of the black.
export function drawWord(ctx, text, x, y, font, edge, fill, big = 1, tilt = 0, alpha = 1) {
  const c = big * Math.cos(tilt), s = big * Math.sin(tilt);
  ctx.save();
  ctx.transform(c, s, -s, c, x, y); ctx.globalAlpha = alpha;
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = edge; ctx.strokeStyle = '#000'; ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
  ctx.restore();
}
