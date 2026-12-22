import { T } from '../data/strings.js';
import { drawTouchOverlay } from '../render/touch-overlay.js';
import { button, el, line } from './elements.js';

const KEPT = 'sb-guide';
// For which ways of playing the first screen has been seen, kept on the device; until the page is closed, on one that keeps nothing.
export function createGuide(store) {
  const seen = new Set();
  try { for (const w of (store?.getItem(KEPT) ?? '').split(' ')) if (w) seen.add(w); } catch { /* it is shown again */ }
  return {
    due: (way) => !seen.has(way),
    done(way) { seen.add(way); try { store?.setItem(KEPT, [...seen].join(' ')); } catch { /* until the page is closed */ } },
  };
}

// The commands, with what the player has in his hands: the screen before his first fight, and COMANDI. `out`: the button that goes on, or back.
export function guidePage({ hands, layout, out }) {
  return hands.way === 'touch' ? onGlass(layout, out) : onKeys(hands, out);
}

function onKeys(hands, out) {
  const caps = (...whats) => whats.map((w) => ({ cap: hands.all(w)[0] })), limb = (quick, strong) => [...caps(quick), T.quick, ...caps(strong), T.strong], g = T.guide;
  const stick = hands.way === 'pad';
  const columns = [
    [[g.move, stick ? [T.stick] : caps('left', 'right')], [g.jump, stick ? [T.dirs.up] : caps('up')], [g.crouch, stick ? [T.dirs.down] : caps('down')], [g.pause, [{ cap: hands.pause }]]],
    [[g.punches, limb('L', 'H')], [g.kicks, limb('K', 'KH')], [g.special, [...hands.how('n'), g.specialHow]], [g.throw, [...hands.how('throw'), g.throwHow]]],
  ];
  const both = el('div', 'columns');
  for (const rows of columns) { const dl = el('dl', 'keys'); for (const [what, how] of rows) dl.append(el('dt', '', what), line('dd', how)); both.append(dl); }
  const more = others(hands);
  return [el('h1', 'compact', T.commands), both, line('p', [`${g.super}:`, ...hands.how('super'), g.superHow]), line('p', [`${g.guard}:`, g.guardHow]), ...(more ? [el('p', 'hint', more)] : []), out];
}
// The other key of each thing; nothing for who has no other.
function others({ way, all }) {
  if (way !== 'keys') return null;
  const second = (...whats) => whats.map((w) => all(w)[1]).join(' ');
  return [`${T.guide.or} ${second('left', 'right', 'up', 'down')}`, `${second('L', 'H')} ${T.guide.punches.toLowerCase()}`, `${second('K', 'KH')} ${T.guide.kicks.toLowerCase()}`, `${second('super')} ${T.guide.super.toLowerCase()}`].join(', ');
}

// Where the words stand on the glass, in CSS px: each by the thing it speaks of. `y` is where they begin, or their middle (`up` 0.5), or their end (1); `to`: the side the lines lean on.
const GAP = 10;
export function placesOf({ R, left, right, top, pause, buttons: { light, both, super: pill }, stick: { center: c } }) {
  const ring = c.cx + R + GAP, edge = light.cx - light.r - GAP, half = pause.x + pause.w, far = 0.72 * R, wide = Math.min(230, edge - ring);
  return {
    guard: { x: left + GAP, y: top + GAP, w: pause.x - left - GAP },
    special: { x: half, y: top + GAP, w: right - half - GAP },
    super: { x: pill.x - GAP - 190, y: pill.y + pill.h / 2, w: 190, to: 'right', up: 0.5 },
    throw: { x: edge - wide, y: both.cy + 24, w: wide, to: 'right', up: 1 },
    out: { x: ring, y: both.cy + 30, w: edge - ring },
    move: { x: c.cx - R / 2, y: c.cy, w: R, to: 'center', up: 0.5 },
    jump: { x: c.cx - R / 2, y: c.cy - far, w: R, to: 'center', up: 0.5 }, crouch: { x: c.cx - R / 2, y: c.cy + far, w: R, to: 'center', up: 0.5 },
    left: { x: c.cx - far - 12, y: c.cy, w: 24, to: 'center', up: 0.5 }, right: { x: c.cx + far - 12, y: c.cy, w: 24, to: 'center', up: 0.5 },
  };
}
function onGlass(layout, out) {
  const g = T.guide, places = placesOf(layout), glass = el('canvas', 'glass'), k = Math.min(3, window.devicePixelRatio || 1), { both } = layout.buttons;
  glass.width = layout.w * k; glass.height = layout.h * k;
  const c = glass.getContext('2d'); c.scale(k, k); drawTouchOverlay(c, layout, null, { superReady: true });
  c.lineWidth = 4; c.strokeStyle = '#ffd54a'; // nobody finds it by himself
  c.beginPath(); c.arc(both.cx, both.cy, both.r + 6, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(both.cx - both.r - 6, both.cy); c.lineTo(places.throw.x + places.throw.w + 4, both.cy); c.stroke();
  const at = (e, { x, y, w, to = 'left', up = 0 }) => { Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, textAlign: to, transform: `translateY(${-100 * up}%)` }); return e; };
  const says = (place, what, how) => { const p = el('p', `at ${place}`); p.append(el('b', '', how ? `${what}: ` : what)); if (how) p.append(el('span', '', how)); return at(p, places[place]); };
  const foot = at(el('div', 'at out'), places.out); foot.append(out);
  return [glass, says('guard', g.guard, g.guardHow), says('special', g.special, `${T.swipe} ${g.swipeHow}`), says('super', g.super, g.superHow), says('throw', g.throw, `${T.spot}, ${g.throwHow}`),
    says('move', g.move), says('jump', g.jump), says('crouch', g.crouch), says('left', T.caps.ArrowLeft), says('right', T.caps.ArrowRight), foot];
}
