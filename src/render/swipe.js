import { swipeDist } from '../input/gesture.js';

// How a special is done on the glass, drawn: the part of it where a swipe may begin, as the gestures have it, the buttons too, and a hand with an arrow for each way its finger may go.
const CREAM = '#f2e6c0', DARK = '#0b1026';
export const WAYS = { u: [0, -1], f: [1, 0], n: [0, 1], b: [-1, 0] }; // of each special, for who looks to the right

// Where the finger is put down: as far to the left as the arrow lets it, and so high that what is said beside it goes over the SUPER. `arm`: the end of an arrow, just beyond where the finger has to get to.
export function swipeMark({ swipeZone: { x }, buttons: { super: pill }, D }) { const arm = swipeDist(D) + 6; return { cx: x + arm + 6, cy: pill.y - 14, arm }; }

// A hand with a finger out, in lines from its tip along the finger, `HAND`, and what parts the fingers that are closed, `FOLDS`.
const HAND = [[0, 2, 0, 25], [4, 17, 3.5, 26], [7.5, 19, 6, 25], [-6, 18, 0, 27]], FOLDS = [[3.7, 14.5, 3.7, 20], [7, 16.5, 7, 20.5]];

// In the commands the part is lighter than the rest: a line around it would go through the words. `faint`: for the fight, where there are none: a line around it, and the rest smaller, without what goes
// round each line, and nearly not there.
export function drawSwipe(ctx, layout, faint = false) {
  const { x, y, w, h } = layout.swipeZone, { cx, cy, arm } = swipeMark(layout);
  const line = (width, path) => { for (const [color, more] of faint ? [[CREAM, 0]] : [[DARK, 3], [CREAM, 0]]) { ctx.strokeStyle = color; ctx.lineWidth = width + more; ctx.beginPath(); path(); ctx.stroke(); } };
  const all = (lines) => { for (const [x0, y0, x1, y1] of lines) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); } };
  ctx.save(); ctx.lineJoin = 'round'; if (faint) ctx.globalAlpha *= 0.3;
  if (faint) { ctx.setLineDash([10, 7]); line(2, () => ctx.rect(x + 2, y + 2, w - 4, h - 4)); ctx.setLineDash([]); } else { ctx.fillStyle = 'rgba(242, 230, 192, 0.14)'; ctx.fillRect(x, y, w, h); }
  ctx.lineCap = 'round'; ctx.translate(cx, cy); if (faint) ctx.scale(0.8, 0.8);
  for (const [dx, dy] of Object.values(WAYS)) line(4, () => {
    const at = (along, aside) => [dx * along - dy * aside, dy * along + dx * aside];
    ctx.moveTo(...at(17, 0)); ctx.lineTo(...at(arm, 0)); ctx.moveTo(...at(arm - 7, -7)); ctx.lineTo(...at(arm, 0)); ctx.lineTo(...at(arm - 7, 7));
  });
  ctx.rotate(-Math.PI / 4); line(7, () => all(HAND)); // the hand comes from below, between two arrows
  ctx.strokeStyle = DARK; ctx.lineWidth = 1.3; ctx.beginPath(); all(FOLDS); ctx.stroke();
  ctx.restore();
}
