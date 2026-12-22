import { RULES, STAGE } from '../sim/constants.js';
import { copyOf, glow, part, puff, risen, sheetOf, stir, turned } from './finisher-kit.js';

// A Regola d'Arte, the finisher of San Giuseppe. He planes who has lost, twice, and the shavings curl off; he nails two doors up before him; the last
// nail, a cloud of sawdust, and he blows it off: the other is a wardrobe, with an eye in each door. Four screws are left over on the floor, and he pockets
// them. Then a door falls off, with its eye. When all is done the wardrobe blinks.
// What Giuseppe does with his body is his own moves: `pialla`, `martello`, `chiodo`.
const AT = {
  wardrobe: [0, 0, 180, 406, 1.5], open: [182, 0, 180, 406, 1.5], door: [364, 0, 69, 338, 1.5], screw: [585, 0, 48, 114, 4],
  curls: [[435, 0, 48, 190, 3], [485, 0, 48, 166, 3], [535, 0, 48, 111, 3]],
};
const LEAF = { out: 46.3, low: 31.5 };  // the door that falls, in the wardrobe: units from its middle to its outer side, and from the floor to its foot
const EYES = { out: 23.2, up: 196, r: 9, white: '#f6efe0', ink: '#1c120a' }; // one in the upper half of each door
const SPARK = '255, 211, 90';

const WALK = 40, REACH = 104;          // ticks he takes to come to who has lost; units from him he works at
const PLANE = { move: 'pialla', again: 24, hits: [14, 38], lasts: 72, stuns: 8 }; // twice: the tick the second begins at, the ticks the plane bites at
const CURL = { flies: 24, up: 120, rise: 9, falls: 0.6, out: 3, fades: 12 }; // a shaving: ticks it goes away from him for, where it comes off, units a tick up and how much less each tick; ticks it goes in
const HAMMER = { move: 'martello', again: 24, blows: [16, 40], lasts: 64, rises: 8, spark: 4 }; // twice: a door is up at each blow
const NAIL = { move: 'chiodo', hit: 18, lasts: 34 };
const CLOUD = { lasts: 26, blown: 8, drift: 7, puffs: 7 }; // the sawdust: ticks from the last nail; he blows after so many, and it goes
const WAKES = 44, BLINKS = [96, 6];    // the tick of the last picture its eyes open at; one blink: when, how long
const SCREWS = { at: 50, every: 3, falls: 6, from: 40, gap: 14, size: 1.3, turns: [0.4, 1.9, 2.7, 4.3] }; // four: the first comes out at, ticks to the next; units from the wardrobe to the first and between; one picture, turned four ways
const POCKET = { bends: 76, at: 80, every: 4, takes: 4, lasts: 24, up: 90 };
const FALLS = { at: 108, lasts: 12 }, DONE = 124, WINKS = 8;
const AWAY = 14;                       // ticks all of it goes in, when a beat is missed

const TAU = 2 * Math.PI, wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));

function eye(ctx, x, y, r, open, look) {
  ctx.fillStyle = EYES.white; ctx.beginPath(); ctx.ellipse(x, y, r, Math.max(0.1, open) * r, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = EYES.ink; ctx.lineWidth = r * 0.22; ctx.stroke();
  if (open > 0.3) { ctx.fillStyle = EYES.ink; ctx.beginPath(); ctx.arc(x + look * r * 0.3, y, r * 0.42 * open, 0, TAU); ctx.fill(); }
}

export function createScene() {
  const sheet = sheetOf('regola-arte'), copies = [], shown = [];
  const at = { side: 1, spot: 0, home: 0, a0: -1, a1: -1, a2: -1, gone: 0 };
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], held = Math.max(0, play.missed);
    at.side = Math.sign(l.x - w.x) || w.facing; at.spot = l.x; at.home = wall(l.x - at.side * REACH);
    at.a0 = play.t[0] - held; at.a1 = play.t[1] - held; at.a2 = play.t[2]; at.gone = part(play.missed / AWAY); // a beat that is missed stops the clocks, and what was made goes
  }
  const made = () => at.a2 >= NAIL.hit; // the wardrobe is there
  const lids = (play) => { const { a2 } = at, e = play.last - RULES.FATALITY_TICKS; return e > 0 ? 1 - stir(e, WINKS) : Math.min(part((a2 - WAKES) / 4), part(Math.abs(a2 - BLINKS[0] - BLINKS[1] / 2) / (BLINKS[1] / 2))); };
  // The door that falls: about the foot of its outer side, which comes down to the floor. `u`: how far it has fallen, 0 to 1.
  function leaf(ctx, view, u, open) {
    const k = view.scale, flip = at.side, w = (AT.door[2] / AT.door[4]) * k, h = (AT.door[3] / AT.door[4]) * k;
    ctx.save(); ctx.translate(view.offX + (at.spot + flip * LEAF.out) * k, view.offY + (STAGE.FLOOR_Y - LEAF.low * (1 - u)) * k); ctx.rotate(flip * (Math.PI / 2) * u * u); ctx.scale(flip, 1);
    ctx.drawImage(sheet, AT.door[0], AT.door[1], AT.door[2], AT.door[3], -w, -h, w, h);
    eye(ctx, -w / 2, -(EYES.up - LEAF.low) * k, EYES.r * k, open, -1);
    ctx.restore();
  }

  return {
    sheet,
    cast(state, actors, play) {
      places(state, play);
      const { side, a0, a1, a2 } = at, w = state.fighters[state.finish.winner];
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        if (f.idx !== state.finish.winner) { // who has lost: the plane bites, and then he is furniture
          mine.hidden = made();
          if (play.missed < 0 && a1 < 0 && PLANE.hits.some((hit) => a0 >= hit && a0 < hit + PLANE.stuns)) mine.action = 'hitstun';
          continue;
        }
        const u = state.phase === 'finish' && a0 < 0 ? Math.min(1, state.phaseTicks / WALK) : 1;
        mine.facing = side; mine.x = w.x + (at.home - w.x) * u; mine.waits = state.phase === 'finish' || (a2 >= 0 && a2 < DONE);
        if (play.missed >= 0) continue; // he stands where he was, as the game has him
        if (u < 1 && Math.abs(at.home - w.x) > 2) mine.action = (at.home - w.x) * side > 0 ? 'walkF' : 'walkB';
        else if (a2 >= POCKET.bends && a2 < POCKET.bends + POCKET.lasts) mine.action = 'crouch';
        else if (a2 >= 0 && a2 < NAIL.lasts) { mine.action = 'attack'; mine.moveId = NAIL.move; mine.actionTick = a2; }
        else if (a2 < 0 && a1 >= 0 && a1 < HAMMER.lasts) { mine.action = 'attack'; mine.moveId = HAMMER.move; mine.actionTick = a1 < HAMMER.again ? a1 : a1 - HAMMER.again; }
        else if (a1 < 0 && a0 >= 0 && a0 < PLANE.lasts) { mine.action = 'attack'; mine.moveId = PLANE.move; mine.actionTick = a0 < PLANE.again ? a0 : a0 - PLANE.again; }
      }
      return shown;
    },
    behind() {},
    over(ctx, view, state, cast, play) {
      places(state, play);
      const { side, spot, home, a0, a1, a2, gone } = at, k = view.scale, dust = a2 - NAIL.hit, blown = Math.max(0, dust - CLOUD.blown);
      if (a0 < 0 || gone >= 1) return;
      // the wardrobe, its eyes, and the door that falls off with one of them
      if (made()) {
        const fell = part((a2 - FALLS.at) / FALLS.lasts), open = lids(play), tall = AT.wardrobe[3] / AT.wardrobe[4];
        turned(ctx, view, sheet, a2 < FALLS.at ? AT.wardrobe : AT.open, spot, tall / 2, 1, 0, 1, side);
        if (a2 >= WAKES) {
          eye(ctx, view.offX + (spot - side * EYES.out) * k, view.offY + (STAGE.FLOOR_Y - EYES.up) * k, EYES.r * k, open, -side);
          if (a2 < FALLS.at) eye(ctx, view.offX + (spot + side * EYES.out) * k, view.offY + (STAGE.FLOOR_Y - EYES.up) * k, EYES.r * k, open, -side);
        }
        if (a2 >= FALLS.at) { leaf(ctx, view, fell, open); if (fell >= 1 && a2 < FALLS.at + FALLS.lasts + 10) puff(ctx, view, spot + side * 150, 14, 90, 0.6 * (1 - (a2 - FALLS.at - FALLS.lasts) / 10)); }
        // the screws that are left over: out from under it, and into his pocket
        for (let i = 0; i < SCREWS.turns.length; i++) {
          const out = a2 - SCREWS.at - SCREWS.every * i, taken = (a2 - POCKET.at - POCKET.every * i) / POCKET.takes, x = spot - side * (SCREWS.from + SCREWS.gap * i);
          if (out < 0 || taken >= 1) continue;
          const t = part(taken), bounce = out < SCREWS.falls ? 24 * (1 - out / SCREWS.falls) : 0;
          turned(ctx, view, sheet, AT.screw, x + (home + side * 10 - x) * t, 7 + bounce + (POCKET.up - 7) * t, SCREWS.size, SCREWS.turns[i] + 0.5 * Math.max(0, SCREWS.falls - out));
        }
      } else {
        // the doors he nails up before him, one at each blow of the hammer
        for (let i = 0; i < HAMMER.blows.length; i++) {
          const dir = i === 0 ? -side : side, x = spot + dir * (LEAF.out / 2), up = part((a1 - HAMMER.blows[i] + HAMMER.rises) / HAMMER.rises), struck = a1 - HAMMER.blows[i], tall = AT.door[3] / AT.door[4];
          if (up <= 0) continue;
          if (gone > 0) turned(ctx, view, sheet, AT.door, x + dir * 60 * gone, tall / 2, 1, dir * gone, 1 - gone, dir); // each falls to its side, and is gone
          else risen(ctx, view, sheet, AT.door, x, 1, up, dir); // their knobs meet in the middle
          if (gone <= 0 && struck >= 0 && struck < HAMMER.spark) { glow(ctx, view, SPARK, x, tall * 0.8, 50, 1 - struck / HAMMER.spark); puff(ctx, view, x, 10, 50 + 6 * struck, 0.6 * (1 - struck / HAMMER.spark)); }
        }
      }
      // the shavings: they curl off at each bite of the plane, lie where they fall, and go with the sawdust
      if (!made() || blown < CURL.fades) for (let h = 0; h < PLANE.hits.length; h++) for (let j = 0; j < AT.curls.length; j++) {
        const age = a0 - PLANE.hits[h], n = 3 * h + j, rest = AT.curls[j][2] / AT.curls[j][4] / 2;
        if (age < 0) continue;
        const far = 30 + (CURL.out + n) * CURL.flies * (1 - (1 - part(age / CURL.flies)) ** 2), up = Math.max(rest, CURL.up + CURL.rise * age - (CURL.falls + 0.05 * n) * age * age);
        turned(ctx, view, sheet, AT.curls[j], spot - side * far + side * CLOUD.drift * blown, up, 1, up > rest ? 0.3 * age * side : Math.PI / 2, (1 - gone) * (1 - blown / CURL.fades));
      }
      // the sawdust of the last nail: it hides the change, and he blows it away
      if (dust >= 0 && dust < CLOUD.lasts) for (let i = 0; i < CLOUD.puffs; i++) {
        puff(ctx, view, spot + (i % 2 ? 34 : -34) + side * CLOUD.drift * blown, 30 + 38 * i, 150, 0.9 * (1 - blown / (CLOUD.lasts - CLOUD.blown)));
      }
    },
  };
}
