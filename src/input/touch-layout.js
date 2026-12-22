const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r = Math.round;

// Screen sizes the layout is checked on (CSS px, landscape), with their safe-area insets.
const NO = { l: 0, r: 0, t: 0, b: 0 };
export const VIEWPORTS = [
  { w: 568, h: 320, insets: NO },
  { w: 667, h: 375, insets: NO },
  { w: 740, h: 360, insets: NO },
  { w: 800, h: 360, insets: NO },
  { w: 844, h: 390, insets: { l: 47, r: 47, t: 0, b: 21 } },
  { w: 915, h: 412, insets: NO },
  { w: 932, h: 430, insets: { l: 59, r: 59, t: 0, b: 21 } },
  { w: 1024, h: 768, insets: NO },
  { w: 1280, h: 720, insets: NO },
];

// Every result is rounded to an integer CSS px.
export function computeLayout({ w, h, insets = NO }) {
  const D = clamp(r(0.21 * h), 64, 104);
  const R = clamp(r(0.27 * h), 80, 120); // big on purpose: the thumb gets plenty of travel
  const left = insets.l, right = w - insets.r, top = insets.t, bottom = h - insets.b;
  const hud = top + r(0.18 * h);
  const disc = (dx, dy) => ({ cx: r(right - dx * D), cy: r(bottom - dy * D), r: r(D / 2) });
  // a 2x2 square: high row on top, low row below; light on the left, heavy on the right
  const light = disc(1.92, 1.84), heavy = disc(0.78, 1.84);
  const lowLight = disc(1.92, 0.70), lowHeavy = disc(0.78, 0.70);
  const between = (a, b) => ({ cx: r((a.cx + b.cx) / 2), cy: r((a.cy + b.cy) / 2), r: r(0.22 * D) });
  const quick = between(light, lowLight), strong = between(heavy, lowHeavy); // halfway between two of them: both at once. The quick ones are the throw, the strong ones the Trasfigurazione
  const pillH = r(Math.max(44, 0.6 * D));
  const superPill = {
    x: r(right - 1.35 * D - 0.65 * D), y: r(bottom - 1.84 * D - 0.5 * D - 10 - pillH), // 10 px above the high row
    w: r(1.3 * D), h: pillH,
  };
  const swipeX = r(0.55 * w);
  // the stick zone is the ring plus a margin above and to the right: a stray tap there must not send a full direction
  const sc = { cx: r(left + R + 16), cy: r(bottom - R - 8) }, pad = 0.6 * R;
  // Buttons keep off the notch and the rounded corners; a thumb does not: the zones go to the edge of the glass.
  const zy0 = Math.max(hud, r(sc.cy - R - pad));
  const zx1 = Math.min(swipeX, r(sc.cx + R + pad));
  return {
    w, h, insets, D, R, left, right, top, bottom, hud,
    buttons: { light, heavy, lowLight, lowHeavy, quick, strong, super: superPill },
    stick: {
      zone: { x: 0, y: zy0, w: zx1, h: h - zy0 },
      radius: R,
      // fixed centre: what the thumb sends depends only on where it is relative to this point
      center: sc,
    },
    swipeZone: { x: swipeX, y: hud, w: w - swipeX, h: h - hud },
    // on the clock: the words of the match (FINISCILO!) are drawn right below it, and are no button
    pause: { x: r(w / 2) - 22, y: top, w: 44, h: 44 },
  };
}

// How much of the screen the ring and the buttons cover, from each side of it.
export const coveredBy = ({ w, R, stick, buttons: { light } }) => ({ left: stick.center.cx + R, right: w - (light.cx - light.r) });

const inRect = (p, x, y) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
const inDisc = (b, x, y, pad) => (x - b.cx) ** 2 + (y - b.cy) ** 2 <= (b.r + pad) ** 2;

export function hitTest(layout, x, y) {
  const b = layout.buttons;
  for (const k of ['quick', 'strong']) if (inDisc(b[k], x, y, 0)) return k; // they lie on the edges of the others, so they are asked first
  for (const k of ['light', 'heavy', 'lowLight', 'lowHeavy']) if (inDisc(b[k], x, y, 4)) return k;
  if (inRect(b.super, x, y)) return 'super';
  if (inRect(layout.pause, x, y)) return 'pause';
  if (inRect(layout.stick.zone, x, y)) return 'stick';
  if (inRect(layout.swipeZone, x, y)) return 'swipe';
  return null;
}
