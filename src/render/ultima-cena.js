import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { drawFish } from './props.js';
import { noise } from './supers.js';
import { FRAME } from './view.js';
import { boneOf, copyOf, glow, part, puff, put, sheetOf, spring, stir, turned, written } from './finisher-kit.js';

// L'Ultima Cena, the finisher of Gesù. The whip cracks and the table of the money changers comes down between the two, laid: who has lost sits at it.
// One loaf and one fish, and they double until the table sags. He eats all of it, a word at each bite. Then the bill unrolls over the cloth; Gesù pats
// his pockets, shows that they are empty, and goes. When all is done who is left at the table nods, full.
// What Gesù does with his body is his own moves: `cacciata` for the whip, `moltiplica` for the loaves; a guard is his hands on his pockets.
const AT = { table: [0, 0, 375, 148, 1.5], bill: [377, 0, 112, 620, 2] };
const LOAF = [0, 0, 80, 52, 2];
const LIGHT = '255, 233, 168', CORD = ['#1c120a', '#e2c488'];

const WALK = 40, SEAT = 190;           // ticks he takes to come; units from who has lost he stands at: the two ends of the table
const TABLE = { top: 84, high: 620, falls: 7, settles: 16, sags: 0.006, away: 14 }; // where things lie on it; it comes down from, in so many ticks, and settles; how much wider and lower each thing on it makes it; ticks it goes in
const WHIP = { move: 'cacciata', hit: 5, lasts: 57, from: 2, to: 9, crack: 4, up: 150, thick: 3 };
const MORE = { move: 'moltiplica', at: 12, every: 8, most: 16, lasts: 28 }; // a loaf and a fish, and twice as many at each step
const DISH = { cols: 8, gap: 26, row: 15, fish: [30, 13] };
const EATS = 3, NOD = 0.14;            // ticks for each thing he eats; radians his head goes down at each
const GNAM = { up: 215, px: 48, room: 170, ink: '#fff3b0', edge: '#2a1608' };
const BILL = { at: 54, unrolls: 12, size: 1.3, up: 52, slam: 5, from: 1.6, px: 50, room: 330, ink: '#1c120a' }; // over the cloth, as large on any screen
const PATS = { at: 74, every: 5, until: 104 }, LEAVES = 126, STEP = 7; // his hands on his pockets and off; then they are up, empty; then he goes
const FULL = 12;                       // when all is done: ticks of one nod

const TAU = 2 * Math.PI, wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));
let bread = null;
function loaf() { // painted once
  if (bread) return bread;
  bread = document.createElement('canvas'); bread.width = LOAF[2]; bread.height = LOAF[3];
  const g = bread.getContext('2d'), crust = g.createLinearGradient(0, 4, 0, 48);
  crust.addColorStop(0, '#f0bf74'); crust.addColorStop(0.55, '#c27f35'); crust.addColorStop(1, '#6e3f16'); g.fillStyle = crust; g.beginPath(); g.ellipse(40, 27, 37, 21, 0, 0, TAU); g.fill();
  g.strokeStyle = '#f9e3b4'; g.lineWidth = 4; g.lineCap = 'round'; for (let x = 23; x < 60; x += 16) { g.beginPath(); g.moveTo(x - 5, 17); g.quadraticCurveTo(x + 4, 22, x + 5, 32); g.stroke(); }
  return bread;
}

export function createScene({ calm }) {
  const sheet = sheetOf('ultima-cena'), copies = [], shown = [], fish = { x: 0, y: 0, w: DISH.fish[0], h: DISH.fish[1], dir: 1, tick: 0 }, words = T.fatalities.ultima_cena;
  const at = { side: 1, spot: 0, seat: 0, table: 0, a0: -1, a1: -1, a2: -1, gone: 0, laid: 0, left: 0 };
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], held = Math.max(0, play.missed);
    at.side = Math.sign(l.x - w.x) || w.facing; at.spot = l.x; at.seat = wall(l.x - at.side * SEAT); at.table = (l.x + at.seat) / 2;
    at.a0 = play.t[0] - held; at.a1 = play.t[1] - held; at.a2 = play.t[2]; at.gone = part(play.missed / TABLE.away); // a beat that is missed stops the clocks, and the table goes
    at.laid = at.a1 < MORE.at ? 0 : Math.min(MORE.most, 2 * 2 ** Math.floor((at.a1 - MORE.at) / MORE.every)); // what has been put on it
    at.left = at.laid - (at.a2 < 0 ? 0 : Math.min(at.laid, Math.floor(at.a2 / EATS)));                         // and what is left of it
  }
  const down = () => at.a0 >= WHIP.hit + TABLE.falls; // the table is on the floor
  const eats = () => at.a2 >= 0 && at.left > 0;
  // The bill: it unrolls from his end of the table to the other, over the cloth; its length is the height of its picture.
  function bill(ctx, view, screen) {
    const out = part((at.a2 - BILL.at) / BILL.unrolls), said = at.a2 - BILL.at - BILL.unrolls, c = AT.bill, s = (screen.scale * BILL.size) / c[4], f = screen.scale / view.scale;
    if (out <= 0) return;
    ctx.save(); ctx.translate(view.offX + at.table * view.scale, view.offY + (STAGE.FLOOR_Y - BILL.up) * view.scale); ctx.rotate((-at.side * Math.PI) / 2);
    ctx.drawImage(sheet, c[0], c[1], c[2], c[3] * out, (-c[2] * s) / 2, (-c[3] * s) / 2, c[2] * s, c[3] * s * out);
    ctx.restore();
    if (said >= 0) written(ctx, view, words.bill, at.table, BILL.up, BILL.px * f, BILL.room * f, BILL.ink, null, 0, calm() ? 1 : 1 + (BILL.from - 1) * (1 - part(said / BILL.slam)) ** 2);
  }

  return {
    sheet,
    cast(state, actors, play) {
      places(state, play);
      const { side, a0, a1, a2 } = at, w = state.fighters[state.finish.winner];
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        if (f.idx !== state.finish.winner) { // who has lost sits at the table, eats, and stays there
          if (play.missed >= 0 || !down()) continue;
          mine.action = 'crouch';
          if (eats()) mine.turn = calm() || Math.floor(a2 / EATS) % 2 ? 0 : NOD;
          else mine.turn = (calm() ? NOD / 3 : NOD) * stir(play.last - RULES.FATALITY_TICKS, FULL);
          continue;
        }
        const u = state.phase === 'finish' && a0 < 0 ? Math.min(1, state.phaseTicks / WALK) : 1, pats = a2 - PATS.at;
        mine.facing = side; mine.x = w.x + (at.seat - w.x) * u; mine.waits = state.phase === 'finish' || (a2 >= 0 && a2 < PATS.until);
        if (play.missed >= 0) continue; // he stands where he was, as the game has him
        if (u < 1 && Math.abs(at.seat - w.x) > 2) mine.action = (at.seat - w.x) * side > 0 ? 'walkF' : 'walkB';
        else if (a2 >= LEAVES) { mine.facing = -side; mine.action = 'walkF'; mine.x = at.seat - side * STEP * (a2 - LEAVES); mine.hidden = mine.x < -FRAME.W || mine.x > STAGE.W + FRAME.W; } // far from any picture
        else if (pats >= 0 && a2 < PATS.until && Math.floor(pats / PATS.every) % 2 === 0) mine.action = 'blockstun';
        else if (a2 < 0 && a1 >= 0 && a1 < MORE.lasts) { mine.action = 'attack'; mine.moveId = MORE.move; mine.actionTick = a1; }
        else if (a1 < 0 && a0 >= 0 && a0 < WHIP.lasts) { mine.action = 'attack'; mine.moveId = WHIP.move; mine.actionTick = a0; }
      }
      return shown;
    },
    behind() {},
    over(ctx, view, state, cast, play, screen) {
      places(state, play);
      const { side, spot, table, a0, a2, gone, left } = at, k = view.scale, fell = a0 - WHIP.hit, landed = fell - TABLE.falls;
      if (a0 < 0 || gone >= 1) return;
      // the whip: a cord from his hand to where the table will be, and a crack
      const one = cast[0].f.idx === state.finish.winner ? cast[0] : cast[1], hand = boneOf(one.bones, 'armF_l');
      if (hand && gone <= 0 && a0 >= WHIP.from && a0 < WHIP.to) {
        const hx = view.offX + (one.f.x + one.body.facing * hand.x2) * k, hy = view.offY + (STAGE.FLOOR_Y - one.f.y - hand.y2) * k, tx = view.offX + table * k, ty = view.offY + (STAGE.FLOOR_Y - WHIP.up) * k;
        ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + tx) / 2, Math.min(hy, ty) - 60 * k, tx, ty);
        ctx.strokeStyle = CORD[0]; ctx.lineWidth = (WHIP.thick + 4) * k; ctx.stroke(); ctx.strokeStyle = CORD[1]; ctx.lineWidth = WHIP.thick * k; ctx.stroke();
      }
      if (gone <= 0 && fell >= 0 && fell < WHIP.crack) glow(ctx, view, LIGHT, table, WHIP.up, 160, 1 - fell / WHIP.crack);
      if (fell < 0) return;
      // the table: it comes down laid, sags under what is put on it, and goes up again if a beat is missed
      const sag = 1 + TABLE.sags * left + (calm() ? 0 : 0.1 * spring(landed / TABLE.settles)), high = TABLE.high * (1 - part(fell / TABLE.falls)) ** 2, tall = AT.table[3] / AT.table[4];
      if (gone > 0) { turned(ctx, view, sheet, AT.table, table, tall / 2 + 26 * play.missed, 1, calm() ? 0 : 0.1 * play.missed * side, 1 - gone); return; }
      put(ctx, view, sheet, AT.table, table, high, 1, sag);
      if (landed >= 0 && landed < TABLE.settles) for (let d = -1; d <= 1; d += 2) puff(ctx, view, table + d * (120 + 4 * landed), 10 + landed, 60 + 5 * landed, 0.7 * (1 - landed / TABLE.settles));
      // what is on it: loaves and fishes, in two rows; the fish are fresh
      for (let j = 0; j < left; j++) {
        const x = table + ((j % DISH.cols) - (DISH.cols - 1) / 2) * DISH.gap, up = TABLE.top / sag + Math.floor(j / DISH.cols) * DISH.row;
        if (j % 2 === 0) put(ctx, view, loaf(), LOAF, x, up, 1);
        else { fish.x = x; fish.y = up; fish.dir = side; fish.tick = calm() ? 0 : state.tick + 5 * j; drawFish(ctx, view, fish); }
      }
      // a word at each bite
      if (a2 >= 0 && left > 0 && a2 % EATS < EATS - 1) {
        const bite = Math.floor(a2 / EATS), still = calm() ? 0 : 1;
        written(ctx, view, words.bite, spot + still * 40 * (noise(bite) - 0.5), GNAM.up + still * 24 * (noise(bite + 9) - 0.5), GNAM.px, GNAM.room, GNAM.ink, GNAM.edge, still * 0.3 * (noise(bite + 3) - 0.5));
      }
      bill(ctx, view, screen);
    },
  };
}
