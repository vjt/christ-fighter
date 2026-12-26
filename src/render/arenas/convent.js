// The cloister of a poor convent at night, seen from inside its walk: whitewashed arches on a low wall, behind them the well, the kitchen garden and the other wing in the moonlight. All of it is pictures
// (assets/arenas/convent/), and one scale made them all: a metre on the wall is 96.5 units. One old friar lives there, and he is seen in two places at once: at the left he sweeps, and walks along behind the
// arches while he does it; at the right he rings the bell. By the clock of the place, never by chance.
const WALL = 0.15; // how near the wall is
const ARCHES = [-44, 1644]; // from the first arch to the last: what is behind the wall is seen through them only
const GROUND = 410; // the floor under him, where the walk goes out through the two arches without a low wall

// With the broom. One round of the 20 poses is a stroke out and back and two small steps, on which he goes 44.66 units: so each foot stays where he puts it.
// At each end of his way he turns round, his back to us. Half of that is in the picture, until his back is straight to us: the other half is the same in the mirror, backwards, and so it ends as it began. He goes on
// by MIDDLE units meanwhile, and as many again; and the turn begins BESIDE the place of his next step.
const ROUND = 20, STEP = 2.2331, FIRST = 13, LAST = 11, WEST = 338;
const SWEEPS = 5 * ROUND + LAST - FIRST + 1, POSE = 7, HALF = 9, TURN = 8, MIDDLE = 13, BESIDE = 4; // how many poses one way takes, and for how many ticks each is seen
const WAY = SWEEPS * POSE + 2 * HALF * TURN, EAST = WEST + (SWEEPS - 1) * STEP;
const TURNED = 2 * (MIDDLE - BESIDE); // how much farther on he stands after it
const BEGINS = 77 * POSE; // where he is when the match begins, and with less motion always: in the middle of his arch, his broom towards the fight
function broom(t) { // where he is: which of his two pictures, the pose, x, and which way he goes
  const all = (t + BEGINS) % (2 * WAY), way = all < WAY ? 1 : -1, n = all % WAY, from = way > 0 ? WEST : EAST + TURNED;
  const step = Math.floor(n / POSE);
  if (step < SWEEPS) return { turns: false, pose: (FIRST + step) % ROUND, x: from + way * step * STEP, way };
  const k = Math.floor((n - SWEEPS * POSE) / TURN), x = from + way * (SWEEPS * STEP - BESIDE);
  return k < HALF ? { turns: true, pose: k, x, way } : { turns: true, pose: 2 * HALF - 1 - k, x: x + way * 2 * MIDDLE, way: -way };
}
const with_ = (turns) => (t) => { const he = broom(t); return he.turns === turns ? [he.way, 0, 0, 1, he.x, GROUND, he.pose] : null; };

// At the rope: he pulls it down, and lets it go up again, which is the same backwards. `FISTS`: in each of his poses, where his fists are from where he stands: x, how high the upper one is, how low the lower one.
const FISTS = [[12.3, -143.6, -130], [11.4, -140.5, -126.5], [13.2, -135.7, -121.7], [15.8, -131.3, -117.3], [18, -126.5, -112.1], [19.8, -119.9, -105.8], [20.2, -113.3, -99.3], [18.9, -108, -94], [18.4, -99.7, -86.5], [18, -93.1, -80.4]];
const STANDS = 1072, HOLDS = 3, PULL = 8, PULLS = 6, RESTS = 260, AT_FIRST = 50; // HOLDS: the pose in which he waits; a pose for so many ticks; so many pulls, and then he waits; how long he does so when the match begins
const PULLED = 2 * FISTS.length, RINGS = PULLS * PULLED * PULL, PEAL = RINGS + RESTS;
const peal = (t) => (t < AT_FIRST ? -1 : (t - AT_FIRST) % PEAL); // how far on they are: less than 0 before the first pull, from RINGS on he waits
const seen = (n) => (n % PULLED < FISTS.length ? n % PULLED : PULLED - 1 - (n % PULLED)); // down, and up again
const ringer = (t) => { const n = peal(t); return n < 0 || n >= RINGS ? HOLDS : seen(HOLDS + Math.floor(n / PULL)); };
// The bell hangs from its beam at `BELL` and has an iron arm, at the end of which the rope is tied. It goes with his hands, and not in jumps as his poses do; when he waits it swings until it hangs still.
const BELL = [1051, 128], ARM = 40, SOFT = 0.75, SWING = 0.13, STILL = 70; // SOFT: how much of the way of his hands the arm goes; SWING: radians, once he lets it be; STILL: ticks, until a third of it is left
const high = (n) => FISTS[seen(n)][1] - FISTS[HOLDS][1];
function bellAt(t) { // how far from straight down it hangs, in radians
  const n = peal(t), since = n - RINGS;
  if (n < 0) return 0;
  if (since >= 0) return -SWING * Math.exp(-since / STILL) * Math.sin(since / 9);
  const pose = HOLDS + n / PULL, from = Math.floor(pose), at = high(from) + (high(from + 1) - high(from)) * (pose - from);
  return Math.asin((at * SOFT) / ARM);
}
const bell = (t) => { const a = bellAt(t), c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, ...BELL, 0]; };
const LONG = 200, TAIL = 9; // the rope in its picture, and how much of it is under his fists
function rope(t) { // from the end of the arm to under his fists
  const a = bellAt(t), x = BELL[0] + ARM * Math.cos(a), y = BELL[1] + ARM * Math.sin(a), [fx, , low] = FISTS[ringer(t)];
  return [1, 0, (STANDS + fx - x) / LONG, (GROUND + low + TAIL - y) / LONG, x, y, 0];
}

export default {
  id: 'convent', music: 'convent', back: WALL,
  planes: [
    { id: 'out', far: 0.62, clear: false, picture: 'out', box: [-190, 101, 1790, 398], through: ARCHES },
    { id: 'yard', far: 0.3, clear: true, picture: 'yard', box: [-40, 130, 1640, 430], parts: [[728, 218, 856, 354], [1216, 234, 1416, 338], [152, 282, 352, 354]], through: ARCHES },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'bell', far: WALL, clear: true, picture: 'bell', box: [-24, -6, 46, 47.27], poses: [1, 1], through: ARCHES, moves: bell },
    { id: 'rope', far: WALL, clear: true, picture: 'rope', box: [-3.125, 0, 3.125, LONG], poses: [1, 1], through: ARCHES, moves: rope },
    { id: 'rings', far: WALL, clear: true, picture: 'rings', box: [-38, -145, 30.125, 5], poses: [5, 2], through: ARCHES, moves: (t) => [1, 0, 0, 1, STANDS, GROUND, ringer(t)] },
    { id: 'sweeps', far: WALL, clear: true, picture: 'sweeps', box: [-43, -134, 88.25, 4.125], poses: [5, 4], through: ARCHES, moves: with_(false) },
    { id: 'turns', far: WALL, clear: true, picture: 'turns', box: [-39, -137, 82.875, 4.25], poses: [3, 3], through: ARCHES, moves: with_(true) },
    { id: 'wall', far: WALL, clear: true, picture: 'wall', box: [-440, -280, 2040, 425] }, // before him: he goes behind its pillars
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-678, 458, -666, 482], [252, 458, 258, 482], [1926, 458, 1932, 482], [1290, 470, 1350, 542], [36, 476, 84, 542], [1488, 476, 1554, 542], [2130, 476, 2172, 542], [-198, 482, -144, 542], [-678, 488, -606, 542], [-438, 488, -360, 542], [252, 488, 318, 542], [1692, 488, 1788, 542], [1926, 488, 1998, 542]] },
  ],
  lamps: [423, 1177].map((x) => ({ hook: [x, -40], cord: 156 })),
  lamp: { color: 0xd1b8a8, glow: [[0, 'rgba(255, 214, 150, 0.5)'], [0.25, 'rgba(255, 180, 100, 0.18)'], [1, 'rgba(255, 150, 70, 0)']], reach: 170, steady: 0.8, waves: [[0.05, 6], [0.03, 2.3]], picture: 'lamp', box: [-15.3, 0, 15.3, 178], sway: [0.1, 78, 150], gutter: [0.8, 36, 64] },
  night: { sky: 0x98a5cd, bounce: 0.2 }, // the old tiles send back little of the lamps
};
