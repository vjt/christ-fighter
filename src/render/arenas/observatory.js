// An old observatory at night, seen from under its dome: the slit open on the stars, the telescope, the spiral stairs, and the cats who live there. All of it is pictures (assets/arenas/observatory/), and
// one scale made them all: a metre on the wall is 96.5 units. Two of the cats walk, one along the ledge and one down the stairs, never both at the same time; the others stay where they are and stir. All by the
// clock of the place, never by chance; and each knows where the fight is, and the nearest starts at a blow that shakes the stage.
const WALL = 0.15, OPENING = [681.04, 918.96]; // how near the wall is; the slit, from side to side
const QUIET = { x: 800, since: Infinity, at: 0 }; // nobody fights, or nobody wants to see it move
const ROUND = 9000; // ticks: then all that walks begins again, from where it was at the beginning

// What a cat does. `trips`: [from which tick, acts]; an act is [pose, for how many ticks, x, y, which way it looks]: 1 to our right, -1 to our left. Between two trips it rests where the last act left it: `at(t)` has then no pose.
function life(trips) {
  const all = [], ends = []; let now = 0, [, , x, y, way] = trips.at(-1)[1].at(-1);
  const act = (pose, ticks) => { all.push({ pose, x, y, way }); ends.push(now += ticks); };
  for (const [from, acts] of trips) { act(null, from - now); for (const [pose, ticks, ...there] of acts) { [x, y, way] = there; act(pose, ticks); } }
  act(null, ROUND - now);
  return (t) => { const n = t % ROUND; let a = 0, b = ends.length - 1; while (a < b) { const m = (a + b) >> 1; if (n < ends[m]) b = m; else a = m + 1; } return all[a]; };
}
const upTo = ([a, b], f) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i, i));

// The black and white one, on the ledge. The first twenty poses are his walk: in one round of them his paws go 31.2 units and so does he, so each stays where he puts it; in the eleven after them he sits down and looks at us.
// The night comes in at the slit and shines on that side of him, so he is painted twice: on his way to it, and from AWAY on with the light behind him. From TURN on he gets up and turns round.
const AWAY = 31, TURN = 62;
const LEDGE = 300.5, WEST = 530, STEP = 31.2 / 20, STEPS = 9 * 20 - 3, EAST = WEST + STEPS * STEP + 5.7;
function crosses(way) { // from one end of his way to the other
  let x = way > 0 ? WEST : EAST; const lit = way > 0 ? 0 : AWAY, at = (pose, ticks, look, far = 0) => { const act = [pose, ticks, x, LEDGE, look]; x += far * way; return act; };
  return [...upTo([0, 13], (n) => at(TURN + n, 5, -way, [2.3, 1.4, 2][n - 11])), ...upTo([3, STEPS + 2], (n) => at(lit + (n % 20), 2 + (n % 2), way, STEP)), ...upTo([20, 30], (n) => at(lit + n, 5, way))]; // the third pose is the one most like the end of the turn
}
const onLedge = life([[1100, crosses(1)], [3700, crosses(-1)], [5700, crosses(1)], [7000, crosses(-1)]]);

// The ginger one: down the stairs, a leap to the desk, where he lies down on the book; and back again to the step where he sits. The parts of his way, and in each its poses in order: [pose, where it has its place in the room].
// Those from 100 on are in a picture of their own, because they are higher.
const GINGER = {
  down: [[0, 331, 284], [1, 337, 302]],
  leap: [[2, 344, 302], [3, 346, 302], [4, 348, 302], [5, 353, 302], [6, 361, 302], [7, 369, 303], [8, 378, 304], [100, 383, 309], [101, 393, 315], [102, 408, 324], [103, 423, 336], [104, 434, 349], [105, 443, 351], [106, 450, 351], [107, 454, 350], [9, 456, 351], [10, 457, 351], [11, 458, 350], [12, 461, 351]],
  lies: [[13, 466, 350], [14, 468, 351], [15, 464, 351], [16, 459, 351], [17, 458, 353], [18, 467, 352], [19, 467, 351], [20, 467, 351], [21, 468, 351], [22, 468, 351], [23, 468, 351], [24, 469, 352]],
  wakes: [[25, 468, 352]],
  turns: [[26, 465, 353], [27, 464, 353], [28, 460, 352], [29, 457, 352], [30, 453, 352], [31, 455, 353], [32, 459, 353], [108, 464, 353], [109, 461, 353], [110, 457, 353], [111, 461, 353], [33, 467, 354]],
  back: [[34, 462, 351], [35, 457, 351], [36, 449, 351], [37, 437, 355], [38, 426, 356], [39, 417, 356], [112, 408, 355], [113, 401, 355], [114, 397, 355], [115, 388, 342], [116, 383, 338], [117, 378, 338], [118, 372, 321], [119, 367, 321], [120, 362, 321], [40, 354, 304], [41, 346, 301], [42, 341, 301], [43, 335, 292], [44, 330, 291], [45, 330, 288], [46, 331, 285]],
};
const SITS = GINGER.back.at(-1), SLEEPS = GINGER.lies.at(-1), HEAD_UP = GINGER.lies.at(-3), LEAP = [6, 6, 6, 5, 5, 5, 4, 3, 3, 3, 3, 3, 3, 4, 5, 6, 6, 6, 7];
const goes = (part, ticks, way = 1) => part.map(([pose, x, y], i) => [pose, ticks[i] ?? ticks, x, y, way]);
function turnsOnTheStep() { // in the mirror: from where he sits to where he begins to go down
  const turns = GINGER.turns.slice(2), [, first] = turns[0], drift = GINGER.down[0][1] - SITS[1] + turns.at(-1)[1] - first;
  return turns.map(([pose, x], i) => [pose, 7, SITS[1] - (x - first) + (drift * i) / (turns.length - 1), SITS[2], -1]);
}
const goesDown = () => [...turnsOnTheStep(), ...goes(GINGER.down, 7), ...goes(GINGER.leap, LEAP), ...goes(GINGER.lies, GINGER.lies.map((p) => (p === HEAD_UP ? 240 : 9)))];
const goesUp = () => [...goes([...GINGER.wakes, ...GINGER.turns], 7), ...goes(GINGER.back, 8, -1)];
const onStairs = life([[170, goesDown()], [3000, goesUp()], [4700, goesDown()], [8000, goesUp()]]);

// Who hears a blow at `at` first: of those who are at rest, the nearest.
const STAY = { black: [866, 297], white: [1238, 380], calico: [1338, 247], cream: [1458, 322], tortie: [-24, 322] }, WALKS = { tux: onLedge, ginger: onStairs };
const restsAt = (id, t) => { if (STAY[id]) return STAY[id][0]; const { pose, x } = WALKS[id](t); return pose === null ? x : null; };
function nearest(at, t) { let who = null, least = Infinity; for (const id of [...Object.keys(WALKS), ...Object.keys(STAY)]) { const x = restsAt(id, t); if (x !== null && Math.abs(x - at) < least) { least = Math.abs(x - at); who = id; } } return who; }
const START = 12, LOOKS = 80; // ticks: it jumps up a little, and looks for so long
const hears = (id, t, { since, at }) => since < LOOKS && nearest(at, t - since) === id;
const jumps = (since) => (since < START ? -5 * Math.sin((Math.PI * since) / START) : 0);

function tux(t, seen = QUIET) {
  const { x, y, way, pose } = onLedge(t); if (pose !== null) return [way, 0, 0, 1, x, y, pose];
  const heard = hears('tux', t, seen), far = (seen.x - x) * way; // the fight is before him, or behind his back: then he looks at us
  return [way, 0, 0, 1, x, y + (heard ? jumps(seen.since) : 0), heard && seen.since < 2 * START ? TURN + 1 : (way > 0 ? 0 : AWAY) + (heard ? 30 : far > 330 ? 28 : far > 150 ? 29 : 30)]; // at a blow he is half up, and then he looks at us
}
function ginger(t, seen = QUIET) {
  const { x, y, way, pose } = onStairs(t);
  if (pose !== null) return [way, 0, 0, 1, x, y, pose];
  const heard = hears('ginger', t, seen), rests = way > 0 ? SLEEPS : SITS; // on the desk he sleeps, on the step he sits
  return [way, 0, 0, 1, x, y + (heard ? jumps(seen.since) : 0), (heard && way > 0 ? HEAD_UP : rests)[0]];
}
const half = (up) => (t, seen) => { const is = ginger(t, seen); if ((is[6] >= 100) !== up) return null; is[6] %= 100; return is; }; // which of his two pictures
// One that stays: `does(t, seen)` is its pose, `awake` the one it has when it has heard something.
const stays = (id, awake, does) => (t, seen = QUIET) => { const heard = hears(id, t, seen); return [1, 0, 0, 1, STAY[id][0], STAY[id][1] + (heard ? jumps(seen.since) : 0), heard ? awake : does(t, seen)]; };
// `[from, pose]`, in order, once every so many ticks: which pose it is at `t`.
const turns = (every, list) => (t) => { const n = t % every; let pose = list[0][1]; for (const [from, is] of list) if (n >= from) pose = is; return pose; };
const tail = turns(520, [[0, 2], [60, 3], [72, 4], [104, 3], [116, 2], [126, 1], [138, 0], [176, 1], [188, 2], [330, 1], [342, 0], [362, 1], [374, 2]]);
const ear = turns(610, [[0, 0], [390, 1], [393, 2], [398, 1], [401, 0], [409, 1], [412, 2], [417, 1], [420, 0]]), yawn = turns(2900, [[0, 0], [1700, 3], [1706, 4], [1768, 3], [1774, 0]]);
const stretch = turns(2300, [[0, 0], [1250, 1], [1256, 2], [1370, 1], [1376, 0]]), wakes = turns(3100, [[0, 0], [2050, 1], [2230, 0]]);

// A star that falls, now here and now there: from which tick of the round, from where, and the slope of its way.
const FALLS = [[620, 745, 40, 0.42], [2480, 880, 25, -0.55], [4990, 720, 75, 0.3], [6610, 850, 60, -0.35]], FALL = 34, FAST = 4.6;
function star(t) {
  const n = t % ROUND, one = FALLS.find(([from]) => n >= from && n < from + FALL); if (!one) return null;
  const [from, x, y, slope] = one, way = Math.sign(slope), long = Math.hypot(1, slope), cos = way / long, sin = Math.abs(slope) / long, gone = (n - from) * FAST;
  return [cos, sin, -sin, cos, x + gone * cos, y + gone * sin, 0, Math.sin((Math.PI * (n - from + 0.5)) / FALL)];
}

export default {
  id: 'observatory', music: 'observatory', back: WALL,
  planes: [
    { id: 'sky', far: 0.6, clear: false, picture: 'sky', box: [532.54, -40, 1067.46, 297.57], through: OPENING, sealed: true },
    { id: 'star', far: 0.6, clear: true, picture: 'star', box: [-56, -3, 0.25, 3.25], poses: [1, 1], through: OPENING, moves: star },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: WALL, clear: true, picture: 'wall', box: [-440, -280, 2040, 436] },
    { id: 'black', far: WALL, clear: true, picture: 'black', box: [-13, -45, 13.25, 25], poses: [6, 1], moves: stays('black', 5, tail) },
    { id: 'tux', far: WALL, clear: true, picture: 'tux', box: [-42, -46, 34.25, 4], poses: [19, 4], moves: tux },
    { id: 'ginger', far: WALL, clear: true, picture: 'ginger', box: [-38, -48, 37, 2], poses: [8, 6], moves: half(false) },
    { id: 'ginger-up', far: WALL, clear: true, picture: 'ginger-up', box: [-39, -84, 37.875, 2.25], poses: [7, 3], moves: half(true) },
    { id: 'white', far: WALL, clear: true, picture: 'white', box: [-18, -46, 18.875, 2.75], poses: [6, 1], moves: stays('white', 5, (t) => yawn(t) || ear(t)) },
    { id: 'calico', far: WALL, clear: true, picture: 'calico', box: [-31, -37, 37.75, 4.875], poses: [4, 1], moves: stays('calico', 3, stretch) },
    { id: 'cream', far: WALL, clear: true, picture: 'cream', box: [-33, -30, 33.25, 3.125], poses: [3, 1], moves: stays('cream', 2, (t, { x }) => (x < 1130 ? 0 : 2)) },
    { id: 'tortie', far: WALL, clear: true, picture: 'tortie', box: [-22, -32, 23, 3], poses: [2, 1], moves: stays('tortie', 1, wakes) },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548] },
  ],
  lamps: [400, 1200].map((x) => ({ hook: [x, -40], cord: 168 })),
  lamp: { color: 0xd1b8a8, glow: [[0, 'rgba(255, 214, 150, 0.5)'], [0.25, 'rgba(255, 180, 100, 0.18)'], [1, 'rgba(255, 150, 70, 0)']], reach: 190, steady: 0.8, waves: [[0.03, 9], [0.02, 3.1]], picture: 'lamp', box: [-23.4, 0, 23.4, 176], sway: [0.1, 78, 150], gutter: [0.6, 30, 40] },
  night: { sky: 0x98a5cd, bounce: 1 }, // the waxed boards send back all of the lamps
};
