import { FONT } from '../../data/font.js';
import { T } from '../../data/strings.js';

// The corridor of a state school at L'Aquila, in the evening before the holidays: paint of two colours that sixty years of backs and shoes have worn, two windows on the
// square, the closet of the brooms open, and the desk of the caretaker with his telephone. All of it is pictures (assets/arenas/school/), and one scale made them all: a metre
// on the wall is 96.5 units. Now and then somebody rings him, or a van goes by outside: by the clock of the place, never by chance.
T.callers = ['BONTEMPI', 'CINQUE IMPERIA']; // they come with the place, not with the first page
const WALL = 0.15, OPENING = [639, 1047]; // how near the wall is; the two windows, from side to side
const PHONE = [410.75, 314, 453.25, 341.5], [X, FOOT] = [(PHONE[0] + PHONE[2]) / 2, PHONE[3]];

// A call: two rings, and over the telephone the card of who it is, for as long as it takes to read it. They call in turn.
const CALLS = { first: 480, every: 2400, lasts: 270, rings: [[0, 70], [130, 200]] };
const HERE = [1, 0, 0, 1, 0, 0]; // as it stands
// Who is calling at that tick, and for how long he has been; or null. A sound of the bell, if there is one some day, begins where `since` is that of a ring.
export function callAt(t) {
  const n = Math.floor((t - CALLS.first) / CALLS.every), since = t - CALLS.first - n * CALLS.every;
  return n >= 0 && since < CALLS.lasts ? { who: n % T.callers.length, since } : null;
}
const ringing = (t) => { const call = callAt(t); return !!call && CALLS.rings.some(([from, to]) => call.since >= from && call.since < to); };
// It shakes on the desk: turned by three degrees at most, round the middle of its foot.
function shakes(t) {
  if (!ringing(t)) return undefined;
  const a = 0.052 * Math.sin(1.1 * t), [c, s] = [Math.cos(a), Math.sin(a)];
  return [c, s, -s, c, X - c * X + s * FOOT, FOOT - s * X - c * FOOT];
}
const INK = '#1a1517', PAPER = '#a0977d', HIGH = 28, TOP = PHONE[1] - 39; // of the card: how high it is, and where
const card = (who) => (g) => {
  g.font = `900 21px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(T.callers[who]).width + 18, l = X - w / 2, b = TOP + HIGH;
  const shape = (by) => { // smaller by so much on each side
    const [L, U, R, B] = [l + by, TOP + by, l + w - by, b - by]; g.beginPath(); g.moveTo(X, U);
    g.arcTo(R, U, R, B, 3.4 - by); g.arcTo(R, B, X, B, 3.4 - by); g.lineTo(X + 8 - by, B); g.lineTo(X, B + 8 - by); g.lineTo(X - 8 + by, B); g.arcTo(L, B, L, U, 3.4 - by); g.arcTo(L, U, X, U, 3.4 - by); g.closePath(); g.fill();
  };
  g.fillStyle = INK; shape(0); g.fillStyle = PAPER; shape(1.4);
  g.fillStyle = INK; g.fillText(T.callers[who], X, TOP + HIGH / 2 + 1);
};
// Two strokes on each side of it, while the bell sounds.
function strokes(g) {
  g.strokeStyle = 'rgba(226, 220, 196, 0.82)'; g.lineWidth = 1.5; g.lineCap = 'round';
  const y = PHONE[1] + 10, [rx, ry] = [(PHONE[2] - PHONE[0]) / 2, 20];
  for (const r of [1.12, 1.3]) for (const side of [0, Math.PI]) { g.beginPath(); g.ellipse(X, y, rx * r, ry * r, 0, side - 0.31, side + 0.31); g.stroke(); }
}

// The van comes from our right and leaves to our left. Every second one stops where its whole name is seen in a casement, with an easy brake, and goes on.
const VAN = { box: [622.8, 220.7, 834, 323], first: 1500, every: 4200, stands: 240, goes: 3, brake: 40 }; // `box`: where it stops; units a tick; the ticks it takes to stop, or to be under way
const gone = (t) => (t <= 0 ? 0 : t < VAN.brake ? (VAN.goes * t * t) / (2 * VAN.brake) : VAN.goes * (t - VAN.brake / 2)); // how far it is, so many ticks after it left
function drives(t) {
  const n = Math.floor((t - VAN.first) / VAN.every), since = t - VAN.first - n * VAN.every;
  if (n < 0) return null;
  const from = OPENING[1] - VAN.box[0] + 8, stops = n % 2 === 0, there = from / VAN.goes + (stops ? VAN.brake / 2 : 0); // when it is where it stops
  const x = stops ? gone(there - since) - gone(since - there - VAN.stands) : VAN.goes * (there - since);
  return VAN.box[2] + x > OPENING[0] - 8 ? [1, 0, 0, 1, x, 0] : null;
}

export default {
  id: 'school', music: 'school', back: WALL,
  planes: [
    { id: 'view', far: 0.55, clear: false, picture: 'view', box: [499, 119, 1188, 348.7], through: OPENING, sealed: true },
    { id: 'van', far: WALL, clear: true, picture: 'van', box: VAN.box, through: OPENING, sealed: true, moves: drives },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: WALL, clear: true, picture: 'wall', box: [-440, -280, 2040, 436] },
    { id: 'phone', far: WALL, clear: true, picture: 'phone', box: PHONE, moves: shakes },
    { id: 'bell', far: WALL, clear: true, seed: 1, box: [X - 32, TOP + HIGH, X + 32, FOOT], paint: strokes, moves: (t) => (ringing(t) ? HERE : null) },
    ...T.callers.map((_, i) => ({ id: `card-${i}`, far: WALL, clear: true, seed: 1, box: [X - 80, TOP - 1, X + 80, TOP + HIGH + 9], paint: card(i), moves: (t) => (callAt(t)?.who === i ? HERE : null) })),
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548] },
  ],
  lamps: [400, 1200].map((x) => ({ hook: [x, -20], cord: 146 })),
  lamp: { color: 0xb8bebb, glow: [[0, 'rgba(226, 244, 236, 0.5)'], [0.25, 'rgba(200, 228, 220, 0.18)'], [1, 'rgba(180, 214, 210, 0)']], reach: 200, steady: 0.8, waves: [[0.03, 9], [0.02, 3.1]], picture: 'lamp', box: [-63.6, 0, 63.6, 152], sway: [0.08, 78, 150], gutter: [0.6, 30, 40] }, // fluorescent tubes on two chains
  night: { sky: 0x98a5cd, bounce: 0.9 }, // the waxed floor sends back much of the lamps
};
