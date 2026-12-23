import { LADDER_ORDER } from '../data/roster.js';
import { T } from '../data/strings.js';
import { HOME, placeOf } from '../render/late.js';
import { loadPicture } from '../render/picture.js';
import { button, el, face } from './elements.js';

// The map of the places, with the two pages that are made of it: where a duel is fought, for who wants to choose, and the road of the Scala Santa.
// It is not in the first page: main.js asks for it when the title stands, and no page speaks of it before it is here. What it needs is in the first page, all of it:
// a file that fails for one that it needs is not asked for again by WebKit (../render/late.js).

// Where things are on the picture, in hundredths of its height, and its width is 200 of them. The middle of each drawing, in a box 34 wide and 23 high; in this order one goes round the map.
export const PLACES = { golgotha: [40, 29], pole: [100, 30], workshop: [160, 32], stable: [108, 64], grotto: [40, 67] };
// The roads, from the edge of one drawing to that of another: where each begins, where it bends to, where it ends. The other way round it is the same road.
// They begin and end where the ink does, which is less wide than the box, and none goes over a drawing or through a name, also on the smallest phone, where the names
// are the largest (test/browser/map.phone.spec.js, which looks at the picture).
const ROADS = {
  'stable golgotha': [92.7, 62.4, 74, 57, 57.7, 36.6], 'golgotha pole': [53, 29.6, 68, 20, 86.4, 27], 'pole workshop': [116.4, 29.6, 133, 23, 148, 33.2], 'workshop stable': [146, 37.8, 136.6, 42.8, 120.6, 63],
  'stable grotto': [92.8, 67.4, 72, 73, 51.6, 66], 'stable pole': [96.6, 57.6, 69, 49, 81.4, 33.4], 'golgotha workshop': [54.6, 31.6, 100, 71, 150, 32], 'workshop grotto': [146.4, 37.4, 98, 66, 49.8, 63],
  'stable chest': [92, 70.4, 81, 74, 77, 83], 'grotto chest': [53.4, 71.4, 60, 71.6, 62.8, 77],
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
    + '<g class="chest" transform="translate(69 83.6)"><path d="M-6 -.6 2.6 .2 2.6 5 -6 4.2Z"/><path class="shade" d="M2.6 .2 6 -1 6 3.6 2.6 5ZM2.6 .2C2.6 -3.2 3.6 -4.5 5 -4.4C5.9 -4.2 6 -2.4 6 -1Z"/><path class="lid" d="M-6 -.6C-6 -4 -5 -5.8 -3.6 -5.7L5 -4.4C3.6 -4.5 2.6 -3.2 2.6 .2Z"/><path class="fine" d="M-2.5 -5.5C-3.9 -5.6 -4.9 -3.9 -4.9 -.5V4.3M-1.7 -5.4C-3.1 -5.5 -4.1 -3.8 -4.1 -.4V4.4M2.9 -4.7C1.5 -4.8 .5 -3.4 .5 0V4.8M3.7 -4.6C2.3 -4.7 1.3 -3.3 1.3 .1V4.9M-4.1 2 .5 2.4M-3.4-3.6 2-2.9M-3.8-2.2-.8-1.8M3.3 4 5.2.4M4.2 3.8 5.6 1.2M5 3.6 5.7 2.3M3.2 2.2 4-.1M3.3-1.6 4.3-3.6M4.2-1.4 5.2-3.2M5-1.3 5.6-2.4M-8.2 4.6H-6.7M-5.6 5.2-2.6 5.5M-1.6 5.7H1.4M3.4 5.6 6 4.6M6.8 4.2H8.4"/><path class="lock" d="M-2.7-.9-.7-.7V1.5L-2.7 1.3ZM-1.7 0V.7"/></g></svg>';
}

export function createMap() {
  const picture = loadPicture('assets/map.webp', true); // the page of the road shows it. Untold, the browser would hold it back behind all of the models, if they are asked for before it is here
  // The map with its title and these stops on it: `stop(place)` makes each, and `who(place)` says whose faces are there, { id, beaten }.
  function chart(head, stops, at, stop, who) {
    const c = el('div', 'chart'), roads = el('div', 'roads'), show = () => { c.className = 'chart painted'; c.style.backgroundImage = `url("${picture.src}")`; };
    if (picture.complete && picture.naturalWidth) show(); else picture.addEventListener('load', show, { once: true }); // until then, plain parchment
    roads.innerHTML = drawing(stops, at); c.append(roads);
    for (const [place, [x, y]] of Object.entries(PLACES)) {
      const s = stop(place), faces = el('span', 'faces'); Object.assign(s.style, { left: `${x / 2}%`, top: `${y}%` });
      for (const { id, beaten } of who(place)) { const f = el('span', beaten ? 'beaten' : ''); f.append(face(id)); faces.append(f); }
      s.append(faces, el('b', '', T.places[place])); c.append(s);
    }
    c.append(head); return c;
  }
  const feet = (...what) => { const f = el('div', 'feet'); f.append(...what); return f; };
  return {
    // Where the match is fought: at the home of who is fought until another is chosen. A touch on a place goes on from there at once; with the arrows (`moving`) one only chooses.
    places(s, { game: { config }, act, moving }) {
      const [, foe] = config.chars, chosen = placeOf(config.chars, config.place), main = button(T.go, () => act('fight'));
      s.className += ' map';
      s.append(chart(el('h1', 'compact', T.where), LADDER_ORDER.map((id) => HOME[id]), 0, (place) => {
        const b = button('', () => act(moving() ? 'place' : 'fight', { place }), 'stop');
        b.dataset.of = 'place'; b.setAttribute('aria-label', T.places[place]); b.setAttribute('aria-pressed', String(place === chosen)); if (place === chosen) b.dataset.first = '1';
        return b;
      }, (place) => (HOME[foe] === place ? [{ id: foe }] : [])), feet(button(T.back, () => act('back')), main));
      return main;
    },
    // The road of the Scala Santa: who is beaten, who is next, who waits. Who climbs it is not on it, nor does it pass by his home.
    road(s, { game: { ladder: { rungs, at } }, title }) {
      const main = button(T.next, () => { /* the page hears it */ }), { name, nick } = T.chars[rungs[at]], next = HOME[rungs[at]], head = el('h1', 'compact', title);
      s.className += ' map'; head.append(el('small', '', `${name} «${nick}»`));
      s.append(chart(head, rungs.map((id) => HOME[id]), at, (place) => el('div', place === next ? 'stop next' : 'stop'), (place) => rungs.map((id, i) => ({ id, beaten: i < at })).filter(({ id }) => HOME[id] === place)), feet(main));
      return main;
    },
  };
}
