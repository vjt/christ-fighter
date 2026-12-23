import { FONT } from '../data/font.js';
import { T } from '../data/strings.js';
import { swipeDist } from '../input/gesture.js';

// How a special is done on the glass, drawn: the part of it where a swipe may begin, as the gestures have it, the buttons too, and a hand with an arrow for each way its finger may go.
const CREAM = '#f2e6c0', DARK = '#0b1026';
export const WAYS = { u: [0, -1], f: [1, 0], n: [0, 1], b: [-1, 0] }; // of each special, for who looks to the right

// Where the finger is put down: as far to the left as the arrow lets it, and so high that what is said beside it goes over the SUPER. `arm`: the end of an arrow, just beyond where the finger has to get to.
export function swipeMark({ swipeZone: { x }, buttons: { super: pill }, D }) { const arm = swipeDist(D) + 9; return { cx: x + arm + 6, cy: pill.y - 14, arm }; }

// A hand with a finger out, in lines from its tip along the finger, and what parts the closed ones: so long and thin that no arrow is under it.
const HAND = [[0, 2, 0, 28], [3.6, 20, 3.2, 29], [6.3, 22, 5.4, 28], [-5.4, 21, 0, 30]], FOLDS = [[3.3, 17.5, 3.3, 23], [6.1, 19.5, 6.1, 23.5]];

// In the commands the part is lighter: a line around it would go through the words. `fight`: over the fight, for who has not read them: a line, and a word that says what it is for.
export function drawSwipe(ctx, layout, fight = false) {
  const { x, y, w, h } = layout.swipeZone, { cx, cy, arm } = swipeMark(layout), k = fight ? 0.8 : 1;
  const line = (width, path) => { for (const [color, more] of [[DARK, 3], [CREAM, 0]]) { ctx.strokeStyle = color; ctx.lineWidth = width + more; ctx.beginPath(); path(); ctx.stroke(); } };
  const all = (lines) => { for (const [x0, y0, x1, y1] of lines) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); } };
  ctx.save(); ctx.lineJoin = 'round'; ctx.fillStyle = CREAM; const { globalAlpha: whole } = ctx;
  if (fight) {
    ctx.globalAlpha = 0.3 * whole; ctx.strokeStyle = CREAM; ctx.lineWidth = 2; ctx.setLineDash([10, 7]); ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); ctx.setLineDash([]);
    ctx.globalAlpha = 0.7 * whole; ctx.font = `900 20px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.strokeStyle = DARK; ctx.lineWidth = 4;
    const at = cx + k * arm + 8, says = [`${T.guide.special}: ${T.swipe}`, at, cy, layout.right - at - 6]; ctx.strokeText(...says); ctx.fillText(...says);
  } else { ctx.globalAlpha = 0.14; ctx.fillRect(x, y, w, h); ctx.globalAlpha = whole; }
  ctx.lineCap = 'round'; ctx.translate(cx, cy); ctx.scale(k, k);
  for (const [dx, dy] of Object.values(WAYS)) line(4, () => {
    const at = (along, aside) => [dx * along - dy * aside, dy * along + dx * aside];
    ctx.moveTo(...at(17, 0)); ctx.lineTo(...at(arm, 0)); ctx.moveTo(...at(arm - 7, -7)); ctx.lineTo(...at(arm, 0)); ctx.lineTo(...at(arm - 7, 7));
  });
  ctx.rotate(-Math.PI / 4); line(6.5, () => all(HAND)); // the hand comes from below, between two arrows
  ctx.strokeStyle = DARK; ctx.lineWidth = 1.3; ctx.beginPath(); all(FOLDS); ctx.stroke();
  ctx.restore();
}
