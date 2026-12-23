import { getChar } from '../data/roster.js';
import { RULES, STAGE } from '../sim/constants.js';
import { noise, painted, tailOf, venomOf } from './supers.js';
import { setOf } from './palette.js';
import { boneOf, copyOf, glow, neckOf, part, put, sheetOf, smooth, spring, stir, turned } from './finisher-kit.js';

// La Conversione, the finisher of La Madonna. The coils close round who has lost, from the floor to his neck; the apple comes down before his face, and he
// bites it; the coils turn faster in a light of blue and gold, her colours, and the venom goes up. When they open he is a clay shepherd of the crib: on his
// knees, a lamb on his shoulders, the price on his foot, and a little crooked. She puts him straight with a finger, and her halo rings. When all is done
// he rocks, once and twice. What she does with her body is her own moves: `spire` for the coils, `peccato` for the apple, a light punch for the finger.
const AT = { far: [0, 0, 300, 132, 2], near: [302, 0, 300, 132, 2], shepherd: [604, 0, 148, 243, 2] };
const APPLE = [[0, 0, 148, 160, 2], [148, 0, 148, 160, 2]]; // whole and bitten, in the painting of Il Peccato (supers.js)
const DROP = [0, 0, 24, 24, 2];                              // of her venom, as supers.js paints it
const GOLD = '255, 211, 90', BLUE = '70, 120, 255';

const WALK = 40, REACH = 130;          // ticks she takes to come to who has lost; units from him she stops at
const COILS = { move: 'spire', lasts: 44, air: 22, lap: 0.45, every: 3, closes: 6, wide: 0.8, sway: [3, 0.2], fast: [5, 0.7], still: [0, 0] }; // a coil: units of air between it and his sides; how far up the next is, of its height; ticks from one to the next, ticks one closes in, from so much wider; units and radians a tick it sways by, and when they turn faster
const FRUIT = { move: 'peccato', lasts: 52, out: 46, size: 0.6, high: 520, falls: 10, bite: 24, lunge: 20, bites: 4 }; // the apple: units before his face, its size; where it comes down from, in how many ticks; the tick he bites at, units it goes to his mouth and ticks
const DROPS = 6, RISES = 18;           // the venom: how many drops, ticks one goes up for
const TURNS = 34, OPENS = 12;          // ticks of the last picture they turn for; ticks they open in
const LIGHT = { holds: 4, falls: 14, gold: [200, 260, 0.55], blue: [320, 300, 0.45], flash: 6 }; // it grows as they turn, holds, falls; of each colour: units across, and more at the most, how much of it; ticks of the flash that hides the change
const LEANS = 0.2, CLAY = 1.35, GOES = 54, STEP = 4, POKES = 112; // the shepherd: radians he is crooked by, his size; the tick she goes to him at, units a tick, and how near
const FINGER = { move: 'L1', at: 66, hit: 5, lasts: 17, settles: 20 };
const HALO = { after: 2, rings: 16, up: 18, from: 16, to: 64, flat: 0.35 };
const ROCKS = 14, ROCK = 0.12;         // when all is done: ticks of one rock, radians

const wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));

export function createScene({ calm, solid }) {
  const sheet = sheetOf(solid ? 'conversione-3d' : 'conversione'), copies = [], shown = [];
  const at = { side: 1, spot: 0, home: 0, near: 0, a0: -1, a1: -1, a2: -1, gone: -1, size: 1, coils: 0, neck: 0 };
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], body = getChar(l.charId), held = Math.max(0, play.missed);
    at.side = Math.sign(l.x - w.x) || w.facing; at.spot = l.x; at.home = wall(l.x - at.side * REACH); at.near = wall(l.x - at.side * POKES);
    at.a0 = play.t[0] - held; at.a1 = play.t[1] - held; at.a2 = play.t[2]; at.gone = play.missed; // a beat that is missed stops the clocks, and all of it opens and goes
    at.neck = neckOf(body); at.size = (body.stats.w + 2 * COILS.air) / (AT.far[2] / AT.far[4]);
    const high = (at.size * AT.far[3]) / AT.far[4]; at.coils = Math.floor((at.neck - high) / (COILS.lap * high)) + 1; // as many as go from the floor to his neck
  }
  const changed = () => at.a2 >= TURNS;
  // One half of each coil, from the floor up. They open when the change is done, or a beat is missed.
  function coils(ctx, view, state, cell) {
    const own = tailOf(sheet, setOf(state, state.finish.winner), AT.shepherd[0]);
    const { spot, a0, a2 } = at, high = (at.size * cell[3]) / cell[4], open = part(Math.max(at.gone, a2 - TURNS) / OPENS), [far, pace] = calm() ? COILS.still : a2 >= 0 ? COILS.fast : COILS.sway;
    if (a0 < 0 || open >= 1) return;
    for (let i = 0; i < at.coils; i++) {
      const shut = part((a0 - COILS.every * i) / COILS.closes);
      if (shut <= 0) continue;
      ctx.globalAlpha = shut * (1 - open);
      put(ctx, view, own, cell, spot + far * Math.sin(state.tick * pace + 1.3 * i), i * COILS.lap * high, at.size * (1 + COILS.wide * (1 - smooth(shut)) + open));
    }
    ctx.globalAlpha = 1;
  }
  const light = () => part(at.a2 / TURNS) * (1 - part((at.a2 - TURNS - LIGHT.holds) / LIGHT.falls));

  return {
    sheet,
    wear(state) { for (const f of state.fighters) if (f.charId === 'madonna') tailOf(sheet, setOf(state, f.idx), AT.shepherd[0]); },
    cast(state, actors, play) {
      places(state, play);
      const { side, a0, a1, a2 } = at, w = state.fighters[state.finish.winner];
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        if (f.idx !== state.finish.winner) { mine.hidden = changed(); continue; } // the shepherd is in his place
        mine.facing = side; mine.waits = state.phase === 'finish' || (a2 >= 0 && a2 < FINGER.at + FINGER.lasts);
        const u = state.phase === 'finish' && a0 < 0 ? Math.min(1, state.phaseTicks / WALK) : 1, went = Math.min(Math.abs(at.near - at.home), STEP * (a2 - GOES)), poke = a2 - FINGER.at;
        mine.x = w.x + (at.home - w.x) * u;
        if (play.missed >= 0) continue; // she stands where she was, as the game has her
        if (u < 1 && Math.abs(at.home - w.x) > 2) mine.action = (at.home - w.x) * side > 0 ? 'walkF' : 'walkB';
        else if (a2 >= GOES) {
          mine.x = at.home + side * went;
          if (went < Math.abs(at.near - at.home)) mine.action = 'walkF';
          else if (poke >= 0 && poke < FINGER.lasts) { mine.action = 'attack'; mine.moveId = FINGER.move; mine.actionTick = poke; }
        } else if (a2 >= 0 && a2 < COILS.lasts) { mine.action = 'attack'; mine.moveId = COILS.move; mine.actionTick = a2; }
        else if (a2 < 0 && a1 >= 0 && a1 < FRUIT.lasts) { mine.action = 'attack'; mine.moveId = FRUIT.move; mine.actionTick = a1; }
        else if (a1 < 0 && a0 >= 0 && a0 < COILS.lasts) { mine.action = 'attack'; mine.moveId = COILS.move; mine.actionTick = a0; }
      }
      return shown;
    },
    // Under the bodies: the far half of the coils, and the light.
    behind(ctx, view, state, play) {
      places(state, play);
      const much = light();
      glow(ctx, view, BLUE, at.spot, at.neck / 2, LIGHT.blue[0] + LIGHT.blue[1] * much, LIGHT.blue[2] * much);
      glow(ctx, view, GOLD, at.spot, at.neck / 2, LIGHT.gold[0] + LIGHT.gold[1] * much, LIGHT.gold[2] * much);
      coils(ctx, view, state, AT.far);
    },
    over(ctx, view, state, cast, play) {
      places(state, play);
      const { side, spot, a1, a2 } = at, fin = state.finish, l = state.fighters[1 - fin.winner];
      // the shepherd, crooked until her finger is on him
      if (changed()) {
        const poked = a2 - FINGER.at - FINGER.hit, e = play.last - RULES.FATALITY_TICKS, half = (CLAY * AT.shepherd[3]) / AT.shepherd[4] / 2;
        const lean = side * (poked < 0 ? LEANS : calm() ? 0 : LEANS * spring(poked / FINGER.settles) + ROCK * stir(e, ROCKS));
        turned(ctx, view, sheet, AT.shepherd, spot + half * Math.sin(lean), half * Math.cos(lean), CLAY, lean, 1, side);
      }
      coils(ctx, view, state, AT.near);
      // the apple, before his face: whole until he bites
      const mouth = at.neck + 12, out = l.facing * FRUIT.out, bite = a1 - FRUIT.bite, gone = part(at.gone / OPENS);
      if (a1 >= 0 && !changed() && gone < 1) {
        const lunge = bite >= 0 && bite < FRUIT.bites ? FRUIT.lunge * (1 - Math.abs(2 * bite / FRUIT.bites - 1)) : 0, falls = (1 - part(a1 / FRUIT.falls)) ** 2;
        ctx.globalAlpha = 1 - gone;
        put(ctx, view, painted('apple').img, APPLE[bite >= FRUIT.bites / 2 ? 1 : 0], spot + out - l.facing * lunge, mouth - 24 + FRUIT.high * falls + (calm() ? 0 : 3 * Math.sin(state.tick * 0.25)) + 60 * gone, FRUIT.size);
        ctx.globalAlpha = 1;
      }
      // the venom goes up from it, and through the change
      if (a2 >= 0 && a2 < TURNS + RISES) {
        for (let i = 0; i < DROPS; i++) {
          const up = ((a2 + 3 * i) % RISES) / RISES;
          ctx.globalAlpha = (1 - up) * (1 - part((a2 - TURNS) / RISES));
          put(ctx, view, venomOf().img, DROP, spot + out + 60 * (noise(i) - 0.5) + 6 * Math.sin(a2 * 0.4 + i), mouth + 6 + 70 * up, 1 + up);
        }
        ctx.globalAlpha = 1;
      }
      // the flash that hides the change
      glow(ctx, view, GOLD, spot, at.neck / 2, 2 * at.neck + LIGHT.gold[1], (calm() ? 0.4 : 0.9) * (1 - part(Math.abs(a2 - TURNS) / LIGHT.flash)));
      // her halo rings: when her finger has put him straight, and with less motion when all is done, where the shepherd would rock
      const one = cast[0].f.idx === fin.winner ? cast[0] : cast[1], head = boneOf(one.bones, 'head'), rung = (a2 - FINGER.at - FINGER.hit - HALO.after) / HALO.rings;
      const ring = rung > 0 && rung < 1 ? rung : calm() ? stir(play.last - RULES.FATALITY_TICKS, ROCKS) / 2 : 0;
      if (head && ring > 0) {
        const k = view.scale, r = (HALO.from + (HALO.to - HALO.from) * ring) * k;
        ctx.globalAlpha = 1 - ring; ctx.strokeStyle = `rgb(${GOLD})`; ctx.lineWidth = 3 * k;
        ctx.beginPath(); ctx.ellipse(view.offX + (one.f.x + one.body.facing * head.x2) * k, view.offY + (STAGE.FLOOR_Y - one.f.y - head.y2 - HALO.up) * k, r, r * HALO.flat, 0, 0, 2 * Math.PI); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    },
  };
}
