import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { drawSpot } from './lighting.js';
import { FRAME } from './view.js';
import { fontOf, widthOf } from './words.js';
import { copyOf, part, puff, put, sheetOf, smooth, spring, stir, turned } from './finisher-kit.js';

// Pacco Regalo, the finisher of Babbo Natale. A box comes down over who has lost, the paper goes round it, a bow pulls it tight: each is seen when its
// word is said, and what is left of him is smaller every time. The courier has his moment, turns and goes: nobody was at home. The label slams in
// behind his back, as wide as the stable. When all is done, somebody kicks from the inside.
const AT = { box: [0, 0, 300, 325, 1.25], paper: [302, 0, 255, 263, 1.5], parcel: [559, 0, 220, 234, 2], bow: [781, 0, 120, 137, 2], tag: [903, 0, 238, 521, 1.25] }; // from the tool that packs the sheet
const HIGH = 620, BOX_FALLS = 7;       // units over the floor the box and the bow come from; ticks the box comes down in
const SETTLE = 16, SQUEEZE = 12;       // ticks a thing swings for when it lands; ticks it gets smaller in
const BOX = [1, 0.7], PAPER = [0.99, 0.78], PARCEL = [1.2, 0.95]; // the size of each as it comes, as wide as what it comes over, and where it is pushed to
const WRAP = 10, BOW = 6;              // ticks the paper goes round in; ticks the bow comes down in
const DUST = 10, BLOOD = { out: 100, up: 8 }; // ticks of dust at the sides of the box; where a little blood comes out from under it, as it shuts
const TAG = { at: 58, slam: 5, from: 1.6, aside: 60, edge: 16, y: 262, lean: -0.06, back: 118, flies: 14 }; // the label: the tick of the last picture it slams in at, over the parcel and a little away from who goes; when it goes to the parcel
const HANGS = { x: 30, up: 14, size: 0.2, turn: 0.35 }; // where it stays on the parcel: beside the bow, under its top
const WORDS = { px: 50, room: 236, at: 0.165, ink: '#a3241b' }; // its words: units high, units of paper for a line, how far down the label their middle is
const LEAVES = 45, WALK = 7;           // the tick of the last picture the courier turns at; units a tick
const KICK = { lasts: 10, up: 16, bow: [0.1, 0.42, 9] }; // from the inside: ticks of a jump, units; with less motion the bow alone, where it is on the parcel, of its width and height, and how far it goes
const AWAY = 16;                       // ticks what he was in takes to go, when a beat is missed

// A text on two lines, broken at the space nearest to its middle.
function lines(text) {
  let at = -1;
  for (let i = text.indexOf(' '); i >= 0; i = text.indexOf(' ', i + 1)) if (at < 0 || Math.abs(i - text.length / 2) < Math.abs(at - text.length / 2)) at = i;
  return at < 0 ? [text] : [text.slice(0, at), text.slice(at + 1)];
}

export function createScene({ calm = () => false } = {}) {
  const sheet = sheetOf('pacco-regalo'), words = lines(T.fatalities.pacco_regalo.label), copies = [], shown = [], spot = { l: 0, r: 0, up: 0 };
  const now = { cell: null, size: 1, wide: 1, up: 0, a0: 0, a1: 0, a2: 0, kick: 0 };
  // What he is in at this tick, and how: false before the box, and when a beat was missed and it has gone.
  function wrapping(play) {
    const a0 = play.t[0], a1 = play.t[1], a2 = play.t[2], swings = calm() ? 0 : 1;
    now.a0 = a0; now.a1 = a1; now.a2 = a2; now.up = 0; now.wide = 1; now.kick = stir(play.last - RULES.FATALITY_TICKS, KICK.lasts);
    if (!(a0 >= 0) || play.missed >= AWAY) return false;
    if (a2 >= BOW) { // the parcel with its ribbons, pulled tight
      now.cell = AT.parcel; now.size = PARCEL[0] + (PARCEL[1] - PARCEL[0]) * smooth(part((a2 - BOW) / SQUEEZE)); now.wide = 1 - 0.22 * swings * spring((a2 - BOW) / SETTLE); now.up = swings * KICK.up * now.kick;
    } else if (a1 >= WRAP) { // in its paper
      now.cell = AT.paper; now.size = PAPER[0] + (PAPER[1] - PAPER[0]) * smooth(part((a1 - WRAP) / SQUEEZE));
    } else { // the box: it comes down, lands, and he is pushed down in it
      const t = a0 - BOX_FALLS;
      now.cell = AT.box; now.size = BOX[0] + (BOX[1] - BOX[0]) * smooth(part((t - 4) / SQUEEZE)); now.up = t < 0 ? HIGH * (1 - (a0 / BOX_FALLS) ** 2) : 0; now.wide = 1 + 0.12 * swings * spring(t / SETTLE);
    }
    return true;
  }
  const wide = () => (now.cell[2] / now.cell[4]) * now.size * now.wide, tall = () => ((now.cell[3] / now.cell[4]) * now.size) / now.wide;

  // The label: it slams in as wide as the stable, so that it is read, over the parcel and a little to the side that nobody walks out by; then it goes
  // where a label is. `t`: ticks of the last picture; `away`: the side of who has lost.
  function label(ctx, view, screen, t, x, away) {
    if (t < TAG.at || sheet.naturalWidth === 0) return;
    const c = AT.tag, fly = smooth(part((t - TAG.back) / TAG.flies)), big = screen.scale, small = view.scale * HANGS.size, k = big + (small - big) * fly;
    const w = (c[2] / c[4]) * big, h = (c[3] / c[4]) * big, room = h / 2 + TAG.edge * big; // lying on its side: its length is its height in the sheet
    const sx = Math.max(screen.offX + room, Math.min(screen.offX + FRAME.W * big - room, view.offX + x * view.scale + away * TAG.aside * big)), sy = screen.offY + TAG.y * big;
    const tx = view.offX + (x + HANGS.x) * view.scale, ty = view.offY + (STAGE.FLOOR_Y - now.up - tall() + HANGS.up) * view.scale;
    const slam = (calm() ? 1 : 1 + (TAG.from - 1) * (1 - part((t - TAG.at) / TAG.slam)) ** 2) * (k / big);
    ctx.save();
    ctx.translate(sx + (tx - sx) * fly, sy + (ty - sy) * fly); ctx.rotate((TAG.lean - Math.PI / 2) * (1 - fly) + HANGS.turn * fly); ctx.scale(slam, slam); // lying on its side while it is read
    ctx.drawImage(sheet, c[0], c[1], c[2], c[3], -w / 2, -h / 2, w, h);
    const font = fontOf(Math.round(WORDS.px * big));
    ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = WORDS.ink; ctx.font = font;
    for (let i = 0; i < words.length; i++) {
      const fit = Math.min(1, (WORDS.room * big) / widthOf(ctx, font, words[i]));
      ctx.save(); ctx.translate(WORDS.at * h, (i - (words.length - 1) / 2) * WORDS.px * 1.02 * big); ctx.scale(fit, fit); ctx.fillText(words[i], 0, 0); ctx.restore();
    }
    ctx.restore();
  }

  return {
    sheet,
    tap(state, beat, things) {
      const x = state.fighters[1 - state.finish.winner].x;
      if (beat === 0) for (let dir = -1; dir <= 1; dir += 2) things.bleed(state, { x: x + dir * BLOOD.out, y: BLOOD.up, dir }, BOX_FALLS);
    },
    // Who has lost is not seen once the box is over him; who has won waits through the beats, has his moment, and goes.
    cast(state, actors, play) {
      const fin = state.finish, boxed = wrapping(play) && now.a0 >= BOX_FALLS && play.missed < 0, t = play.last, loser = state.fighters[1 - fin.winner];
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine;
        mine.waits = f.idx === fin.winner && state.phase === 'finish';
        if (f.idx !== fin.winner) mine.hidden = boxed;
        else if (t >= LEAVES) { const away = Math.sign(f.x - loser.x) || -f.facing; mine.facing = away; mine.action = 'walkF'; mine.x = f.x + away * WALK * (t - LEAVES); mine.hidden = mine.x < -FRAME.W || mine.x > STAGE.W + FRAME.W; } // far from any picture
      }
      return shown;
    },
    behind(ctx, view, state, play) {
      if (!wrapping(play) || play.missed >= 0) return;
      const x = state.fighters[1 - state.finish.winner].x, half = wide() / 2;
      spot.l = x - half; spot.r = x + half; spot.up = now.up; drawSpot(ctx, view, spot);
    },
    over(ctx, view, state, cast, play, screen) {
      if (!wrapping(play)) return;
      const x = state.fighters[1 - state.finish.winner].x, away = Math.sign(x - state.fighters[state.finish.winner].x) || 1, { cell, size, up, a0, a1, a2 } = now;
      if (play.missed >= 0) { // a beat was missed: what he was in flies off, and he is there again
        const t = play.missed;
        turned(ctx, view, sheet, cell, x, tall() / 2 + 26 * t, size, calm() ? 0 : 0.2 * t, 1 - t / AWAY);
        return;
      }
      put(ctx, view, sheet, cell, x, up, size, now.wide);
      if (cell === AT.box) {
        if (a1 > 0) put(ctx, view, sheet, AT.paper, x, 0, PAPER[0], 1, a1 / WRAP); // the paper goes round it, from one side to the other
        const t = a0 - BOX_FALLS;
        if (t >= 0 && t < DUST) for (let side = -1; side <= 1; side += 2) puff(ctx, view, x + side * (wide() / 2 + 5 * t), 12 + t, 60 + 6 * t, 0.7 * (1 - t / DUST));
      } else if (cell === AT.paper && a2 >= 0) put(ctx, view, sheet, AT.bow, x, tall() - 12 + HIGH * (1 - (a2 / BOW) ** 2), 1); // the bow comes down on it
      else if (cell === AT.parcel && calm() && now.kick > 0) put(ctx, view, sheet, AT.bow, x + KICK.bow[0] * wide(), (1 - KICK.bow[1]) * tall() + KICK.bow[2] * now.kick, size); // with less motion the kick moves the bow only
      label(ctx, view, screen, play.last, x, away);
    },
  };
}
