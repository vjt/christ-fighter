import { swipeDist } from '../input/gesture.js';

// How a special is done on the glass, drawn: the part of it where a swipe may begin, as the gestures have it, the buttons too, and a finger with an arrow for each way it may go.
const CREAM = '#f2e6c0', DARK = '#0b1026';
export const WAYS = { u: [0, -1], f: [1, 0], n: [0, 1], b: [-1, 0] }; // of each special, for who looks to the right

// Where the finger is put down: as far to the left as the arrow lets it, and so high that what is said beside it goes over the SUPER. `arm`: the end of an arrow, just beyond where the finger has to get to.
export function swipeMark({ swipeZone: { x }, buttons: { super: pill }, D }) { const arm = swipeDist(D) + 6; return { cx: x + arm + 6, cy: pill.y - 14, arm }; }

// `faint`: for the fight: smaller, without what goes round each line, and nearly not there.
export function drawSwipe(ctx, layout, faint = false) {
  const { x, y, w, h } = layout.swipeZone, { cx, cy, arm } = swipeMark(layout);
  const line = (width, path) => { for (const [color, more] of faint ? [[CREAM, 0]] : [[DARK, 3], [CREAM, 0]]) { ctx.strokeStyle = color; ctx.lineWidth = width + more; ctx.beginPath(); path(); ctx.stroke(); } };
  ctx.save(); ctx.lineJoin = 'round'; if (faint) ctx.globalAlpha *= 0.3;
  ctx.setLineDash([10, 7]); line(2, () => ctx.rect(x + 2, y + 2, w - 4, h - 4)); ctx.setLineDash([]); ctx.lineCap = 'round';
  if (faint) { ctx.translate(cx, cy); ctx.scale(0.8, 0.8); ctx.translate(-cx, -cy); }
  for (const [dx, dy] of Object.values(WAYS)) line(4, () => {
    const at = (along, aside) => [cx + dx * along - dy * aside, cy + dy * along + dx * aside];
    ctx.moveTo(...at(17, 0)); ctx.lineTo(...at(arm, 0)); ctx.moveTo(...at(arm - 7, -7)); ctx.lineTo(...at(arm, 0)); ctx.lineTo(...at(arm - 7, 7));
  });
  line(16, () => { ctx.moveTo(cx, cy); ctx.lineTo(cx + 21, cy + 21); }); // the finger comes from below, between two arrows
  ctx.strokeStyle = DARK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx + 1, cy + 1, 4.5, 0, Math.PI * 2); ctx.stroke(); // its nail
  ctx.restore();
}
