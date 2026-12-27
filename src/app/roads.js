// Where the places are on the map, and the roads between them. Nobody draws a road by hand: it is looked for, over hills that the parchment does not show, round every place and its name, and away from the roads that are there already.

// In units: a drawing goes into a box of 27 by 18, and stands on its lower side. `places`: the middle of each box. `ink`: how far from there the drawing goes, with the face of who lives there: to the right first, then all round, in sixteen
// directions (tools/art/map.py says it). To put a place on the map: docs/places.md.
export const WORLD = {
  size: [256, 120], chest: [150, 61],
  places: { workshop: [46, 25], pole: [97, 25], golgotha: [151, 25], school: [31, 58], stable: [86, 57], grotto: [53, 92], newsroom: [100, 93], observatory: [188, 79], convent: [214, 45] },
  ink: {
    workshop: [15, 15, 11, 9, 9, 10, 12, 10, 8, 7, 8, 9, 8, 8, 8, 10],
    pole: [15, 15, 13, 10, 9, 9, 12, 14, 13, 13, 11, 8, 8, 8, 9, 11],
    golgotha: [15, 15, 12, 10, 9, 10, 13, 14, 9, 8, 8, 6, 6, 6, 8, 10],
    school: [15, 15, 12, 9, 9, 10, 14, 12, 8, 7, 7, 9, 9, 8, 8, 10],
    stable: [15, 15, 11, 9, 9, 10, 13, 12, 11, 9, 6, 6, 6, 7, 13, 14],
    grotto: [15, 15, 12, 10, 9, 10, 13, 12, 11, 12, 11, 10, 8, 8, 8, 10],
    newsroom: [15, 15, 11, 9, 9, 10, 12, 9, 7, 6, 7, 8, 9, 9, 9, 11],
    observatory: [15, 15, 13, 10, 9, 9, 12, 15, 12, 11, 10, 9, 8, 7, 8, 11],
    convent: [15, 15, 12, 9, 9, 10, 13, 15, 10, 6, 5, 4, 4, 4, 5, 9],
    chest: [8, 9, 8, 7, 7, 7, 8, 9, 8, 7, 7, 7, 7, 7, 7, 7],
  },
};
export const BOX = [27, 18], NAME = [32, 6.5]; // the drawing, and the room for the name under it, as wide as the longest is on the smallest phone
export const LARGE = 1.6; // how much larger the place is that one is on the way to
const CELL = 3, NEAR = 4, STEP = 3, AIR = 1.8; // of the grid on which a road is looked for; how far one keeps from what is there; from a dash to the next; and from the ink to the first of them

const far = ([l, t, r, b], x, y) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b));
export const nameOf = ([x, y], k = 1) => [x - NAME[0] / 2, y + (BOX[1] / 2) * k, x + NAME[0] / 2, y + (BOX[1] / 2) * k + NAME[1]];
// The room that a place takes: its box, and the face, which stands out at the right.
const roomOf = ([x, y]) => [x - BOX[0] / 2, y - BOX[1] / 2, x + BOX[0] / 2 + 2.5, y + BOX[1] / 2];

// Whether something is drawn at a point: a place, the chest, or the name of the place that is `next`, which is larger than the others.
export function drawnOn({ places, chest, ink }, next = null) {
  const all = Object.entries({ ...places, chest }), name = next && nameOf(places[next], LARGE);
  return ([x, y]) => (!!name && !far(name, x, y)) || all.some(([one, [X, Y]]) => {
    const turn = ((Math.atan2(y - Y, x - X) / Math.PI) * 8 + 16) % 16, i = Math.floor(turn), a = ink[one][i % 16], b = ink[one][(i + 1) % 16];
    return Math.hypot(x - X, y - Y) < (a + (b - a) * (turn - i)) * (one === next ? LARGE : 1) + AIR;
  });
}

// The cheapest way over a grid `w` cells wide, from one cell to another: `cost(i)` of a step on a cell, Infinity where there is no way. The cells of it, both ends in it.
function cheapest(cost, w, h, start, goal) {
  const best = new Float32Array(w * h).fill(Infinity), back = new Int32Array(w * h).fill(-1), waits = new Uint8Array(w * h), queue = [start], way = []; best[start] = 0;
  for (const i of queue) { // it grows meanwhile: who has become cheaper tells those round him
    const x = i % w, y = Math.floor(i / w); waits[i] = 0;
    for (let Y = Math.max(0, y - 1); Y <= Math.min(h - 1, y + 1); Y++) for (let X = Math.max(0, x - 1); X <= Math.min(w - 1, x + 1); X++) {
      const j = Y * w + X, c = best[i] + (X !== x && Y !== y ? Math.SQRT2 : 1) * cost(j);
      if (c < best[j]) { best[j] = c; back[j] = i; if (!waits[j]) { waits[j] = 1; queue.push(j); } }
    }
  }
  for (let i = goal; i >= 0; i = back[i]) way.unshift(i);
  return way;
}

// The roads of one ladder, from each stop to the next, the last to the chest: the points of each, about one every three units. None from a stop to itself.
export function roadsOf(stops, { size: [W, H], places, chest } = WORLD) {
  const w = Math.ceil(W / CELL) + 1, h = Math.ceil(H / CELL) + 1, at = (i) => [(i % w) * CELL, Math.floor(i / w) * CELL], cellOf = ([x, y]) => Math.round(y / CELL) * w + Math.round(x / CELL);
  const spots = { ...places, chest }, names = Object.keys(spots), rooms = names.map((n) => (n === 'chest' ? [chest[0] - 9, chest[1] - 8, chest[0] + 9, chest[1] + 8] : roomOf(spots[n]))), labels = Object.values(places).map((p) => nameOf(p));
  // what a step costs: the hills; near a drawing, a name or the edge of the parchment, more; on a name, no way; on a drawing (`whose`), only for who begins or ends there. And on or beside a road that is there already (`worn`), much more
  const land = new Float32Array(w * h), whose = new Int8Array(w * h).fill(-1), worn = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [x, y] = at(i), close = (d) => 0.8 * Math.max(0, NEAR - d); land[i] = 1.8 + 0.6 * (Math.sin(x * 0.17 + y * 0.09) + Math.sin(y * 0.21 - x * 0.12 + 1)) + close(Math.min(x, y, W - x, H - y) - 8);
    rooms.forEach((room, n) => { const d = far(room, x, y); if (d) land[i] += close(d); else whose[i] = n; }); for (const label of labels) { const d = far(label, x, y); land[i] += d ? close(d) : Infinity; }
  }
  // the shortest first: they have the least room to go round another
  const all = stops.map((from, leg) => [from, stops[leg + 1] ?? 'chest']), roads = all.map(() => []), long = ([a, b]) => Math.hypot(spots[a][0] - spots[b][0], spots[a][1] - spots[b][1]);
  for (const way of [...all].sort((a, b) => long(a) - long(b))) {
    const [from, to] = way, ends = [names.indexOf(from), names.indexOf(to)]; if (from === to) continue;
    const cells = cheapest((i) => (whose[i] < 0 ? land[i] + worn[i] : ends.includes(whose[i]) ? land[i] : Infinity), w, h, cellOf(spots[from]), cellOf(spots[to]));
    for (const i of cells) if (whose[i] < 0) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (i % w + x >= 0 && i % w + x < w) worn[i + y * w + x] += 7 / (1 + Math.hypot(x, y));
    roads[all.indexOf(way)] = smooth([spots[from], ...cells.slice(1, -1).map(at), spots[to]], 6); // what the grid has made square is round
  }
  return roads;
}
// Each point goes to the middle between where it was and its two neighbours, so many times; the ends stay.
export function smooth(line, times) { for (let k = 0; k < times; k++) line = line.map((p, i) => (i && i < line.length - 1 ? p.map((v, a) => (line[i - 1][a] + 2 * v + line[i + 1][a]) / 4) : p)); return line; }

// A road as dashes, each from [x, y] to [x, y], from the ink of one end to that of the other: it begins and ends with one. `drawn`: see drawnOn.
export function dashesOf(line, drawn) {
  let from = 0, to = line.length - 1; while (from < to && drawn(line[from])) from += 1; while (to > from && drawn(line[to])) to -= 1;
  const way = line.slice(from, to + 1), long = [0]; for (let i = 1; i < way.length; i++) long.push(long[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1])); if (way.length < 2) return [];
  const all = long.at(-1), n = Math.max(1, Math.round(all / STEP)), point = (d) => { const i = Math.max(1, long.findIndex((v) => v >= d)), t = (d - long[i - 1]) / (long[i] - long[i - 1]); return way[i - 1].map((v, a) => v + (way[i][a] - v) * t); };
  return Array.from({ length: n }, (_, i) => [point((all * i) / (n - 0.5)), point(Math.min(all, (all * (i + 0.5)) / (n - 0.5)))]);
}
