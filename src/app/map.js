import { LADDER_ORDER } from '../data/roster.js';
import { T } from '../data/strings.js';
import { HOME, placeOf } from '../render/late.js';
import { loadPicture } from '../render/picture.js';
import { button, el, face } from './elements.js';

// The map of the places, with the two pages that are made of it: where a duel is fought, for who wants to choose, and the road of the Scala Santa.
// It is not in the first page: main.js asks for it when the title stands, and no page speaks of it before it is here. What it needs is in the first page, all of it:
// a file that fails for one that it needs is not asked for again by WebKit (../render/late.js).

// Where things are on the picture, in hundredths of its height, and its width is 200 of them. The middle of each drawing, in a box 34 wide and 23 high; in this order one goes round the map.
export const PLACES = { newsroom: [26.5, 31], golgotha: [80, 33.5], pole: [126, 33.5], workshop: [174, 33], school: [160, 64.5], stable: [108, 75], grotto: [40, 67] };
// The roads, from the edge of one drawing to that of another: where each begins, where it bends to, where it ends. The other way round it is the same road.
// They begin and end where the ink does, which is less wide than the box, and none goes over a drawing or through a name, also on the smallest phone, where the names
// are the largest (test/browser/map.phone.spec.js, which looks at the picture).
const ROADS = {
  'stable golgotha': [102.3, 67.8, 103.4, 43.5, 99.1, 40.3], 'golgotha pole': [95.5, 37.3, 103.2, 38.9, 107, 37.9], 'pole workshop': [142.1, 31.5, 156.6, 24.3, 169, 23.6], 'workshop school': [158.3, 40, 148.2, 37, 153.3, 56],
  'stable school': [123.7, 65.6, 131.3, 70.2, 143.8, 71.7], 'stable grotto': [91.8, 75.2, 70.2, 68.6, 53.2, 70.5], 'grotto newsroom': [47.7, 58.9, 58.9, 36.7, 41.2, 35.7], 'newsroom chest': [33, 23.3, 49.4, 14.7, 69.6, 76.6],
  'workshop stable': [165.4, 24.3, 121.1, 91, 120.6, 73.3], 'stable pole': [110.5, 65, 95.1, 43.4, 107.2, 39.3], 'golgotha workshop': [91.1, 26.5, 128.9, 14.2, 166.8, 28.6], 'pole school': [145.1, 39.9, 150.7, 40.5, 153.8, 55],
  'grotto school': [54.9, 74.2, 124.1, 49.2, 144.1, 70.9], 'stable newsroom': [91.9, 74.2, 91.2, 86.4, 36.4, 24.9], 'grotto chest': [55.2, 74.1, 58.2, 73.4, 62.8, 77],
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

// How it looks: here and not in css/style.css, which is in the first page.
const STYLE = `
/* The map: twice as wide as high, as large as the screen lets it be. What is on it is in hundredths of it; the title is ink, and the buttons stand in the corners of the screen.
   Until its picture is here, or if it does not come, it is plain parchment. */
.panel.map { --ink: #3a1a0a; --red: #b3121d; background: radial-gradient(#3a2213, #120a06 75%); }
.chart { position: relative; flex: none; width: min(98vw, 196vh); aspect-ratio: 2; border-radius: 1.5rem; background: radial-gradient(#efd9a4, #dcb878 60%, #a26a33 95%); }
.chart.painted { border-radius: 0; background: 50% / 100% 100% no-repeat; }
.chart .roads, .chart svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.chart path { fill: none; stroke-width: 1.1; stroke-linecap: round; }
.chart .ahead { stroke: #5a2a10; opacity: 0.6; }
.chart .walked { stroke: var(--red); stroke-width: 1.5; }
.chart .now { animation: drawn 1ms both; }
@keyframes drawn { from { opacity: 0; } }
/* drawn by the hand that drew the places: their ink, and the parchment with a little wash */
.chart .chest path { fill: #d6ba86; stroke: #4a2c10; stroke-width: 0.4; stroke-linejoin: round; }
.chart .chest .lid { fill: #cbab72; }
.chart .chest .shade { fill: #b8935a; }
.chart .chest .fine { fill: none; stroke-width: 0.25; }
.chart .chest .lock { fill: #a67f45; }
.panel .stop { position: absolute; box-sizing: border-box; width: 17%; height: 23%; min-width: 0; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ink); transform: translate(-50%, -50%); }
.panel .stop b { position: absolute; left: 50%; top: 92%; transform: translateX(-50%); font: 900 max(var(--small), 3.4vmin)/1.1 var(--font); white-space: nowrap; text-shadow: 0 0 0.2em #ecd9a8, 0 0 0.2em #ecd9a8; }
/* the name of the one that has a ring stands on a piece of parchment, and the ring stops there */
.panel .stop:is([aria-pressed="true"], .next, :focus) b { padding: 0 0.2em; border-radius: 0.2em; background: #dcc59a; text-shadow: none; }
.panel .stop:is([aria-pressed="true"], .next)::before { content: ""; position: absolute; inset: -6% -5% 2%; border: max(0.1875rem, 0.6vmin) solid var(--red); border-radius: 50%; box-shadow: 0 0 1rem 0.25rem rgba(255, 196, 60, 0.85); transform: rotate(-4deg); }
.panel .stop.next::before { animation: next 1s ease-in-out infinite; }
@keyframes next { 50% { opacity: 0.1; } }
@media (prefers-reduced-motion: reduce) { .chart .now, .panel .stop.next::before { animation: none; } }
.stop .faces { position: absolute; right: -10%; top: 30%; width: 72%; display: flex; flex-direction: row-reverse; }
.stop .faces span { position: relative; box-sizing: border-box; width: 50%; aspect-ratio: 1; margin-left: -6%; border: max(0.125rem, 0.3vmin) solid var(--ink); border-radius: 50%; background: #ecd9a8; }
.stop .faces canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }
.stop .faces .beaten canvas { filter: grayscale(1); opacity: 0.5; }
.stop .faces .beaten::after { content: ""; position: absolute; inset: -12%; background: linear-gradient(48deg, transparent 43%, #c1121f 44% 56%, transparent 57%), linear-gradient(-42deg, transparent 43%, #c1121f 44% 56%, transparent 57%); }
/* On parchment the light that moves is seen between two dark lines, and the ring inside it is as straight as they are. */
#ui:is([data-way="pad"], [data-way="keys"]) .stop:focus::before { inset: 0; transform: none; }
#ui:is([data-way="pad"], [data-way="keys"]) .stop:focus { box-shadow: 0 0 0 max(0.625rem, 1.5vmin) #1c0f08; }
.panel.map h1 { position: absolute; left: 50%; top: 3.75%; transform: translateX(-50%); color: var(--ink); line-height: 1; white-space: nowrap; }
/* The two lines stand close: on the smallest phone they end just above the ring round the crosses, or the lamp. */
.panel.map h1 small { display: block; font-size: max(var(--small), 3.4vmin); font-weight: 700; line-height: 1; }
.map .feet { position: absolute; left: calc(1rem + env(safe-area-inset-left, 0px)); right: calc(1rem + env(safe-area-inset-right, 0px)); bottom: max(0.875rem, env(safe-area-inset-bottom, 0px)); display: flex; align-items: flex-end; pointer-events: none; }
.map .feet button { pointer-events: auto; }
.map .feet [data-main] { margin-left: auto; }
.map .feet button:not([data-main]) { background: #1c0f08; }
.map .fps { position: absolute; left: calc(1rem + env(safe-area-inset-left, 0px)); bottom: max(0.875rem, env(safe-area-inset-bottom, 0px)); padding: 0 0.5rem; border-radius: 0.5rem; background: #1c0f08; opacity: 1; }
`;

export function createMap() {
  document.head.append(el('style', '', STYLE));
  const picture = loadPicture('assets/map.webp', true); // the page of the road shows it. Untold, the browser would hold it back behind the models that a match asks for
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
