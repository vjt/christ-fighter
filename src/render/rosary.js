import { getMove } from '../sim/moves.js';
import { worldToScreen } from './view.js';

// The rosary of la Madonna, a nunchaku while she strikes with it: it whirls round her hand, it is straight at the blow, and it whirls on. Over the bodies, for both of those who draw them.
export const LASHES = 'flail'; // the pose of a blow that is struck with it
const BEADS = 8, GAP = 6.6, CROSS = 12, R = 4.1; // units: from one bead to the next, from the last one to the middle of the cross, half a bead
const BACK = 270, DOWN = 5, ON = 450, STOPS = 18; // degrees: how far it comes, from hanging, over her head; under straight ahead at the blow; how far it goes on, until it hangs; ticks of that
const LATE = 1.6, SMEAR = 0.8; // ticks: how late its end is on its beginning, on the way; of the way that is seen behind it
const PX = 4, HALF = 11; // of the pictures: points for a unit, half their size

// How far tick `t` is from a blow that `lands`, and strikes for `active` ticks: 0 in all of them, the rosary is out as long as its box is.
const from = (t, lands, active) => Math.min(0, t - lands) + Math.max(0, t - lands - active + 1);
// Where it points then: degrees over straight ahead.
const turned = (off, lands) => (off < 0 ? BACK * (1 - Math.max(0, 1 + off / lands) ** 1.7) : -ON * (1 - (1 - Math.min(1, off / STOPS)) ** 2) * (1 - DOWN / ON)) - DOWN;
// Its beads and then its cross, from the hand: units ahead and up, and the way of the cross.
export function beadsOf(t, { startup, active }) {
  const off = from(t, startup, active), late = LATE * Math.min(1, Math.abs(off) / 2), out = []; let x = 0, y = 0, a = 0;
  for (let i = 0; i <= BEADS; i++) {
    a = (turned(off - (late * i) / BEADS, startup) * Math.PI) / 180; const far = i < BEADS ? GAP : CROSS;
    x += far * Math.cos(a); y += far * Math.sin(a); out.push({ x, y });
  }
  return { beads: out, a };
}

let made = null;
function paint() {
  const one = (draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 2 * HALF * PX; const g = cv.getContext('2d'); g.scale(PX, PX); g.translate(HALF, HALF); draw(g); return cv; };
  const ball = (r, dark, color, light) => one((g) => { for (const [c, x, q] of [['#1c120a', 0, r + 0.9], [dark, 0, r], [color, -0.12 * r, 0.82 * r], [light, -0.35 * r, 0.3 * r]]) { g.fillStyle = c; g.beginPath(); g.arc(x, x, q, 0, 2 * Math.PI); g.fill(); } });
  const cross = one((g) => { for (const [c, w] of [['#1c120a', 5.4], ['#d9a21b', 3.6], ['#ffe9a0', 1.3]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'square'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.moveTo(-2, -4.6); g.lineTo(-2, 4.6); g.stroke(); } });
  return { bead: ball(R, '#a8631a', '#f0b13c', '#fff0b8'), big: ball(R + 1, '#8f96a8', '#f3f0e6', '#ffffff'), cross };
}

export function drawRosary(ctx, view, cast) {
  for (const { f, body, bones } of cast) {
    if (f.action !== 'attack') continue;
    const m = getMove(f); if (m.pose !== LASHES) continue;
    const hand = bones.find((b) => b.id === 'armF_l'), k = view.scale, way = f.facing, at = worldToScreen(view, f.x + body.facing * hand.x2, f.y + hand.y2), t = f.actionTick, { beads, a } = beadsOf(t, m), h = HALF * k;
    const { bead, big, cross } = (made ??= paint()), [was, is] = [t - SMEAR, t].map((x) => (-turned(from(x, m.startup, m.active), m.startup) * Math.PI) / 180), far = (GAP * BEADS + CROSS) * k;
    ctx.save(); ctx.translate(at.sx, at.sy); ctx.scale(way, 1);
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.5)'; ctx.lineCap = 'round'; for (const [r, w] of [[far, 3], [0.72 * far, 2]]) { ctx.lineWidth = w * k; ctx.beginPath(); ctx.arc(0, 0, r, was, is); ctx.stroke(); } // the way it has just come
    ctx.strokeStyle = '#1c120a'; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(0, 0); for (const p of beads) ctx.lineTo(p.x * k, -p.y * k); ctx.stroke();
    for (let i = 0; i < BEADS; i++) ctx.drawImage(i === 4 ? big : bead, beads[i].x * k - h, -beads[i].y * k - h, 2 * h, 2 * h);
    ctx.translate(beads[BEADS].x * k, -beads[BEADS].y * k); ctx.rotate(-a); ctx.drawImage(cross, -h, -h, 2 * h, 2 * h);
    ctx.restore();
  }
}
