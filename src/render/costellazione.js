import { rigOf } from '../data/rigs/index.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { boneOf, copyOf, glow, part, puff, sheetOf, smooth, spring, stir, turned, written } from './finisher-kit.js';
import { poseFor } from './poses.js';
import { solve } from './rig.js';
import { lay } from './rigs.js';

// La Costellazione, the finisher of Margherita. A kick, and who has lost goes up and stays there, small; a comet sends him up where nothing comes back from, and as he goes it is night: no stable,
// the hills and the sky. He is a star. She lights the others, one at a time, and the lines between them: seven, as he was when he left, and his figure behind them as on an old map. When all is done the
// constellation kicks.
// What Margherita does with her body is her own moves.
Object.assign(T.fatalities.costellazione, { beats: ['SU!', 'PIÙ SU!', 'ACCESO!'], label: 'FESSUS MAIOR' }); // its words, which the first page does not carry
const AT = { milky: [0, 0, 600, 150, 0.3], small: [0, 152, 450, 378, 0.9], hills: [0, 532, 528, 72, 0.8], star: [452, 152, 132, 132, 1.5], comet: [452, 286, 225, 84, 1.5] };

const WALK = 40, HOME = 112, FROM = 178;  // ticks she takes to come; units from him she kicks at, and from the middle of the constellation she looks at it from
const FOOT = { move: 'K2', hit: 12, lasts: 37, up: 96 }, BACK = 20; // ticks she takes to step back, if she has to
const FLIGHT = { takes: 26, x: 46, up: 232, size: 0.6, sways: 0.13, bobs: 5 }, THERE = FOOT.lasts + BACK; // ticks since the first act began
const COMET = { move: 'cometa', lasts: 31, from: 6, hits: 17, size: 0.8, bends: 46 }, GOES = { takes: 18, size: 0.03 }, STAR = 35, GONE = 46;
const NIGHT = { from: 13, takes: 20, rgb: '7, 10, 36', floor: 48, dims: 0.66 }; // of the sky over the hills, and of the floor under them
const SKY = { x: 84, up: 181, high: 168, wide: 220, most: 1.1, turn: 0.95 }, SPINS = -2 * Math.PI; // of the constellation: its middle, the room there is for it, how he lies in it; the way he goes over, one time
const LIGHTS = { move: 'meteora', holds: 15, from: 14, each: 6, line: 5, lasts: 73, stands: 52 }, SIZE = 0.62, SLAM = 8;
const FIGURE = { at: 56, takes: 14, shows: 0.42, r: 158, rgb: '22, 22, 62' }, LABEL = { at: 62, slam: 5, from: 1.8, up: 56, px: 30, most: 220 }, DONE = 76, KICK = 11;
const AWAY = 16;                          // ticks the night goes in, when a beat is missed
const NEAR = 160, FAR = 130;              // units from the ends of the stage to the middle of the constellation, on her side and beyond it
// The seven: the end of a bone that each is (2: the far one), the star it hangs on, and the bones that its line goes by. He is already the first of them. Who has a tail has two stars in it.
const TOP = [['torso', 1], ['head', 1, 0], ['head', 2, 1], ['armF_l', 2, 1, 'armF_u'], ['armB_l', 2, 1, 'armB_u']];
const LEGS = [...TOP, ['legF_l', 2, 0, 'legF_u'], ['legB_l', 2, 0, 'legB_u']], TAIL = [...TOP, ['tail4', 2, 0, 'tail2'], ['tail8', 2, 5, 'tail5', 'tail6', 'tail7']];

const wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));
const over = (x, up, turn) => [x * Math.cos(turn) + up * Math.sin(turn), up * Math.cos(turn) - x * Math.sin(turn)]; // a point, from the middle of a body that is turned over
// Him as he lies in the sky, as large as he is: the middle of all of him and his hip, from the middle of his body, and how large he may be there.
const flyers = new Map();
function flyerOf(char) {
  if (!flyers.has(char.id)) {
    const { h } = char.stats, rig = rigOf(char), bones = solve(rig, lay(rig, poseFor({ action: 'knockdown', y: 1, vy: 0 }, char, 0), { floor: -1000 }), h / 200), { x1, y1 } = boneOf(bones, 'torso'), all = bones.map((b) => over(b.x2, b.y2 - h / 2, SKY.turn));
    const [[x, wide], [y, high]] = [0, 1].map((i) => { const at = all.map((p) => p[i]), low = Math.min(...at), top = Math.max(...at); return [(low + top) / 2, top - low]; });
    flyers.set(char.id, { x, y, hip: over(x1, y1 - h / 2, SKY.turn), size: Math.min(SKY.most, SKY.high / high, SKY.wide / wide) });
  }
  return flyers.get(char.id);
}

export function createScene({ calm }) {
  const sheet = sheetOf('costellazione'), copies = [], shown = [], words = T.fatalities.costellazione, still = () => (calm() ? 0 : 1);
  const at = { side: 1, a0: -1, b1: -1, b2: -1, last: -1, end: -1, home: 0, away: 0, sky: 0, night: 0, x: 0, up: 0, size: 1, turn: 0, first: [0, 0] };
  // The clocks of the three acts: who is quick with the next tap waits for the end of what is being done. Then where she kicks from and looks from, how much of the night is there, and he:
  // the middle of his body, his size and how he is turned.
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], held = Math.max(0, play.missed), char = getChar(l.charId), half = char.stats.h / 2;
    const side = at.side = Math.sign(l.x - w.x) || w.facing; at.winner = fin.winner; at.home = wall(l.x - side * HOME);
    const [low, high] = side > 0 ? [NEAR, FAR] : [FAR, NEAR]; at.sky = Math.max(low, Math.min(STAGE.W - high, l.x + side * SKY.x)); at.away = side * Math.min(side * at.home, side * at.sky - FROM);
    const a0 = at.a0 = Math.max(-1, play.t[0] - held), b1 = at.b1 = Math.max(-1, Math.min(play.t[1] - held, a0 - THERE)), b2 = at.b2 = Math.max(-1, Math.min(play.t[2], b1 - GONE)); at.last = play.last; at.end = play.last - RULES.FATALITY_TICKS;
    at.night = smooth(part((b1 - NIGHT.from) / NIGHT.takes)) * (1 - part(play.missed / AWAY));
    const u = part((a0 - FOOT.hit) / FLIGHT.takes), out = 1 - (1 - u) * (1 - u), v = part((b1 - COMET.hits) / GOES.takes), high0 = FLIGHT.up + still() * FLIGHT.bobs * Math.sin(a0 / 9) * u; // up, slower and slower
    const { x, y, hip, size } = flyerOf(char); at.first = [at.sky + side * size * (hip[0] - x), SKY.up + size * (hip[1] - y)];
    at.x = l.x + side * FLIGHT.x * u; at.up = half + (high0 - half) * out; at.size = 1 + (FLIGHT.size - 1) * out; at.turn = still() * (SPINS * out + FLIGHT.sways * Math.sin(a0 / 13) * u);
    if (v > 0) { const far = 1 - (1 - v) ** 3; at.x += (at.first[0] - at.x) * far; at.up += (at.first[1] - at.up) * v * v; at.size += (GOES.size - at.size) * far; at.turn += still() * 2 * SPINS * v; } // and small, and smaller
    if (b2 >= 0) { at.size = size; at.turn = SKY.turn; at.x = at.sky - side * size * x; at.up = SKY.up - size * y; }
  }
  // A point of him as he is drawn, from the point of a bone: he is turned about the middle of his body.
  const pointOf = ({ f, size }, x, y) => { const [dx, up] = over(x, y - 100 * size, f.turn); return [f.x + f.facing * dx, f.y + 100 * size + up]; };
  // The night over all that is seen, the floor less than the sky.
  function night(ctx, view) {
    const k = view.scale, y = (up) => view.offY + (STAGE.FLOOR_Y - up) * k, left = view.offX - STAGE.W * k, wide = 3 * STAGE.W * k, floor = y(NIGHT.floor);
    ctx.save(); ctx.globalAlpha = at.night; ctx.fillStyle = `rgb(${NIGHT.rgb})`; ctx.fillRect(left, y(1000), wide, floor - y(1000)); ctx.globalAlpha = at.night * NIGHT.dims; ctx.fillRect(left, floor, wide, y(-300) - floor); ctx.restore();
    const lies = (cell, x, up) => turned(ctx, view, sheet, cell, x, up, 1, 0, at.night, 1, [cell[2] / 2, cell[3]]);
    lies(AT.milky, STAGE.W / 2, NIGHT.floor); for (let x = 50; x < STAGE.W + 250; x += 500) lies(AT.small, x, NIGHT.floor + 40); for (let x = 140; x < STAGE.W + 330; x += 660) lies(AT.hills, x, NIGHT.floor - 1);
  }
  function comet(ctx, view, { f, bones }) {
    const t = at.b1 - COMET.from, u = part(t / (COMET.hits - COMET.from)); if (t < 0 || u >= 1) return;
    const hand = boneOf(bones, 'armF_l'), x0 = f.x + f.facing * hand.x2, up0 = hand.y2, dx = at.x - x0, dy = at.up - up0, bend = COMET.bends * at.side, x = x0 + dx * u + 4 * bend * u * (1 - u), up = up0 + dy * u, way = Math.atan2(dy, at.side * (dx + 4 * bend * (1 - 2 * u)));
    turned(ctx, view, sheet, AT.comet, x, up, COMET.size * (0.6 + 0.4 * u), -at.side * way, 1, at.side, [0.84 * AT.comet[2], AT.comet[3] / 2]);
  }
  // The line from one point to the next, the part `much` of it.
  function line(ctx, view, points, much) {
    const X = ([x]) => view.offX + x * view.scale, Y = ([, up]) => view.offY + (STAGE.FLOOR_Y - up) * view.scale, long = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1])); let left = much * long.reduce((a, b) => a + b, 0);
    ctx.beginPath(); ctx.moveTo(X(points[0]), Y(points[0]));
    for (let i = 0; i < long.length && left > 0; i++) { const u = Math.min(1, left / long[i]), p = [points[i][0] + (points[i + 1][0] - points[i][0]) * u, points[i][1] + (points[i + 1][1] - points[i][1]) * u]; ctx.lineTo(X(p), Y(p)); left -= long[i]; }
    ctx.stroke();
  }
  // One star: it comes as a flash, and then it only trembles.
  function star(ctx, view, [x, up], t, i) {
    if (t < 0) return; const live = still();
    if (live && t < SLAM) glow(ctx, view, '170, 200, 255', x, up, 130, 0.8 * (1 - t / SLAM));
    turned(ctx, view, sheet, AT.star, x, up, SIZE * (1 + live * (1.1 * (1 - part(t / SLAM)) ** 2 + (at.last < 0 ? 0 : 0.09 * Math.sin(at.last / 9 + 2 * i)))), 0, Math.min(1, (t + 1) / 3));
  }

  return {
    sheet,
    tap(state, beat, things) { // where her foot is
      if (beat === 0) { const w = state.fighters[state.finish.winner], l = state.fighters[1 - state.finish.winner], dir = Math.sign(l.x - w.x) || w.facing; things.bleed(state, { x: l.x - 14 * dir, y: FOOT.up, dir }, FOOT.hit); }
    },
    cast(state, actors, play) {
      places(state, play);
      const { side, home, away, a0, b1, b2 } = at, w = state.fighters[at.winner], l = state.fighters[1 - at.winner]; shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        const does = (move, t) => { mine.action = 'attack'; mine.moveId = move; mine.actionTick = t; mine.moveConnect = null; mine.plain = true; };
        if (f.idx !== at.winner) {
          if (a0 < 0 || play.missed >= 0) continue;
          if (a0 < FOOT.hit) { mine.action = 'idle'; continue; }
          const { h } = getChar(l.charId).stats; mine.action = a0 < FOOT.hit + 3 ? 'hitstun' : 'knockdown'; mine.crouching = false; mine.facing = -side; mine.front = true;
          mine.scale = at.size; mine.turn = at.turn; mine.x = at.x; mine.y = Math.max(0, at.up - (h / 2) * at.size); mine.hidden = b1 >= STAR && b2 < FIGURE.at;
          const kicks = stir(at.end, KICK), { kickLight } = getChar(l.charId).commands.stand; if (kicks > 0) { does(kickLight, Math.round(kicks * getChar(l.charId).moves[kickLight].startup)); mine.turn *= 1 - kicks; } // he gets up for it
          continue;
        }
        const u = state.phase === 'finish' && a0 < 0 ? Math.min(1, state.phaseTicks / WALK) : 1, back = part((a0 - FOOT.lasts) / BACK);
        mine.facing = side; mine.x = w.x + (home - w.x) * u + (away - home) * smooth(back); mine.waits = state.phase === 'finish' || (b2 < DONE && a0 >= 0);
        if (play.missed >= 0) { mine.waits = false; continue; } // she stands where she was, as the game has her
        if (u < 1 && Math.abs(home - w.x) > 2) mine.action = (home - w.x) * side > 0 ? 'walkF' : 'walkB';
        else if (b2 >= 0) { if (b2 < LIGHTS.lasts) does(LIGHTS.move, b2 < LIGHTS.stands ? Math.min(LIGHTS.holds, b2) : LIGHTS.holds + b2 - LIGHTS.stands); } // her hand is up until the last of them is lit
        else if (b1 >= 0) { if (b1 < COMET.lasts) does(COMET.move, b1); }
        else if (a0 >= 0 && a0 < FOOT.lasts) does(FOOT.move, a0);
        else if (back > 0 && back < 1 && Math.abs(away - home) > 2) mine.action = 'walkB';
      }
      return shown;
    },
    behind(ctx, view, state, play) { places(state, play); if (at.night > 0) night(ctx, view); },
    over(ctx, view, state, cast, play) {
      places(state, play); const { a0, b1, b2, sky } = at, gone = play.missed, l = state.fighters[1 - at.winner], her = cast.find(({ f }) => f.idx === at.winner), him = cast.find(({ f }) => f.idx !== at.winner); if (a0 < FOOT.hit || gone >= AWAY || !her || !him) return;
      if (gone >= 0) { puff(ctx, view, l.x, 90, 170 + 8 * gone, 0.85 * (1 - gone / AWAY)); return; } // it is day, and he is where he was
      const hit = a0 - FOOT.hit, burst = b1 - COMET.hits, live = still(); if (live && hit < 7) glow(ctx, view, '255, 226, 170', l.x, FOOT.up, 190, 0.8 * (1 - hit / 7)); if (live && burst >= 0 && burst < 9) glow(ctx, view, '255, 216, 130', at.x, at.up, 330, 1 - burst / 9);
      comet(ctx, view, her);
      if (b1 < STAR) return;
      if (b2 < 0) { star(ctx, view, at.first, b1 - STAR, 0); return; }
      const k = view.scale, veil = b2 - FIGURE.at + 7; // his figure is as far away as the sky is: the sky is before him too
      if (veil > 0) {
        const x = view.offX + sky * k, y = view.offY + (STAGE.FLOOR_Y - SKY.up) * k, r = FIGURE.r * k, fade = ctx.createRadialGradient(x, y, 0, x, y, r); fade.addColorStop(0.7, `rgba(${FIGURE.rgb}, 1)`); fade.addColorStop(1, `rgba(${FIGURE.rgb}, 0)`);
        ctx.globalAlpha = Math.min(1, veil / 7) * (1 - FIGURE.shows * smooth(part((b2 - FIGURE.at) / FIGURE.takes))); ctx.fillStyle = fade; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
      }
      const seven = boneOf(him.bones, 'tail8') ? TAIL : LEGS, end = (id, n = 2) => { const b = boneOf(him.bones, id); return n === 1 ? pointOf(him, b.x1, b.y1) : pointOf(him, b.x2, b.y2); }, points = seven.map(([id, n]) => end(id, n)), since = (i) => b2 - LIGHTS.from - LIGHTS.each * (i - 1);
      ctx.save(); ctx.strokeStyle = 'rgba(176, 204, 255, 0.85)'; ctx.lineWidth = Math.max(1, 2.8 * k);
      seven.forEach(([, , from, ...by], i) => { if (i && since(i) >= 0) line(ctx, view, [points[from], ...by.map((id) => end(id)), points[i]], part((since(i) + 1) / LIGHTS.line)); }); ctx.restore();
      points.forEach((p, i) => star(ctx, view, p, i ? since(i) - LIGHTS.line + 1 : b1 - STAR, i));
      const n = b2 - LABEL.at; if (n >= 0) written(ctx, view, words.label, sky, LABEL.up, LABEL.px, LABEL.most, '#ffe6a2', '#0a0d2a', 0, 1 + still() * (LABEL.from - 1) * (1 - part(n / LABEL.slam)) ** 2);
    },
  };
}
