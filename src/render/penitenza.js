import { ATLAS } from '../data/atlas/index.js';
import { rigOf } from '../data/rigs/index.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { copyOf, glow, part, puff, put, sheetOf, smooth, spring, stir, turned, written } from './finisher-kit.js';
import { colorOf } from './palette.js';
import { poseFor } from './poses.js';
import { solve } from './rig.js';
import { lay } from './rigs.js';

// La Penitenza, the finisher of Padre Pio. He is in two places, one at each side of who has lost, who goes down on his knees; a confessional comes out of the floor and he is put in it. The two shut a door
// each, and the plate says that it is taken. He says his prayers, and at each there is more light in the cracks. The doors open: it is free, and there is nothing left of him, he was sin and nothing else;
// but for his clothes, folded, with a halo on them. When all is done two eyes look out of the clothes.
// What Padre Pio does with his body is his own moves, and his double does the same. No blood here, and no light from his hands: the light is that of the prayers.
Object.assign(T.fatalities.penitenza, { beats: ['IN GINOCCHIO!', 'TRE AVE!', 'TRE PATER!'], says: ['AVE!', 'PATER!'], signs: ['OCCUPATO', 'LIBERO'] }); // its words, which the first page does not carry
const AT = { box: [0, 0, 276, 408, 1.5], leaf: [278, 0, 84, 258, 1.5], cracks: [364, 0, 140, 200, 1], busy: [278, 260, 129, 30, 1.5], free: [278, 292, 129, 30, 1.5], robe: [278, 324, 123, 36, 1.5], shirt: [278, 362, 99, 21, 1.5], halo: [410, 260, 111, 42, 1.5], eyes: [410, 304, 80, 36, 2] };
const HIGH = 272, DOOR = { x: 56, up: 16, wide: 104, high: 156, cushion: 27, light: 102, plate: 205, jamb: [10, 64] }; // of the confessional, in units: its hinges from its middle, what there is room for behind them, and how wide a jamb is and how high a hem may hang out by it

const WALK = 40, HOME = 146;              // ticks he takes to come; units from the middle of it that he and his double stand at
const CALL = { move: 'bilocazione', lasts: 29, there: 6 }, KNEES = { from: 10, down: 15, tick: Math.ceil(0.6 * RULES.GETUP_TICKS) }; // ticks since the first act began; and the one of getting up at which he is on a knee
const RISES = { from: 12, takes: 18, settles: 14 }, IN = { from: 28, takes: 14, arc: 18 }, READY = 46;
const SHUT = { move: 'stimmate', lasts: 36, from: 6, hit: 14, settles: 16, open: 1.95 }, BUSY = 17, PRAYS = { move: 'miracolo', holds: 12, lasts: 62 }; // `open`: how far a door is, in radians
const AVE = [20, 31, 42], SAID = 54, PATER = [6, 18, 30], GONE = 34; // each prayer; then he is not there any more
const LIGHT = [0.2, 0.32, 0.44, 0.62, 0.8, 1], HOPS = [4, 4, 5, 7, 9, 12], WORD = { lasts: 24, x: [-92, 92, 0], up: [224, 228, 236], rises: 20, px: [36, 44], slam: 4 };
const OPENS = { at: 44, takes: 7, settles: 18 }, FREE = 50, SLAM = { takes: 5, from: 1.8 }, HALO = { from: 54, takes: 10, falls: 130, settles: 22, up: 71 }, DONE = 80, KICK = 13;
const AWAY = 16;                          // ticks it takes to go back into the floor, when a beat is missed
const ENDS = 204;                         // units from the ends of the stage to the middle of it: one of the two is on each side

const wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));
// Him on his knees: where the middle of him is, from the middle of his feet, and how large he may be to be in there, with what he has on his head: a hat, or horns.
const kneelers = new Map(), FLESH = 12;
function kneelerOf(char) {
  if (!kneelers.has(char.id)) {
    const rig = rigOf(char), size = char.stats.h / 200, bones = solve(rig, lay(rig, poseFor({ action: 'getup', actionTick: KNEES.tick, y: 0, vy: 0 }, char, 0), { floor: 0 }), size), xs = bones.flatMap((b) => [b.x1, b.x2]), low = Math.min(...xs), high = Math.max(...xs), { unit, pieces: { head } } = ATLAS[char.id], over = ((head.w - head.ax - head.len) / unit) * size;
    kneelers.set(char.id, { x: (low + high) / 2, size: Math.min(1, DOOR.wide / (high - low + 2 * FLESH), DOOR.high / (Math.max(...bones.map((b) => b.y2)) + Math.max(FLESH, over))) });
  }
  return kneelers.get(char.id);
}

export function createScene({ calm }) {
  const sheet = sheetOf('penitenza'), copies = [], shown = [], words = T.fatalities.penitenza, clothes = new Map(), still = () => (calm() ? 0 : 1);
  const at = { side: 1, spot: 0, home: 0, a0: -1, b1: -1, b2: -1, end: -1, out: 0, hop: 0, lean: 0, open: 0, light: 0 };
  // The clocks of the three acts: who is quick with the next tap waits for the end of what is being done. Then how much of the confessional is out of the floor, how far it is off it, how far its doors are open and the light in it.
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], held = Math.max(0, play.missed), live = still();
    at.side = Math.sign(l.x - w.x) || w.facing; at.winner = fin.winner; at.spot = Math.max(ENDS, Math.min(STAGE.W - ENDS, l.x)); at.home = wall(at.spot - at.side * HOME);
    const a0 = at.a0 = Math.max(-1, play.t[0] - held), b1 = at.b1 = Math.max(-1, Math.min(play.t[1] - held, a0 - READY)), b2 = at.b2 = Math.max(-1, Math.min(play.t[2], b1 - SAID)); at.end = play.last - RULES.FATALITY_TICKS;
    at.out = smooth(part((a0 - RISES.from) / RISES.takes)) * (1 - part(play.missed / AWAY));
    at.hop = at.lean = at.light = 0; const ticks = [...AVE.map((t) => b1 - t), ...PATER.map((t) => b2 - t)];
    ticks.forEach((t, i) => { const u = t / 9; if (t >= 0) at.light += (LIGHT[i] - (LIGHT[i - 1] ?? 0)) * smooth(part(t / 6)); if (t > 0 && u < 1) { at.hop = live * HOPS[i] * 4 * u * (1 - u); at.lean = live * (i % 2 ? -1 : 1) * 0.003 * at.hop; } });
    const shuts = part((b1 - SHUT.from) / (SHUT.hit - SHUT.from)), opens = part((b2 - OPENS.at) / OPENS.takes);
    at.open = SHUT.open * (b2 >= OPENS.at ? opens * (2 - opens) + live * 0.14 * spring((b2 - OPENS.at - OPENS.takes) / OPENS.settles) : 1 - shuts * shuts + live * 0.07 * Math.abs(spring((b1 - SHUT.hit) / SHUT.settles)));
  }
  const slam = (t) => 1 + still() * (SLAM.from - 1) * (1 - part(t / SLAM.takes)) ** 2;

  // What is of the confessional, with the floor at its foot: what is under the floor is not seen.
  function standing(ctx, view, draw) {
    const k = view.scale, y = view.offY + STAGE.FLOOR_Y * k; ctx.save();
    if (at.out < 1) { ctx.beginPath(); ctx.rect(view.offX + (at.spot - 200) * k, y - 400 * k, 400 * k, 400 * k); ctx.clip(); }
    ctx.translate(view.offX + at.spot * k, y - (at.hop - HIGH * (1 - at.out)) * k); ctx.rotate(at.lean); ctx.translate(-view.offX - at.spot * k, -y); draw(); ctx.restore();
  }
  // Who is in there is behind the doors, and the hem of a long robe behind the jambs: they are drawn once more, before him.
  const inside = (play) => at.b1 >= SHUT.from || (at.a0 >= IN.from + IN.takes && play.missed < 0);
  function jambs(ctx, view) {
    const k = view.scale, [wide, high] = DOOR.jamb, y = view.offY + (STAGE.FLOOR_Y - DOOR.up - high) * k; ctx.save(); ctx.beginPath(); for (const x of [-DOOR.x - wide, DOOR.x]) ctx.rect(view.offX + (at.spot + x) * k, y, wide * k, high * k);
    ctx.clip(); put(ctx, view, sheet, AT.box, at.spot, 0); ctx.restore();
  }
  // The two doors, each on its hinge: open, one sees them from the side, and they are nearer.
  function doors(ctx, view) {
    if (sheet.naturalWidth === 0) return; const c = AT.leaf, k = view.scale, w = c[2] / c[4], h = c[3] / c[4], near = 1 + 0.06 * Math.sin(Math.min(Math.PI, at.open));
    for (let dir = -1; dir <= 1; dir += 2) { ctx.save(); ctx.translate(view.offX + (at.spot + dir * DOOR.x) * k, view.offY + (STAGE.FLOOR_Y - DOOR.up - h / 2) * k); ctx.scale(-dir * k * Math.cos(at.open), k * near); ctx.drawImage(sheet, c[0], c[1], c[2], c[3], 0, -h / 2, w, h); ctx.restore(); }
  }
  // His clothes: what is painted grey, in the colour of what he wears and in his second one.
  function clothesOf(state, { idx, charId }) {
    const worn = colorOf(state, idx), { accent } = getChar(charId).skin, key = `${worn} ${accent}`;
    if (!clothes.has(key)) clothes.set(key, [[AT.robe, worn], [AT.shirt, accent]].map(([[x, y, w, h, per], color]) => {
      const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = w; cv.height = h; g.drawImage(sheet, x, y, w, h, 0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(sheet, x, y, w, h, 0, 0, w, h);
      return [cv, [0, 0, w, h, per]];
    }));
    return clothes.get(key);
  }
  function pile(ctx, view, state) {
    const { spot, b2 } = at, [[robe, one], [shirt, two]] = clothesOf(state, state.fighters[1 - at.winner]), looks = stir(at.end, KICK), top = DOOR.cushion - 1 + one[3] / one[4], falls = part((b2 - HALO.from) / HALO.takes), k = view.scale;
    put(ctx, view, robe, one, spot, DOOR.cushion - 1);
    if (looks > 0) { ctx.fillStyle = '#160b08'; ctx.fillRect(view.offX + (spot - 28) * k, view.offY + (STAGE.FLOOR_Y - top - 18 * looks) * k, 56 * k, (18 * looks + 1) * k); const [x, y, w, h, per] = AT.eyes, high = Math.min(1, 1.1 * looks); put(ctx, view, sheet, [x, y, w, h * high, per], spot, top - 1); }
    put(ctx, view, shirt, two, spot, top - 1.5 + 17 * looks);
    if (falls > 0) turned(ctx, view, sheet, AT.halo, spot, HALO.up + 22 * looks + HALO.falls * (1 - falls * falls), 0.8, -0.1 + still() * 0.35 * spring((b2 - HALO.from - HALO.takes) / HALO.settles), part(4 * falls));
  }
  // The prayers: a word out of the lattice at each.
  function prayers(ctx, view) {
    [[at.b1, AVE], [at.b2, PATER]].forEach(([now, ticks], act) => ticks.forEach((from, i) => {
      const t = now - from; if (t < 0 || t >= WORD.lasts) return; const u = t / WORD.lasts;
      ctx.globalAlpha = Math.min(1, 3 * (1 - u)); written(ctx, view, words.says[act], at.spot + WORD.x[i], WORD.up[i] + WORD.rises * (2 * u - u * u), WORD.px[act], 150, '#fff6cf', '#3a1c0c', still() * 0.0016 * WORD.x[i], slam(t)); ctx.globalAlpha = 1;
    }));
  }

  return {
    sheet,
    cast(state, actors, play) {
      places(state, play);
      const { side, spot, home, a0, b1, b2 } = at, w = state.fighters[at.winner], l = state.fighters[1 - at.winner]; shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false; mine.twin = null; mine.on = 0;
        const does = (move, t) => { mine.action = 'attack'; mine.moveId = move; mine.actionTick = t; mine.moveConnect = null; mine.plain = true; };
        if (f.idx !== at.winner) {
          if (a0 < 0 || play.missed >= 0) continue;
          const { x, size } = kneelerOf(getChar(l.charId)), led = smooth(part((a0 - KNEES.from) / (IN.from - KNEES.from))), goes = part((a0 - IN.from) / IN.takes);
          mine.crouching = false; mine.facing = -side; mine.action = a0 < KNEES.from ? 'idle' : a0 < KNEES.down ? 'crouch' : 'getup'; mine.actionTick = KNEES.tick;
          mine.scale = 1 + (size - 1) * smooth(goes); mine.x = l.x + (spot + side * x * size - l.x) * led; mine.on = (DOOR.cushion - 4) * smooth(goes) + at.hop; mine.y = mine.on + 4 * IN.arc * goes * (1 - goes); mine.hidden = b2 >= GONE;
          continue;
        }
        const u = state.phase === 'finish' && a0 < 0 ? Math.min(1, state.phaseTicks / WALK) : 1;
        mine.facing = side; mine.x = w.x + (home - w.x) * u; mine.waits = state.phase === 'finish' || (b2 < DONE && a0 >= 0);
        if (play.missed >= 0) { mine.waits = false; continue; } // he stands where he was, as the game has him, and he is one
        if (a0 >= CALL.there) mine.twin = 2 * spot - home;
        if (u < 1 && Math.abs(home - w.x) > 2) mine.action = (home - w.x) * side > 0 ? 'walkF' : 'walkB';
        else if (b2 >= OPENS.at) { if (b2 - OPENS.at < PRAYS.lasts - PRAYS.holds && b2 < DONE) does(PRAYS.move, PRAYS.holds + b2 - OPENS.at); }
        else if (b1 >= SHUT.lasts) does(PRAYS.move, Math.min(PRAYS.holds, b1 - SHUT.lasts)); // their hands are on it until he is absolved
        else if (b1 >= 0) does(SHUT.move, b1);
        else if (a0 >= 0 && a0 < CALL.lasts) does(CALL.move, a0);
      }
      return shown;
    },
    behind(ctx, view, state, play) {
      places(state, play); const { spot, b1, b2, out } = at; if (out <= 0) return;
      standing(ctx, view, () => {
        put(ctx, view, sheet, AT.box, spot, 0);
        const free = b2 >= FREE, t = free ? b2 - FREE : b1 - BUSY; if (t >= 0) { const big = slam(t); turned(ctx, view, sheet, free ? AT.free : AT.busy, spot, DOOR.plate, big); written(ctx, view, words.signs[free ? 1 : 0], spot, DOOR.plate - 1, 17, 76, '#fffbe8', null, 0, big); }
        if (b2 >= GONE) { const shines = 1 - 0.72 * smooth(part((b2 - OPENS.at) / 40)); glow(ctx, view, '255, 232, 160', spot, 90, 200, shines); pile(ctx, view, state); }
        if (!inside(play) || b2 >= OPENS.at + OPENS.takes) doors(ctx, view);
      });
    },
    over(ctx, view, state, cast, play) {
      places(state, play); const { spot, side, home, a0, b1, b2, light, out } = at, gone = play.missed, live = still(), calls = gone >= 0 ? gone : a0 - CALL.there; if (a0 < CALL.there || gone >= AWAY) return;
      if (live && calls < 12) glow(ctx, view, '206, 176, 255', 2 * spot - home, 105, 300, 0.95 * (1 - calls / 12)); // he is there too; or he was
      const dust = gone >= 0 ? gone / AWAY : (a0 - RISES.from) / (RISES.takes + 10); if (dust > 0 && dust < 1) for (let i = -2; i <= 2; i++) puff(ctx, view, spot + 46 * i, 10 + 8 * dust, 60 + 50 * dust, 0.75 * (1 - dust));
      if (inside(play) && b2 < OPENS.at + OPENS.takes && out > 0) standing(ctx, view, () => {
        if (b2 < GONE && gone < 0) jambs(ctx, view); doors(ctx, view); if (light <= 0 || b2 >= OPENS.at) return;
        glow(ctx, view, '255, 214, 130', spot, DOOR.light, 420, 0.5 * light * light); turned(ctx, view, sheet, AT.cracks, spot, DOOR.light, 1, 0, light);
      });
      if (gone >= 0) return;
      prayers(ctx, view);
      const burst = b2 - OPENS.at; if (live && burst >= 0 && burst < 16) glow(ctx, view, '255, 244, 208', spot, 110, 640, (1 - burst / 16) ** 1.5);
    },
  };
}
