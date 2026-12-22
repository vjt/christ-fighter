import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { noise, painted } from './supers.js';
import { boneOf, copyOf, neckOf, part, puff, put, risen, sheetOf, smooth, spring, stir, turned, written } from './finisher-kit.js';

// Il Buon Seminatore, the finisher of Il Bue. A toss of the horns, and who has lost is gone into the sky; Il Bue steps back for a run and ploughs the
// furrow of L'Aratura under where he will come down, and he comes down into it on his feet, up to his neck. A stamp of the hoof closes the furrow from
// end to end, and where it was a row of cabbages comes up, his head among them. Il Bue rings his bell. When all is done the cabbage with the hat looks round.
// What Il Bue does with his body is his own moves: the toss is `scornata`, the plough `aratura`, the stamp `zoccolata`.
const AT = { cabbage: [0, 0, 115, 88, 2.3], bell: [117, 0, 76, 127, 2] };
const CLODS = [[0, 0, 96, 96, 4], [96, 0, 96, 96, 4], [192, 0, 96, 96, 4]]; // in the painting of L'Aratura (supers.js)
const EARTH = '#1d120a';

const WALK = 40, REACH = 110;                // ticks he takes to come to who has lost; units from him he tosses at
const TOSS = { move: 'scornata', hit: 7, lasts: 40 };
const UP = { speed: 45, spin: 0.5, gone: 22, high: 620, falls: 60 }; // who is tossed: units and radians a tick; ticks after which he is over any screen; the height he comes back from, and units a tick
const RUN_UP = { step: 4, most: 120 };       // Il Bue steps back for a run: units a tick, and at most
const PLOUGH = { move: 'aratura', from: 8, runs: 30, beyond: 130, ahead: 20 }; // its startup, the ticks he runs for; units past who has lost he gets to; units the furrow is longer than his run
const BACK = 7, STANDS = 40;                 // he walks back along the furrow, units a tick, to so far before where it began
const HEAPS = 36, HEAP = 2, FLY = { every: 1.5, lasts: 12, most: 20, size: 1.4 }, FADES = 16; // the furrow, as L'Aratura has it; ticks it closes in when a beat is missed
const SHOWS = 14, NECK = 1.1;                // units of his neck that are over the floor; the size of the clods round it: they hide the line of the floor and none of his face
const DUST = 14, FLIES = 16;                 // where he lands: ticks of dust, and of the clods that fly
const STAMP = { move: 'zoccolata', at: 20, hit: 18, lasts: 44 }, WAVE = 14; // the tick of the last picture he lifts his hoof at, not before he is back; the furrow closes from his hoof, units a tick
const ROW = { gap: 62, most: 3, clear: 50, comes: 9, settles: 14 }; // the cabbages: units from one to the next, how many places on each side of the head; none so near to where Il Bue stands; ticks one comes up in
const BELL = { after: 66, comes: 6, swings: 40, far: 0.45, out: 16, down: 8, size: 0.85 }; // ticks after he lifts his hoof; it hangs from his neck, units before it and under
const DONG = { after: 70, slam: 5, from: 1.6, stays: 55, x: 130, up: 190, px: 56, room: 190, lean: -0.07, ink: '#fff3b0', edge: '#2a1608' };
const LOOKS = 12;                            // ticks the head looks the other way for

const wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));

export function createScene({ calm }) {
  const sheet = sheetOf('seminatore'), copies = [], shown = [], word = T.fatalities.seminatore.bell;
  // Where all is, from the two as the game has them and from the clocks. `a0`, `a1`, `a2`: ticks since each good tap; a beat that is missed stops them.
  const at = { side: 1, spot: 0, home: 0, start: 0, far: 0, stand: 0, a0: -1, a1: -1, a2: -1, depth: 0, lands: 0, stamps: 0 };
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], held = Math.max(0, play.missed);
    const side = Math.sign(l.x - w.x) || w.facing, a0 = play.t[0] - held, a1 = play.t[1] - held, a2 = play.t[2];
    at.side = side; at.spot = l.x; at.a0 = a0; at.a1 = a1; at.a2 = a2;
    at.home = wall(l.x - side * REACH);
    at.start = wall(at.home - side * Math.min(RUN_UP.most, RUN_UP.step * Math.max(0, (a1 >= 0 ? a0 - a1 : a0) - TOSS.lasts))); // where he has stepped back to: the furrow begins there
    at.far = wall(l.x + side * PLOUGH.beyond); at.stand = wall(at.start - side * STANDS);
    at.depth = neckOf(getChar(l.charId)) - SHOWS; at.lands = Math.ceil((UP.high + at.depth) / UP.falls);
    at.stamps = Math.max(STAMP.at, Math.ceil(PLOUGH.from + PLOUGH.runs + Math.abs(at.far - at.stand) / BACK - (a1 - a2)));
  }
  const length = () => Math.abs(at.far - at.start) + PLOUGH.ahead;

  // Il Bue: he comes, tosses, steps back, ploughs through, walks back along the furrow, stamps.
  function winner(mine, state, play) {
    const { side, a0, a1, a2 } = at, w = state.fighters[state.finish.winner];
    mine.facing = side; mine.waits = state.phase === 'finish' || a2 < at.stamps + STAMP.lasts;
    if (a1 >= 0) {
      const ran = a1 - PLOUGH.from, walked = BACK * (ran - PLOUGH.runs), stamp = a2 - at.stamps;
      if (ran < PLOUGH.runs) { mine.x = at.start + (at.far - at.start) * part(ran / PLOUGH.runs); mine.action = 'attack'; mine.moveId = PLOUGH.move; mine.actionTick = a1; }
      else if (walked < Math.abs(at.far - at.stand)) { mine.x = at.far - side * walked; mine.facing = -side; mine.action = 'walkF'; }
      else { mine.x = at.stand; if (a2 >= 0 && stamp >= 0 && stamp < STAMP.lasts) { mine.action = 'attack'; mine.moveId = STAMP.move; mine.actionTick = stamp; } }
    } else if (a0 >= 0) {
      mine.x = at.start;
      if (a0 < TOSS.lasts) { mine.action = 'attack'; mine.moveId = TOSS.move; mine.actionTick = a0; }
      else if (RUN_UP.step * (a0 - TOSS.lasts) < RUN_UP.most && wall(at.start - side) !== at.start) mine.action = 'walkB'; // as long as he has room
    } else {
      const u = state.phase === 'finish' ? Math.min(1, state.phaseTicks / WALK) : 1;
      mine.x = w.x + (at.home - w.x) * u;
      if (u < 1 && Math.abs(at.home - w.x) > 2) mine.action = (at.home - w.x) * side > 0 ? 'walkF' : 'walkB';
    }
    if (play.missed >= 0) { mine.action = w.action; mine.moveId = w.moveId; mine.actionTick = w.actionTick; mine.waits = false; } // he stands where he was, as the game has him
  }
  // Who has lost: up and gone, then down into the furrow, on his feet; or, if a beat is missed, down from where he was, and he lies as the game has him.
  function loser(mine, state, play) {
    const { a0, a2 } = at, l = state.fighters[1 - state.finish.winner];
    if (play.missed >= 0) { if (a0 >= TOSS.hit) mine.y = Math.max(0, Math.min(UP.high, UP.speed * (a0 - TOSS.hit)) - UP.falls * play.missed); return; }
    if (a2 >= 0) {
      const y = UP.high - UP.falls * a2, landed = a2 - at.lands;
      if (y > -at.depth) { mine.y = y; if (y > 0) mine.action = 'hitstun'; return; }
      const passes = at.stamps + STAMP.hit + Math.abs(at.spot - at.start) / WAVE; // the furrow closes under him
      mine.y = -at.depth - (calm() ? 0 : 12 * spring(landed / 18) - 8 * spring((a2 - passes) / 14)); mine.front = true;
      if (stir(play.last - RULES.FATALITY_TICKS, LOOKS) > 0) mine.facing = -l.facing;
    } else if (a0 >= TOSS.hit) { const up = a0 - TOSS.hit; mine.y = UP.speed * up; mine.turn = -UP.spin * up; mine.action = 'hitstun'; mine.front = true; mine.hidden = up > UP.gone; }
  }

  return {
    sheet,
    tap(state, beat, things) {
      const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], side = Math.sign(l.x - w.x) || w.facing;
      if (beat === 0) things.bleed(state, { x: l.x, y: getChar(l.charId).stats.h / 2, dir: side }, TOSS.hit);
    },
    cast(state, actors, play) {
      places(state, play);
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        if (f.idx === state.finish.winner) winner(mine, state, play); else loser(mine, state, play);
      }
      return shown;
    },
    behind() {},
    over(ctx, view, state, cast, play) {
      places(state, play);
      const { side, spot, start, far, stand, a1, a2 } = at, clods = painted('clods').img, fin = state.finish, k = view.scale;
      if (a1 < 0) return;
      // the furrow, from where he began to where the plough has got to; the stamp closes it from his hoof on
      const ran = a1 - PLOUGH.from, open = length() * part(ran / PLOUGH.runs), hit = a2 - at.stamps - STAMP.hit, shut = a2 >= 0 ? Math.max(0, WAVE * hit) : 0;
      const much = play.missed >= 0 ? 1 - play.missed / FADES : 1;
      if (open > shut && much > 0) {
        ctx.globalAlpha = much; ctx.fillStyle = EARTH;
        ctx.fillRect(view.offX + Math.min(start + side * shut, start + side * open) * k, view.offY + (STAGE.FLOOR_Y + 4) * k, (open - shut) * k, 10 * k);
        for (let d = HEAPS / 2, i = 0; d < open - 10; d += HEAPS, i++) if (d >= shut) put(ctx, view, clods, CLODS[i % 3], start + side * d, -8 - 3 * noise(i), HEAP);
        ctx.globalAlpha = 1;
      }
      if (play.missed >= 0) return;
      // the clods fly from his hooves, and the dust is there as long as he runs
      if (ran >= 0 && ran < PLOUGH.runs + FLY.lasts) for (let n = 0; n < FLY.most; n++) {
        const born = FLY.every * n, a = ran - born;
        if (born <= PLOUGH.runs && a >= 0 && a < FLY.lasts) put(ctx, view, clods, CLODS[n % 3], start + (far - start) * (born / PLOUGH.runs) - side * (1 + 5 * noise(n)) * a, (9 + 7 * noise(n + 7)) * a * (1 - a / FLY.lasts), FLY.size);
      }
      if (ran >= 0 && ran < PLOUGH.runs) for (let i = 0; i < 2; i++) puff(ctx, view, start + (far - start) * (ran / PLOUGH.runs) + side * (30 - 50 * i), 22, 56, 0.6);
      if (a2 < 0) return;
      // the cabbages, each when the furrow closes where it is: only where the furrow was, and not under him
      for (let n = -ROW.most; n <= ROW.most; n++) {
        const x = spot + side * n * ROW.gap, d = side * (x - start), age = hit - d / WAVE;
        if (n === 0 || d < 0 || d > length() || Math.abs(x - stand) < ROW.clear || age < 0) continue;
        if (age < ROW.comes) risen(ctx, view, sheet, AT.cabbage, x, 1, smooth(age / ROW.comes));
        else put(ctx, view, sheet, AT.cabbage, x, 0, 1, 1 - (calm() ? 0 : 0.18 * spring((age - ROW.comes) / ROW.settles)));
      }
      if (hit >= 0 && shut <= length()) puff(ctx, view, start + side * shut, 10, 64, 0.7);
      if (hit >= 0 && hit < DUST) for (let d = -1; d <= 1; d += 2) puff(ctx, view, stand + side * STANDS + d * 6 * hit, 10 + hit, 50 + 5 * hit, 0.7 * (1 - hit / DUST));
      // where he is planted: earth all round his neck, so that he is not sawn at the floor
      const landed = a2 - at.lands, wide = getChar(state.fighters[1 - fin.winner].charId).stats.w;
      if (landed >= 0) {
        for (let i = 0; i < 5; i++) put(ctx, view, clods, CLODS[i % 3], spot + (i - 2) * (wide / 5), -10 - 3 * noise(i + 3), NECK);
        if (landed < DUST) for (let d = -1; d <= 1; d += 2) puff(ctx, view, spot + d * (wide / 2 + 5 * landed), 12 + landed, 60 + 6 * landed, 0.7 * (1 - landed / DUST));
        if (landed < FLIES) for (let n = 0; n < 6; n++) put(ctx, view, clods, CLODS[n % 3], spot + (n - 2.5) * 9 * (1 + landed / 4), (14 + 8 * noise(n)) * landed * (1 - landed / FLIES), 1.3);
      }
      // the bell, at his neck, and what it says
      const rings = a2 - at.stamps - BELL.after, said = a2 - at.stamps - DONG.after, one = cast[0].f.idx === fin.winner ? cast[0] : cast[1], head = boneOf(one.bones, 'head');
      if (head && rings >= 0) {
        const size = BELL.size * part(rings / BELL.comes), half = (size * AT.bell[3]) / AT.bell[4] / 2, swing = calm() ? 0 : BELL.far * spring(rings / BELL.swings);
        turned(ctx, view, sheet, AT.bell, one.f.x + one.body.facing * (head.x1 + BELL.out) + half * Math.sin(swing), one.f.y + head.y1 - BELL.down - half * Math.cos(swing), size, -swing);
      }
      if (said >= 0 && said < DONG.stays) written(ctx, view, word, stand + side * DONG.x, DONG.up, DONG.px, DONG.room, DONG.ink, DONG.edge, DONG.lean, calm() ? 1 : 1 + (DONG.from - 1) * (1 - part(said / DONG.slam)) ** 2);
    },
  };
}
