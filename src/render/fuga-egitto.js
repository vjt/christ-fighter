import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { BARS_END } from './hud.js';
import { brayOf } from './supers.js';
import { FRAME } from './view.js';
import { boneOf, copyOf, part, puff, risen, sheetOf, smooth, stir, turned, written } from './finisher-kit.js';

// Fuga in Egitto, the finisher of L'Asinello. A kick with both hooves sends who has lost up: he turns over once and comes down across his back like a pack;
// he brays, and a road sign comes out of
// the floor; then he is off with him. The stable stays empty for as long as a joke needs, and he comes back by the other side, alone: a fez on his head
// and a pyramid between his teeth, which he chews when all is done. What he does with his body is his own moves: the kick is `doppio`, the bray `raglio`,
// the run `ihoh`.
const AT = { sign: [0, 0, 255, 357, 1.5], fez: [257, 0, 115, 105, 2.5], pyramid: [374, 0, 130, 101, 2.5] }; // from the tool that packs the sheet
const WAVE = [0, 0, 120, 280, 2];       // one wave of his bray, as supers.js paints it
const WALK = 40, KICK = 110;            // ticks he takes to get to his place; units from who he kicks
const KICKS = { move: 'doppio', hit: 9, lasts: 33 }, BRAYS = { move: 'raglio', from: 8, sounds: 18, lasts: 32 }, RUNS = { move: 'ihoh', from: 5, legs: 11 };
const FLIGHT = 26, OVER = 2.5 * Math.PI; // who is kicked: ticks in the air; how far he turns: once over, and a quarter more to lie
const ROOM = STAGE.FLOOR_Y - BARS_END;  // units over the floor that are under the bars, as the camera counts them: no part of him goes higher, however he is turned
const PACK = { up: 0.6, back: 8 };      // where the middle of his body is when he lies on him: of the height of who carries him, whose head is seen over the pack; units behind his middle
const WAVES = 3, PITCH = 12, FAR = 120; // of the bray: how many, ticks one takes to go, how far it gets
const SIGN = { ahead: 170, from: 6, rises: 12, sinks: 10, x: -17, up: 197, px: 40, room: 118, ink: '#fff3b0', edge: '#2a1608' }; // the road sign: where its word is, from the middle of its foot
const TOP = 26, GETS = 8, GONE = 70;    // the run: units a tick, ticks to get as fast, the tick they are far from any screen at
const DUSTY = 14;                       // ticks a puff of the run hangs for
const BACK = 78, STROLL = 8, OUT = 70, IN = 0.3; // the tick of the last picture he comes back at; units a tick; units outside the picture he starts from; how far into it he stops, of its width
const HEAD = { teeth: 34, chews: 8, bite: 5 }; // of his head: units ahead of the end of its bone that his bray comes from; ticks and units of a chew
// The fez. The bone of his head ends on his forehead, over his eyes and under his ears, painted and in 3D: there is the opening of the fez, a little past it and
// pushed back, and it goes with his head. `rim`: the middle of its opening, in its cell.
const FEZ = { size: 0.6, rim: [62, 91], past: 6, back: 0.2 }; // times as big as it is painted; rig units past the end of the bone; radians
// The pyramid. He holds it by the near corner of its base (`corner`, in its cell), which is in his mouth: so many rig units from his neck, up the bone of his head
// and ahead of it. The mouth of the painted head is at 4.5 and 16 there, that of the model at 10 and 25 (measured on the screen): this is between the two.
// The rest is ahead of his muzzle and hangs, so that his nose is free.
const PYRAMID = { size: 1.2, corner: [4, 64], up: 7, ahead: 19, hangs: 0.3 }; // radians
const DROPS = 12;                       // ticks who was on his back takes to get to the floor, when a beat is missed

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ran = (t) => { const u = t - RUNS.from; return u <= 0 ? 0 : u <= GETS ? ((TOP / (2 * GETS)) * u * u) : (TOP * GETS) / 2 + TOP * (u - GETS); }; // units he has run, `t` ticks from the tap

export function createScene() {
  const sheet = sheetOf('fuga-egitto'), word = T.fatalities.fuga_egitto.sign, copies = [], shown = [];
  const edge = { l: 0, r: STAGE.W }; // what the camera shows of the stage: he comes back from just outside it
  const at = { side: 1, home: 0 };
  // Where he kicks from, and which way they go: toward who has lost.
  function places(state) {
    const w = state.fighters[state.finish.winner], l = state.fighters[1 - state.finish.winner];
    at.side = Math.sign(l.x - w.x) || w.facing; at.home = clamp(l.x - at.side * KICK, STAGE.WALL_L + 10, STAGE.WALL_R - 10);
  }
  const strolled = (t) => Math.min(STROLL * (t - BACK), OUT + IN * (edge.r - edge.l)); // units he has come back by
  const returns = (t) => (at.side > 0 ? edge.l - OUT : edge.r + OUT) + at.side * strolled(t);

  return {
    sheet,
    cast(state, actors, play) {
      places(state);
      const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], { side, home } = at, a0 = play.t[0], a1 = play.t[1], a2 = play.t[2], t = play.last;
      const high = getChar(w.charId).stats.h, body = getChar(l.charId).stats, half = body.h / 2, pack = home - side * PACK.back, lies = Math.max(0, PACK.up * high - half); // his feet, when his middle is on the pack
      const top = ROOM - Math.hypot(half, body.w / 2), up = Math.sqrt(top - half), down = Math.sqrt(top - half - lies); // how high his middle goes; the thrown curve from the floor to the pack that has its top there
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        if (f.idx !== fin.winner) { // who has lost: kicked up, carried, gone
          if (play.missed >= 0) {
            if (a0 >= KICKS.hit && play.missed < DROPS) { const u = play.missed / DROPS; mine.x = pack + (l.x - pack) * u; mine.y = (lies + half) * (1 - u) * (1 - u); } // he slides off, to where he lies
          } else if (a2 >= 0) { mine.x = pack + side * ran(a2); mine.y = lies; mine.action = 'hitstun'; mine.turn = -OVER; mine.front = true; mine.hidden = a2 > GONE; if (a2 > RUNS.from) mine.carried = side; } // the way they go, for who runs along
          else if (a0 >= KICKS.hit) { const u = Math.min(1, (a0 - KICKS.hit) / FLIGHT); mine.x = l.x + (pack - l.x) * u; mine.y = Math.max(0, top - half - (up - (up + down) * u) ** 2); mine.action = 'hitstun'; mine.turn = -OVER * u; mine.front = true; } // he turns over backwards, once, and lies: his head the way they will go. Never a hair under zero, which is who is buried
          continue;
        }
        mine.facing = side;
        if (t >= BACK) { mine.x = returns(t); mine.action = strolled(t) < strolled(Infinity) ? 'walkF' : 'idle'; } // back, and he stands as who has won
        else if (a2 >= 0) { mine.x = home + side * ran(a2); mine.action = 'attack'; mine.moveId = RUNS.move; mine.actionTick = Math.min(a2, RUNS.from + RUNS.legs); mine.hidden = a2 > GONE; }
        else {
          const u = state.phase === 'finish' ? Math.min(1, state.phaseTicks / WALK) : 1;
          mine.x = w.x + (home - w.x) * u; mine.waits = state.phase === 'finish';
          if (u < 1 && Math.abs(home - w.x) > 2) mine.action = (home - w.x) * side > 0 ? 'walkF' : 'walkB';
          else if (play.missed >= 0) continue;
          else if (a1 >= 0 && a1 < BRAYS.lasts) { mine.action = 'attack'; mine.moveId = BRAYS.move; mine.actionTick = a1; }
          else if (a0 >= 0 && a0 < KICKS.lasts) { mine.action = 'attack'; mine.moveId = KICKS.move; mine.actionTick = a0; }
        }
      }
      return shown;
    },
    behind() {},
    over(ctx, view, state, cast, play, screen) {
      places(state);
      edge.l = -view.offX / view.scale; edge.r = (2 * screen.offX + FRAME.W * screen.scale - view.offX) / view.scale;
      const { side, home } = at, a1 = play.t[1], a2 = play.t[2], t = play.last, one = cast[0].f.idx === state.finish.winner ? cast[0] : cast[1], head = boneOf(one.bones, 'head');
      // the sign: it stays where it came out, with nobody to read it
      const out = smooth(part((a1 - SIGN.from) / SIGN.rises)) * (1 - part(play.missed / SIGN.sinks)), post = home + side * SIGN.ahead, sunk = (1 - out) * (AT.sign[3] / AT.sign[4]);
      if (out > 0 && out < 1) for (let d = -1; d <= 1; d += 2) puff(ctx, view, post + d * 16, 8, 56, 0.6 * (1 - out));
      risen(ctx, view, sheet, AT.sign, post, 1, out, side);
      if (SIGN.up - sunk > SIGN.px / 2) written(ctx, view, word, post + side * SIGN.x, SIGN.up - sunk, SIGN.px, SIGN.room, SIGN.ink, SIGN.edge);
      // the bray, from his mouth
      const cry = a1 - BRAYS.from;
      if (head && play.missed < 0 && cry >= 0 && cry < BRAYS.sounds) for (let i = 0; i < WAVES; i++) {
        const gone = ((cry + (i * PITCH) / WAVES) % PITCH) / PITCH;
        turned(ctx, view, brayOf().img, WAVE, one.f.x + side * (head.x2 + HEAD.teeth + FAR * gone), one.f.y + head.y2, 0.55 + 0.6 * gone, 0, (1 - gone * gone) * part((BRAYS.sounds - cry) / 4), side);
      }
      // the dust of the run stays behind him
      if (a2 >= 0 && a2 < GONE + DUSTY) for (let age = a2 % 2; age < DUSTY; age += 2) {
        if (a2 - age > RUNS.from) puff(ctx, view, home + side * (ran(a2 - age) - 24), 14 + age, 50 + 4 * age, 0.6 * (1 - age / DUSTY));
      }
      // what he has brought back
      if (head && t >= BACK) {
        const x = one.f.x, y = one.f.y, dx = head.x2 - head.x1, dy = head.y2 - head.y1, long = Math.hypot(dx, dy), k = one.size, ux = dx / long, uy = dy / long, lean = Math.atan2(dx, dy); // the bone, a unit of it, and how far it leans ahead
        turned(ctx, view, sheet, AT.fez, x + side * (head.x2 + FEZ.past * k * ux), y + head.y2 + FEZ.past * k * uy, FEZ.size, side * (lean - FEZ.back), 1, side, FEZ.rim);
        const chew = HEAD.bite * stir(t - RULES.FATALITY_TICKS, HEAD.chews); // his jaw goes down, and what is in it
        turned(ctx, view, sheet, AT.pyramid, x + side * (head.x1 + k * (PYRAMID.up * ux + PYRAMID.ahead * uy)), y + head.y1 + k * (PYRAMID.up * uy - PYRAMID.ahead * ux) - chew, PYRAMID.size, side * (lean + PYRAMID.hangs), 1, side, PYRAMID.corner);
      }
    },
  };
}
