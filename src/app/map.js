import { T } from '../data/strings.js';
import { HOME, placeOf } from '../render/late.js';
import { isHere, loadPicture } from '../render/picture.js';
import { button, el, face } from './elements.js';
import { cross, FLIGHT, flight, near, room, unitOf } from './flight.js';
import { BOX, dashesOf, drawnOn, LARGE, roadsOf, WORLD } from './roads.js';

// The map of the places, with the two pages that are made of it: where a duel is fought, for who wants to choose, and the road of the Scala Santa.
// It is not in the first page: main.js asks for it when the title stands, and no page speaks of it before it is here.

const fileOf = (place, large) => `assets/map/${place}${large ? '' : '-small'}.webp`;
const PLACES = Object.keys(WORLD.places), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The drawings are kept as how much ink there is on each point, white where there is none: that takes a third of the bytes of a picture with holes in it. Here is what each shade becomes, so that on the parchment it is
// what a pen and its wash give there: thin ink is the wash, thick ink the pen, and the breath of the paper is nothing.
const SHADES = new Uint32Array(256).map((_, white) => {
  const d = Math.max(0, Math.min(1, (1 - white / 255 - 0.06) / 0.9)), wash = [0.66, 0.47, 0.27], pen = [0.17, 0.09, 0.04], on = [0.863, 0.778, 0.602];
  const seen = wash.map((v, i) => (d < 0.5 ? 1 - d * 2 * (1 - v) : v + (d * 2 - 1) * (pen[i] - v))), thick = 1 - Math.min(...seen);
  return seen.reduce((all, m, i) => all | (Math.round(thick ? Math.max(0, (on[i] * (m - 1 + thick)) / thick) * 255 : 0) << (8 * i)), Math.round(thick * 255) << 24);
});

// Drawn by the hand that drew the places: their ink, and the parchment with a little wash.
const CHEST = '<svg class="chest" viewBox="-9 -8 18 15" aria-hidden="true"><path d="M-6 -.6 2.6 .2 2.6 5 -6 4.2Z"/><path class="shade" d="M2.6 .2 6 -1 6 3.6 2.6 5ZM2.6 .2C2.6 -3.2 3.6 -4.5 5 -4.4C5.9 -4.2 6 -2.4 6 -1Z"/><path class="lid" d="M-6 -.6C-6 -4 -5 -5.8 -3.6 -5.7L5 -4.4C3.6 -4.5 2.6 -3.2 2.6 .2Z"/><path class="fine" d="M-2.5 -5.5C-3.9 -5.6 -4.9 -3.9 -4.9 -.5V4.3M-1.7 -5.4C-3.1 -5.5 -4.1 -3.8 -4.1 -.4V4.4M2.9 -4.7C1.5 -4.8 .5 -3.4 .5 0V4.8M3.7 -4.6C2.3 -4.7 1.3 -3.3 1.3 .1V4.9M-4.1 2 .5 2.4M-3.4-3.6 2-2.9M-3.8-2.2-.8-1.8M3.3 4 5.2.4M4.2 3.8 5.6 1.2M5 3.6 5.7 2.3M3.2 2.2 4-.1M3.3-1.6 4.3-3.6M4.2-1.4 5.2-3.2M5-1.3 5.6-2.4M-8.2 4.6H-6.7M-5.6 5.2-2.6 5.5M-1.6 5.7H1.4M3.4 5.6 6 4.6M6.8 4.2H8.4"/><path class="lock" d="M-2.7-.9-.7-.7V1.5L-2.7 1.3ZM-1.7 0V.7"/></svg>';

// How it looks: here and not in css/style.css, which is in the first page.
const STYLE = `
.panel.map { --ink: #3a1a0a; --red: #b3121d; background: radial-gradient(#3a2213, #120a06 75%); }
/* The world is as large as when the camera is near, and only its transform moves. What is on it is in units of it (--u: pixels to one). */
.world { position: absolute; left: 0; top: 0; width: calc(${WORLD.size[0]} * var(--u)); height: calc(${WORLD.size[1]} * var(--u)); transform-origin: 0 0; will-change: transform; }
.ground { position: absolute; left: 0; top: 0; width: 100%; height: 100%; will-change: transform; }
.map > .ground { left: 0.5vw; top: 0.75vh; width: 99vw; height: 98.5vh; }
.ground.plain { border-radius: 1.5rem; background: radial-gradient(#efd9a4, #dcb878 60%, #a26a33 95%); } /* until its picture is here, or if it does not come */
.world .roads { position: absolute; inset: 0; width: 100%; height: 100%; }
.roads path { fill: none; stroke: #5a2a10; stroke-width: 0.95; stroke-linecap: round; opacity: 0.6; }
.roads .walked { stroke: var(--red); stroke-width: 1.2; opacity: 1; }
.roads g { opacity: 0; } /* under the place that is next, now that it is large */
.world .dash { position: absolute; height: calc(1.2 * var(--u)); border-radius: 1rem; background: var(--red); transform-origin: calc(0.6 * var(--u)) 50%; }
.world .chest { position: absolute; width: calc(20 * var(--u)); height: calc(16.7 * var(--u)); transform: translate(-50%, -50%); }
.chest path { fill: #d6ba86; stroke: #4a2c10; stroke-width: 0.4; stroke-linejoin: round; }
.chest .lid { fill: #cbab72; }
.chest .shade { fill: #b8935a; }
.chest .fine { fill: none; stroke-width: 0.25; }
.chest .lock { fill: #a67f45; }
/* A place: its drawing with who lives there, and its name under it. */
.panel .stop { position: relative; box-sizing: border-box; flex: none; width: calc(${BOX[0]} * var(--u)); height: calc(${BOX[1]} * var(--u)); min-width: 0; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ink); }
.world .stop { position: absolute; transform: translate(-50%, -50%); }
.world .stop.next { width: calc(${BOX[0] * LARGE} * var(--u)); height: calc(${BOX[1] * LARGE} * var(--u)); z-index: 1; }
.stop .pic { position: absolute; inset: 0; will-change: transform; }
.stop .ink { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: 50% 100%; }
.stop .large + .ink { opacity: 0; }
.panel .stop b { position: absolute; left: 50%; top: calc(100% + 0.1em); transform: translateX(-50%); font: 900 max(var(--small), 3.4vmin)/1.1 var(--font); white-space: nowrap; text-shadow: 0 0 0.2em #ecd9a8, 0 0 0.2em #ecd9a8; }
/* the name of the one that has a ring stands on a piece of parchment, and the ring stops there */
.panel .stop:is([aria-pressed="true"], .next, :focus) b { padding: 0 0.3em; border-radius: 0.2em; background: #dcc59a; text-shadow: none; }
.panel .stop:is([aria-pressed="true"], .next) .pic::before { content: ""; position: absolute; inset: -6% -5% 1%; border: max(0.1875rem, 0.6vmin) solid var(--red); border-radius: 50%; box-shadow: 0 0 1rem 0.25rem rgba(255, 196, 60, 0.85); transform: rotate(-4deg); }
.panel .stop.next .pic::before { animation: next 1s ease-in-out infinite; }
@keyframes next { 50% { opacity: 0.1; } }
@media (prefers-reduced-motion: reduce) { .panel .stop.next .pic::before { animation: none; } }
.stop .faces { position: absolute; right: -8%; top: 34%; width: 72%; display: flex; flex-direction: row-reverse; }
.stop .faces span { position: relative; box-sizing: border-box; width: 50%; aspect-ratio: 1; margin-left: -6%; border: max(0.125rem, 0.3vmin) solid var(--ink); border-radius: 50%; background: #ecd9a8; }
.stop.next .faces span { width: 38%; }
.stop .faces canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }
.stop .faces .beaten canvas { filter: grayscale(1); opacity: 0.5; }
.stop .faces .beaten::after { content: ""; position: absolute; inset: -12%; background: linear-gradient(48deg, transparent 43%, #c1121f 44% 56%, transparent 57%), linear-gradient(-42deg, transparent 43%, #c1121f 44% 56%, transparent 57%); }
.map .none { opacity: 0; }
/* The title and the buttons do not move with the map: the title is written on a strip of the same parchment. */
.panel.map h1 { position: absolute; left: 50%; top: calc(max(0.375rem, 1.6vh) + env(safe-area-inset-top, 0px)); box-sizing: border-box; width: max-content; max-width: calc(100% - 1rem - 2 * max(env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))); transform: translateX(-50%); display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 0 0.6em; padding: 0.1em 1em 0.16em; border-radius: 0.25em; background: linear-gradient(#ecd8a8, #d9bd86); box-shadow: inset 0 0 0 0.09em var(--ink), inset 0 0 0 0.19em #ecd8a8, inset 0 0 0 0.24em rgba(58, 26, 10, 0.55), 0 0.15em 0.5em rgba(18, 10, 6, 0.6); color: var(--ink); line-height: 1.15; }
.panel.map h1 small { font-size: max(var(--small), 0.8em); font-weight: 700; }
.map .feet { position: absolute; left: calc(1rem + env(safe-area-inset-left, 0px)); right: calc(1rem + env(safe-area-inset-right, 0px)); bottom: max(0.875rem, env(safe-area-inset-bottom, 0px)); display: flex; align-items: flex-end; pointer-events: none; }
.map .feet button { pointer-events: auto; }
.map .feet [data-main] { margin-left: auto; }
.map .feet button:not([data-main]) { background: #1c0f08; }
.map .fps { position: absolute; left: calc(1rem + env(safe-area-inset-left, 0px)); bottom: max(0.875rem, env(safe-area-inset-bottom, 0px)); padding: 0 0.5rem; border-radius: 0.5rem; background: #1c0f08; opacity: 1; }
/* The row where one chooses: the parchment stands still, the places go by, and the one in the middle is large. They stand closer than they are wide: those beside the middle are smaller. */
.choice { --u: min(1.52vw, (100vh - 9.4rem) / ${BOX[1]}); position: absolute; inset: 0 1.2vw; display: flex; align-items: center; padding: 3rem calc(48.8vw - ${BOX[0] / 2} * var(--u)) 4.6rem; overflow: auto hidden; scrollbar-width: none; touch-action: pan-x; cursor: grab; -webkit-mask-image: linear-gradient(90deg, #0000 0.5%, #000 2.5% 97.5%, #0000 99.5%); mask-image: linear-gradient(90deg, #0000 0.5%, #000 2.5% 97.5%, #0000 99.5%); }
.choice::-webkit-scrollbar { display: none; }
.choice.holds { scroll-snap-type: x mandatory; }
.choice .stop { scroll-snap-align: center; margin: 0 0 1.6rem; }
.choice .stop + .stop { margin-left: calc(${-0.13 * BOX[0]} * var(--u)); }
.choice .stop[aria-pressed="true"] { z-index: 1; }
.choice .pic { transform-origin: 50% 100%; }
.choice b { transition: opacity 150ms; }
#ui[data-way="touch"] .stop { outline: none; }
/* On parchment the light that moves is seen between two dark lines, and the ring inside it is as straight as they are. */
#ui:is([data-way="pad"], [data-way="keys"]) .stop:focus .pic::before { inset: 0; transform: none; }
#ui:is([data-way="pad"], [data-way="keys"]) .stop:focus { box-shadow: 0 0 0 max(0.625rem, 1.5vmin) #1c0f08; }
`;

// `spare`: nothing is asked for that he may not need.
export function createMap({ spare }) {
  // The drawing of a place, for who looks from near (`large`) or not. The picture is asked for once; the canvas is there at once, and has its ink when that has come.
  const files = new Map(), drawn = new Map();
  function picture(file, first) { if (!files.has(file)) files.set(file, loadPicture(file, first)); return files.get(file); }
  function drawing(place, large = false) {
    const file = fileOf(place, large); if (drawn.has(file)) return drawn.get(file);
    const cv = el('canvas', large ? 'ink large' : 'ink'), img = picture(file, !large); drawn.set(file, cv);
    const show = () => {
      const w = cv.width = img.naturalWidth, h = cv.height = img.naturalHeight, g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const all = g.getImageData(0, 0, w, h), points = new Uint32Array(all.data.buffer); for (let i = 0; i < points.length; i++) points[i] = SHADES[points[i] & 255]; g.putImageData(all, 0, 0);
    };
    if (isHere(img)) show(); else img.addEventListener('load', show, { once: true });
    return cv;
  }
  document.head.append(el('style', '', STYLE));
  const sheet = loadPicture('assets/map/sheet.webp', true), kept = new Map(); // the page of the road shows it and the small drawings. Untold, the browser would hold them back behind the models that a match asks for
  sheet.className = 'ground plain'; sheet.alt = ''; const seen = () => { sheet.className = 'ground'; }; if (isHere(sheet)) seen(); else sheet.addEventListener('load', seen, { once: true });
  for (const place of PLACES) drawing(place);

  // The large drawings are not waited for. They come one at a time, those of `wanted` in their order, and none sets out while something is on its way that the match cannot be without. Each goes on the page (`stops`) when it is here.
  // With `spare` none is asked for that is not on the page: not that of the rung after this one, nor any when the page is gone.
  let wanted = [], stops = {};
  function ask(renderer, made = false) { // `made`: the page is being made, and is not there yet
    for (const place of wanted) {
      const file = fileOf(place, true), img = files.get(file), pic = stops[place]?.children[0], there = !!pic && (made || pic.isConnected);
      if (img && isHere(img)) { if (there && !pic.contains(drawing(place, true))) pic.prepend(drawing(place, true)); continue; } // to give it its ink takes a moment, which a fight has not
      if (img?.fails) continue; if (!img && (there || !spare) && !renderer.needs()) picture(file); return;
    }
  }
  const want = (places, renderer) => { wanted = places; ask(renderer, true); };
  function fill(stop, place, who) {
    const pic = el('span', 'pic'), faces = el('span', 'faces'); pic.append(drawing(place), faces);
    for (const { id, beaten } of who) { const f = el('span', beaten ? 'beaten' : ''); f.append(face(id)); faces.append(f); }
    stop.append(pic, el('b', '', T.places[place])); return stop;
  }
  const feet = (...what) => { const f = el('div', 'feet'); f.append(...what); return f; };

  return {
    frame: ask,
    // Where the match is fought: at the home of who is fought until another is chosen. The place in the middle of the row is chosen, and the button goes on from there; a touch on any goes on from that one at once; with the arrows (`moving`) one only chooses.
    places(s, { game, act, moving, renderer }) {
      const { config } = game, row = el('div', 'choice'), chosen = () => placeOf(config.chars, config.place), main = button(T.go, () => act('fight')), all = {};
      let aim = null, at = 0, held = false, dragged = false, notch = 0; // the place that the row is going to by itself; where it stands, in places; and what the mouse does with it
      for (const place of PLACES) {
        const b = all[place] = fill(button('', () => { if (moving()) go(place); else if (!dragged) act('fight', { place }); dragged = false; }, 'stop'), place, HOME[config.chars[1]] === place ? [{ id: config.chars[1] }] : []);
        b.dataset.of = 'place'; b.setAttribute('aria-label', T.places[place]); row.append(b);
      }
      function mark() { for (const [place, b] of Object.entries(all)) { const on = place === chosen(); b.setAttribute('aria-pressed', String(on)); if (on) b.dataset.first = '1'; else delete b.dataset.first; } }
      function choose(place) { game.dispatch({ type: 'place', place }); mark(); if (row.contains(document.activeElement)) all[place].focus({ preventScroll: true }); }
      const left = (i) => all[PLACES[i]].getBoundingClientRect().left, pitch = () => left(1) - left(0);
      function go(place) { aim = place; row.scrollLeft = at * pitch(); choose(place); row.scrollTo({ left: PLACES.indexOf(place) * pitch(), behavior: calm() ? 'auto' : 'smooth' }); } // from where it stood: a browser brings what has the focus into sight in one jump
      // how large each is, by how far it is from the middle; whose name is seen whole; and which one is chosen
      function look() {
        if (!row.isConnected) return; // a page that is gone still hears of its last scroll
        const step = pitch(); at = row.scrollLeft / step;
        for (const [i, place] of PLACES.entries()) { const [pic, name] = all[place].children, off = Math.abs(i - at); pic.style.transform = `scale(${(1 - 0.3 * Math.min(1, off) ** 1.2).toFixed(4)})`; name.classList.toggle('none', off * step + name.offsetWidth / 2 > row.clientWidth * 0.475); }
        const here = PLACES[Math.max(0, Math.min(PLACES.length - 1, Math.round(at)))]; if (aim === here) aim = null; if (!aim && here !== chosen()) choose(here);
        want(spare ? [chosen()] : PLACES.filter((_, i) => Math.abs(i - at) < 1.6), renderer);
      }
      row.addEventListener('scroll', look, { passive: true });
      // the mouse: the wheel goes one on at a notch, and it can take hold of the row
      row.addEventListener('wheel', (e) => { const to = PLACES[PLACES.indexOf(chosen()) + Math.sign(e.deltaY)]; if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.timeStamp - notch < 140) return; notch = e.timeStamp; if (to) go(to); }, { passive: true });
      row.addEventListener('pointerdown', (e) => { aim = null; dragged = false; held = e.pointerType === 'mouse'; });
      row.addEventListener('pointermove', (e) => { if (!held || !(e.buttons && (dragged ||= Math.abs(e.movementX) > 2))) return; row.classList.remove('holds'); row.scrollLeft -= e.movementX; });
      for (const t of ['pointerup', 'pointerleave']) row.addEventListener(t, () => { if (held && dragged) { go(chosen()); row.classList.add('holds'); } held = false; });
      s.className += ' map'; s.append(sheet, row, el('h1', 'compact', T.where), feet(button(T.back, () => act('back')), main)); stops = all; mark();
      new ResizeObserver(() => { row.classList.remove('holds'); aim = chosen(); row.scrollLeft = PLACES.indexOf(aim) * pitch(); look(); requestAnimationFrame(() => row.classList.add('holds')); }).observe(row); // from the next frame on: before, it would hold on to the first
      return main;
    },
    // The road of the Scala Santa: who is beaten, who is next, who waits. Who climbs it is not on it, nor does it pass by his home. The camera begins high over all of it, and goes down along the last stretch to who is next.
    road(s, { game: { ladder: { rungs, at } }, title, renderer }) {
      const main = button(T.next, () => { /* the page hears it */ }), { name, nick } = T.chars[rungs[at]], homes = rungs.map((id) => HOME[id]), next = homes[at], spot = WORLD.places[next], key = homes.join(), head = el('h1', 'compact', title), world = el('div', 'world'), all = {}, dashes = [];
      if (!kept.has(key)) kept.set(key, roadsOf(homes)); const ways = kept.get(key), last = at ? ways[at - 1] : [];
      s.className += ' map'; head.append(el('small', '', `${name} «${nick}»`));
      // the roads, and in <g> what of them the place that is next lies on when it is large; the last stretch is drawn while one looks
      const small = drawnOn(WORLD), large = drawnOn(WORLD, next), of = (roads) => roads.flatMap((line) => (line.length ? dashesOf(line, small) : [])), under = (dash) => dash.some(large), place = (e, [x, y]) => { Object.assign(e.style, { left: `calc(${x} * var(--u))`, top: `calc(${y} * var(--u))` }); return e; };
      const path = (cls, some) => some.length && `<path class="${cls}" d="${some.map((dash) => `M${dash.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}`).join('')}"/>`, both = (some) => [path('ahead', of(ways.slice(at)).filter(some)), path('walked', of(ways.slice(0, Math.max(0, at - 1))).filter(some))].filter(Boolean).join('');
      const box = el('div'), chest = place(el('div'), WORLD.chest); box.innerHTML = `<svg class="roads" viewBox="0 0 ${WORLD.size.join(' ')}" aria-hidden="true">${both((dash) => !under(dash))}<g>${both(under)}</g></svg>`; chest.className = 'chest'; chest.innerHTML = CHEST; world.append(sheet, box, chest);
      for (const [[x1, y1], [x2, y2]] of of([last]).filter((dash) => !under(dash))) { const d = place(el('i', 'dash'), [x1 - 0.6, y1 - 0.6]); Object.assign(d.style, { width: `calc(${Math.hypot(x2 - x1, y2 - y1) + 1.2} * var(--u))`, transform: `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)` }); dashes.push(d); world.append(d); }
      for (const one of PLACES) world.append(all[one] = place(fill(el('div', one === next ? 'stop next' : 'stop'), one, rungs.map((id, i) => ({ id, beaten: i < at })).filter(({ id }) => HOME[id] === one)), WORLD.places[one]));
      s.append(world, head, feet(main)); stops = { [next]: all[next] }; want([next, homes[at + 1]].filter(Boolean), renderer); // and that of the rung after this one: it is here when he comes to it

      let begun = 0, moves = [];
      const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, put = ([x, y, z]) => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${z.toFixed(5)})`, hide = (e, yes) => e.classList.toggle('none', yes);
      function stand() {
        const screen = [s.clientWidth, s.clientHeight], label = all[next].children[1]; if (!screen[0]) return;
        for (const m of moves) m.cancel(); moves = []; world.style.setProperty('--u', `${unitOf(screen)}px`);
        const page = { title: rect(head), main: rect(main) }, fixed = [page.title, page.main], ends = near(screen, WORLD.size, spot, { ...page, name: [label.offsetWidth, label.offsetHeight * 1.1] }); world.style.transform = put(ends);
        // the faces that lie neither under the title nor under the button; and the names that have room, the nearest first, of the places that one sees
        const off = (one) => Math.hypot(WORLD.places[one][0] - spot[0], WORLD.places[one][1] - spot[1]), others = PLACES.filter((one) => one !== next).sort((a, b) => off(a) - off(b)), faces = (one) => [...all[one].querySelectorAll('.faces span')].map(rect);
        for (const one of others) hide(all[one].querySelector('.faces'), faces(one).some((f) => fixed.some((r) => cross(f, r))));
        const inSight = (one) => { const { l, t, r, b } = rect(all[one]), x = (l + r) / 2, y = (t + b) / 2; return x > 0 && x < screen[0] && y > page.title.b && y < screen[1] && !(x > page.main.l && y > page.main.t); }, said = others.filter(inSight).map((one) => all[one].children[1]);
        const free = room(screen, said.map(rect), [...fixed, rect(label), ...PLACES.map((one) => rect(all[one])), ...PLACES.flatMap(faces)]), told = said.filter((_, i) => free[i]); for (const one of others) hide(all[one].children[1], !told.includes(all[one].children[1]));
        if (s.closest('[inert]')) { begun = 0; return; } // nobody sees it: the phone is upright. It begins when he turns it
        const now = performance.now(); begun ||= now; if (calm() || now - begun > FLIGHT) return;
        const { frames, large: grown, when } = flight(screen, WORLD.size, last, ends, spot, page), move = (e, keys, delay, duration) => { const m = e.animate(keys, { fill: 'backwards', delay, duration }); m.currentTime = now - begun; moves.push(m); }, comes = [{ opacity: 0 }, { opacity: 1 }], goes = [...comes].reverse(), pic = all[next].children[0];
        move(world, frames.map((v) => ({ transform: put(v) })), 0, FLIGHT); move(pic, grown.map((k) => ({ transform: `scale(${k / LARGE})` })), 0, FLIGHT); move(box.querySelector('g'), goes, FLIGHT * 0.5, 400);
        for (const e of [label, ...told]) move(e, comes, FLIGHT * 0.86, 300); for (const e of world.querySelectorAll('.faces.none')) move(e, goes, FLIGHT * 0.7, 300);
        for (const [i, d] of dashes.entries()) move(d, comes, when((i + 1) / (dashes.length + 1)), 90);
      }
      new ResizeObserver(stand).observe(s);
      return main;
    },
  };
}
