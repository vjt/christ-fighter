import { getChar, ROSTER_ORDER } from '../data/roster.js';
import { T } from '../data/strings.js';
import { drawSwipe, swipeMark } from '../render/swipe.js';
import { drawTouchOverlay } from '../render/touch-overlay.js';
import { flurryOf, inTurn } from './card.js';
import { el, line } from './elements.js';

// The commands, with what the player has in his hands: the screen before every fight, and COMANDI. `out`: the button that goes on, or back; `rules`: the one that opens the next page, if there is one.
// `id`: with whom he plays, whose specials have names; null: it is not known yet.
export function guidePage({ hands, layout, out, rules, id = null }) {
  return hands.way === 'touch' ? onGlass(layout, out, rules, id) : onKeys(hands, out, rules);
}

// The next page: what nobody finds out by pressing, with who does it and how. Who has a move or a Raffica is read from the data.
export function rulesPage({ hands, back }) {
  const owners = (has) => ROSTER_ORDER.filter(has).map((id) => [T.chars[id].name, id]), dl = el('dl', 'keys'), add = (what, how) => dl.append(el('dt', '', what), line('dd', how));
  add(T.ruleNames.dizzy, [T.ruleHow.dizzy]); add(T.moves.glory, [...hands.how('glory'), T.about.glory]);
  add(T.flurry, owners((id) => flurryOf(id)).flatMap(([name, id], i) => [...(i ? ['·'] : []), name, ...inTurn(flurryOf(id), hands)]));
  for (const move of ['comignolo', 'moltiplica']) for (const [name, id] of owners((x) => getChar(x).moves[move])) add(T.moves[move], [name, ...hands.how(Object.entries(getChar(id).commands.special).find(([, m]) => m === move)[0]), T.ruleHow[move]]);
  return [el('h1', 'compact', T.rules), dl, back];
}

function onKeys(hands, out, rules) {
  const caps = (...whats) => whats.map((w) => ({ cap: hands.all(w)[0] })), limb = (quick, strong) => [...caps(quick), T.quick, ...caps(strong), T.strong], g = T.guide;
  const stick = hands.way === 'pad';
  const columns = [
    [[g.move, stick ? [T.stick] : caps('left', 'right')], [g.jump, stick ? [T.dirs.up] : caps('up')], [g.crouch, stick ? [T.dirs.down] : caps('down')], [g.pause, [{ cap: hands.pause }]]],
    [[g.punches, limb('L', 'H')], [g.kicks, limb('K', 'KH')], [g.special, [...hands.how('n'), g.specialHow]], [g.throw, [...hands.how('throw'), g.throwHow]]],
  ];
  const both = el('div', 'columns');
  for (const rows of columns) { const dl = el('dl', 'keys'); for (const [what, how] of rows) dl.append(el('dt', '', what), line('dd', how)); both.append(dl); }
  const more = others(hands), feet = el('div', 'row'); feet.append(...(rules ? [rules] : []), out);
  return [el('h1', 'compact', T.commands), both, line('p', [`${g.super}:`, ...hands.how('super'), g.superHow]), line('p', [`${g.guard}:`, g.guardHow]), ...(more ? [el('p', 'hint', more)] : []), feet];
}
// The other key of each thing; nothing for who has no other.
function others({ way, all }) {
  if (way !== 'keys') return null;
  const second = (...whats) => whats.map((w) => all(w)[1]).join(' ');
  return [`${T.guide.or} ${second('left', 'right', 'up', 'down')}`, `${second('L', 'H')} ${T.guide.punches.toLowerCase()}`, `${second('K', 'KH')} ${T.guide.kicks.toLowerCase()}`, `${second('super')} ${T.guide.super.toLowerCase()}`].join(', ');
}

// Where the words stand on the glass, in CSS px: each by the thing it speaks of. `y` is where they begin, or their middle (`up` 0.5), or their end (1); `to`: the side the lines lean on.
const GAP = 10;
export function placesOf(layout) {
  const { R, left, right, top, pause, buttons: { light, quick }, stick: { center: c } } = layout, { cx, cy, arm } = swipeMark(layout), long = 180, HALF = 12; // px: a name of a special, and half a line
  const ring = c.cx + R + GAP, edge = light.cx - light.r - GAP, half = pause.x + pause.w, far = 0.72 * R, wide = Math.min(230, edge - ring);
  return {
    guard: { x: left + GAP, y: top + GAP, w: pause.x - left - GAP },
    special: { x: half, y: top + GAP, w: right - half - GAP, to: 'right' },
    u: { x: cx - long / 2, y: cy - arm - 2, w: long, to: 'center', up: 1 }, n: { x: cx - long / 2, y: cy + arm + 2, w: long, to: 'center' }, // each at the end of its arrow
    f: { x: cx + arm + 6, y: cy + HALF, w: right - GAP - cx - arm - 6, up: 1 }, b: { x: cx - arm - 6 - long, y: cy + HALF, w: long, to: 'right', up: 1 },
    throw: { x: edge - wide, y: quick.cy + 24, w: wide, to: 'right', up: 1 },
    out: { x: ring, y: quick.cy + 30, w: edge - ring },
    rules: { x: c.cx - R, y: c.cy - R - GAP, w: 2 * R, to: 'center', up: 1 },
    move: { x: c.cx - R / 2, y: c.cy, w: R, to: 'center', up: 0.5 },
    jump: { x: c.cx - R / 2, y: c.cy - far, w: R, to: 'center', up: 0.5 }, crouch: { x: c.cx - R / 2, y: c.cy + far, w: R, to: 'center', up: 0.5 },
    left: { x: c.cx - far - 12, y: c.cy, w: 24, to: 'center', up: 0.5 }, right: { x: c.cx + far - 12, y: c.cy, w: 24, to: 'center', up: 0.5 },
  };
}
function onGlass(layout, out, rules, id) {
  const g = T.guide, places = placesOf(layout), glass = el('canvas', 'glass'), k = Math.min(3, window.devicePixelRatio || 1), { quick } = layout.buttons;
  glass.width = layout.w * k; glass.height = layout.h * k;
  const c = glass.getContext('2d'); c.scale(k, k); drawTouchOverlay(c, layout, null, { superReady: true }); drawSwipe(c, layout);
  c.lineWidth = 4; c.strokeStyle = '#f2e6c0'; // nobody finds it by himself
  c.beginPath(); c.arc(quick.cx, quick.cy, quick.r + 6, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(quick.cx - quick.r - 6, quick.cy); c.lineTo(places.throw.x + places.throw.w + 4, quick.cy); c.stroke();
  const at = (e, { x, y, w, to = 'left', up = 0 }) => { Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, textAlign: to, transform: `translateY(${-100 * up}%)` }); return e; };
  const says = (place, what, how) => { const p = el('p', `at ${place}`); p.append(el('b', '', how ? `${what}: ` : what)); if (how) p.append(el('span', '', how)); return at(p, places[place]); };
  // At each arrow the special of who plays; forward and back are said too, because they are not always right and left.
  const own = id && getChar(id).commands.special, arrow = (d, way) => { const p = el('p', `at ${d}`); if (!own) p.append(el('b', '', T.dirs[way])); else p.append(...(d === 'f' || d === 'b' ? [el('span', '', T.dirs[way]), el('br')] : []), el('b', '', T.moves[own[d]])); return at(p, places[d]); };
  const special = says('special', g.special, `${T.swipe} ${g.swipeHow}`); special.append(el('br'), el('span', '', g.swipeToo)); // two short lines: on the smallest phone a name stands beside the second
  const guard = says('guard', g.guard, g.guardHow); guard.append(el('br'), el('b', '', `${g.super}: `), el('span', '', g.superHow));
  const foot = at(el('div', 'at out'), places.out), more = at(el('div', 'at out'), places.rules); foot.append(out); more.append(rules ?? '');
  return [glass, guard, special, arrow('u', 'up'), arrow('f', 'forward'), arrow('n', 'down'), arrow('b', 'back'), says('throw', g.throw, `${T.spot}, ${g.throwHow}`),
    says('move', g.move), says('jump', g.jump), says('crouch', g.crouch), says('left', T.caps.ArrowLeft), says('right', T.caps.ArrowRight), more, foot];
}
