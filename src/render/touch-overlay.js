import { FONT } from '../data/font.js';
import { T } from '../data/strings.js';
import { drawSwipe } from './swipe.js';
import { rounded } from './view.js';


function disc(ctx, b, label, sub, D, pressed) {
  ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
  ctx.fillStyle = pressed ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = pressed ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = pressed ? '#ffffff' : 'rgba(255,255,255,0.75)';
  ctx.font = `800 ${0.19 * D}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, b.cx, b.cy + 0.1 * D);
  ctx.font = `700 ${0.165 * D}px ${FONT}`;
  ctx.fillText(sub, b.cx, b.cy - 0.15 * D);
}

// Two bars over the number of the clock; the whole square of the layout takes the tap.
export const PAUSE_BARS = { w: 5, h: 14, gap: 5, y: 5 };
function pauseBars(ctx, q) {
  const { w, h, gap, y } = PAUSE_BARS;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  for (const x of [q.x + q.w / 2 - gap / 2 - w, q.x + q.w / 2 + gap / 2]) {
    ctx.strokeRect(x, q.y + y, w, h); ctx.fillRect(x, q.y + y, w, h);
  }
}

// How much of the stick and of the buttons is there: from 1 to 0. In the last picture of a finisher they do nothing but skip it, and any finger does that: they
// leave it to be seen, in so many ticks, and are back with the next match.
const FADES = 12;
export const shownOf = ({ phase, phaseTicks, result }) => (phase === 'fatality' ? Math.max(0, 1 - phaseTicks / FADES) : phase === 'matchEnd' && result?.fatality ? 0 : 1);

// Drawn in CSS px over the whole canvas. Opacity stays low so a fighter behind a control is visible.
// `view` is the stage view; the overlay does not use it (controls live in screen space). `shown`: see above; the pause is always there. `hint`: how a special is done, for who has not done one yet.
export function drawTouchOverlay(ctx, layout, view, { superReady = false, stick = null, pressed = {}, shown = 1, hint = false } = {}) {
  void view;
  const { D, R } = layout;
  ctx.save();
  pauseBars(ctx, layout.pause);
  if (shown <= 0) { ctx.restore(); return; }
  if (shown < 1) ctx.globalAlpha = shown;
  if (hint) drawSwipe(ctx, layout, true);
  const c = layout.stick.center;
  ctx.beginPath(); ctx.arc(c.cx, c.cy, R, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = stick ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.18)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(c.cx + (stick ? stick.dx : 0), c.cy + (stick ? stick.dy : 0), R * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = stick ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.12)'; ctx.fill();
  const b = layout.buttons;
  disc(ctx, b.light, T.btnPunch, T.btnFast, D, !!pressed.light);
  disc(ctx, b.heavy, T.btnPunch, T.btnStrong, D, !!pressed.heavy);
  disc(ctx, b.lowLight, T.btnKick, T.btnFast, D, !!pressed.lowLight);
  disc(ctx, b.lowHeavy, T.btnKick, T.btnStrong, D, !!pressed.lowHeavy);

  for (const [t, on] of [[b.quick, pressed.light && pressed.lowLight], [b.strong, pressed.heavy && pressed.lowHeavy]]) { // the spots between two buttons: a link
    ctx.beginPath(); ctx.arc(t.cx, t.cy, t.r, 0, Math.PI * 2); ctx.fillStyle = on ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.28)'; ctx.fill();
  }

  const p = b.super;
  const lit = superReady || pressed.super;
  if (!lit) { ctx.restore(); return; } // the SUPER pill only shows up when the FEDE bar is full
  rounded(ctx, p.x, p.y, p.w, p.h, p.h / 2);
  ctx.fillStyle = lit ? 'rgba(255,214,90,0.55)' : 'rgba(255,255,255,0.08)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = lit ? 'rgba(255,214,90,0.95)' : 'rgba(255,255,255,0.25)'; ctx.stroke();
  ctx.fillStyle = lit ? '#fff' : 'rgba(255,255,255,0.5)';
  ctx.font = `800 ${0.2 * D}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(T.btnSuper, p.x + p.w / 2, p.y + p.h / 2);
  ctx.restore();
}
