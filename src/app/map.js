import { LADDER_ORDER } from '../data/roster.js';
import { T } from '../data/strings.js';
import { HOME } from '../render/late.js';
import { loadPicture } from '../render/picture.js';
import { button, el, face } from './elements.js';

// The map of the places, with the two pages that are made of it: where a duel is fought, for who wants to choose, and the road of the Scala Santa.
// It is not in the first page: main.js asks for it when the title stands, and no page speaks of it before it is here. What it needs is in the first page, all of it:
// a file that fails for one that it needs is not asked for again by WebKit (../render/late.js).

// Where things are on the picture, in hundredths of its height, and its width is 200 of them. The middle of each drawing, which is 34 wide and 23 high; in this order one goes round the map.
export const PLACES = { golgotha: [40, 29], pole: [100, 30], workshop: [160, 32], stable: [108, 64], grotto: [40, 67] };
// The roads, from the edge of one drawing to that of another: where each begins, where it bends to, where it ends. The other way round it is the same road.
// None goes through a name, also on the smallest phone, where the names are the largest (test/browser/map.phone.spec.js).
const ROADS = {
  'stable golgotha': [91, 59, 70, 54, 57, 38], 'golgotha pole': [58, 28, 70, 22, 82, 29], 'pole workshop': [118, 30, 130, 23, 142, 30], 'workshop stable': [140, 36, 137, 54, 126, 61],
  'stable grotto': [90, 67, 74, 73, 58, 68], 'stable pole': [91, 60, 67, 46, 82, 33], 'golgotha workshop': [57, 36, 100, 62, 140, 36], 'workshop grotto': [140, 36, 98, 64, 57, 62],
  'stable chest': [91, 69, 80, 74, 77, 83], 'grotto chest': [58, 72, 62, 74, 63.6, 78.4],
};
const STEP = 4.4, DRAWN = 1200; // from a dash to the next; and how long the last road takes to be drawn, in milliseconds

// The dashes of the road between two stops: the path of each. None from a stop to itself.
export function roadOf(from, to) {
  if (from === to) return [];
  const there = ROADS[`${from} ${to}`], back = ROADS[`${to} ${from}`]?.slice(), [x1, y1, cx, cy, x2, y2] = there ?? [...back.slice(4), ...back.slice(2, 4), ...back.slice(0, 2)];
  const long = (Math.hypot(x2 - x1, y2 - y1) + Math.hypot(cx - x1, cy - y1) + Math.hypot(x2 - cx, y2 - cy)) / 2, n = Math.max(1, Math.round(long / STEP)); // half a step is dash, and it ends with one
  const at = (t) => [[x1, cx, x2], [y1, cy, y2]].map(([a, b, c]) => +((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c).toFixed(2)).join(' ');
  return Array.from({ length: n }, (_, i) => `M${at(i / (n - 0.5))}L${at((i + 0.5) / (n - 0.5))}`);
}

// The roads through these stops to the chest: walked up to the stop `at`, and the last of those is drawn while one looks.
function drawing(stops, at) {
  const all = [...stops, 'chest'].slice(1).map((stop, i) => roadOf(stops[i], stop)), last = all[at - 1] ?? [], line = (cls, dashes) => (dashes.length ? `<path class="${cls}" d="${dashes.join('')}"/>` : '');
  return `<svg viewBox="0 0 200 100" aria-hidden="true">${line('ahead', all.slice(at).flat())}${line('walked', all.slice(0, Math.max(0, at - 1)).flat())}`
    + last.map((d, i) => `<path class="walked now" style="animation-delay:${Math.round((DRAWN * i) / last.length)}ms" d="${d}"/>`).join('')
    + '<g class="chest" transform="translate(69 83.6)"><path d="M-6-.8H6V4.8H-6Z"/><path class="lid" d="M-6-.8Q-6-5.6 0-5.6T6-.8Z"/><path class="gold" d="M-3.6-4.8V4.8M3.6-4.8V4.8M-1-.6H1V.8H-1Z"/></g></svg>';
}

export function createMap() {
  const picture = loadPicture('assets/map.webp');
  // The map with these stops on it: `stop(place)` makes each, and `who(place)` says whose faces are there, { id, beaten }.
  function chart(stops, at, stop, who) {
    const c = el('div', 'chart'), roads = el('div', 'roads'), show = () => { c.className = 'chart painted'; c.style.backgroundImage = `url("${picture.src}")`; };
    if (picture.complete && picture.naturalWidth) show(); else picture.addEventListener('load', show, { once: true }); // until then, plain parchment
    roads.innerHTML = drawing(stops, at); c.append(roads);
    for (const [place, [x, y]] of Object.entries(PLACES)) {
      const s = stop(place), faces = el('span', 'faces'); Object.assign(s.style, { left: `${x / 2}%`, top: `${y}%` });
      for (const { id, beaten } of who(place)) { const f = el('span', beaten ? 'beaten' : ''); f.append(face(id)); faces.append(f); }
      s.append(faces, el('b', '', T.places[place])); c.append(s);
    }
    return c;
  }
  const feet = (...what) => { const f = el('div', 'feet'); f.append(...what); return f; };
  return {
    // Where the match is fought: at the home of who is fought until another is chosen. A touch on a place goes on from there at once; with the arrows (`moving`) one only chooses.
    places(s, { game: { config }, act, moving }) {
      const [, foe] = config.chars, chosen = config.place ?? HOME[foe], main = button(T.go, () => act('fight'));
      s.className += ' map';
      s.append(chart(LADDER_ORDER.map((id) => HOME[id]), 0, (place) => {
        const b = button('', () => act(moving() ? 'place' : 'fight', { place }), 'stop');
        b.dataset.of = 'place'; b.setAttribute('aria-label', T.places[place]); b.setAttribute('aria-pressed', String(place === chosen)); if (place === chosen) b.dataset.first = '1';
        return b;
      }, (place) => (HOME[foe] === place ? [{ id: foe }] : [])), el('h1', 'compact', T.where), feet(button(T.back, () => act('back')), main));
      return main;
    },
    // The road of the Scala Santa: who is beaten, who is next, who waits. Who climbs it is not on it, nor does it pass by his home.
    road(s, { game: { ladder: { rungs, at } }, title }) {
      const main = button(T.next, () => { /* the page hears it */ }), { name, nick } = T.chars[rungs[at]], next = HOME[rungs[at]], head = el('h1', 'compact', title);
      s.className += ' map'; head.append(el('small', '', `${name} «${nick}»`));
      s.append(chart(rungs.map((id) => HOME[id]), at, (place) => el('div', place === next ? 'stop next' : 'stop'), (place) => rungs.map((id, i) => ({ id, beaten: i < at })).filter(({ id }) => HOME[id] === place)), head, feet(main));
      return main;
    },
  };
}
