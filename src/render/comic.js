import { STAGE } from '../sim/constants.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { createCut } from './cut.js';
import { BARS_END } from './hud.js';
import { FRAME } from './view.js';
import { drawWord, fontOf, widthOf } from './words.js';

// The words of a fight, as in a comic: they come in, they are not only there. It reads the match and never touches it. What it keeps is told by the events of the
// fight, in their order, and a word that is one of a few is chosen by the tick: a replay says the same.
// Nothing is made in a frame: the combos are two for each fighter, the words at a point are a ring, a text is made once.
const SLAM = { from: 3, ticks: 6 }; // times its size a big word is when it comes; ticks it takes to be its own size
// The counter of a combo, under the bars of who gives it. Frame units; `most`: the size it grows to, 2 at each blow; `jump`: of its size more at a blow, for `lands` ticks;
// `stays`: ticks it is there after the combo, with its sum; `gap`: between the two; `grade`: the word under it, and how far under.
const COUNT = { x: [60, 900], top: 146, px: 48, most: 64, jump: 0.3, lands: 6, stays: 45, gap: 14, grade: { down: 52, px: 32 } };
const WHITE = '#ffffff', CREAM = '#fff3b0', GOLD = '#e8c547';
export const GRADES = [14, 12, 9, 7, 5, 3]; // blows: `combo14` ... `combo3` of the strings, those that are there
// A word at a point of the stage. Units; times its size when it comes, and ticks to be its size; ticks it lasts, and those it goes in; radians it leans, one way or the other;
// `head`: over the head of who is hit; `floor`: over the floor, the word of a body that comes down: it begins where he ends, as long on the floor as he is tall, on the side away from who threw him; `edge`: from the sides of the picture, at least.
const POP = { px: 40, from: 2.2, lands: 5, lasts: 34, goes: 8, tilt: 0.1, head: 34, floor: 90, edge: 12 };
const NEVER = -1e9;

const counts = [], sums = new Map(); // the texts of the counter, made once for each number
const countOf = (n) => (counts[n] ??= `${n} ${T.hits}`);
function sumOf(n) { let s = sums.get(n); if (!s) { s = `-${n}`; sums.set(n, s); } return s; }
const pick = (list, tick) => (list?.length ? list[tick % list.length] : null); // one of them in turn: a list of one, and none
function ink(ctx, text, x, y, fill) { ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y); }

// `calm` says whether less motion was asked for: then a word is there at its size, at once. `words`: the strings of the game.
export function createComic({ calm = () => false, words = T } = {}) {
  const grades = GRADES.map((n) => [n, words[`combo${n}`]]).filter(([, word]) => word);
  const gradeOf = (n) => { for (const [from, word] of grades) if (n >= from) return word; return null; };
  const blank = () => ({ n: 0, sum: 0, hit: NEVER, at: NEVER, said: false });
  const runs = [blank(), blank()], ends = [blank(), blank()]; // by who gives it: the combo that runs, and the last one that ended (`at`)
  const pops = Array.from({ length: 4 }, () => ({ text: '', born: NEVER, x: 0, y: 0, color: WHITE, tilt: 0, side: 0 }));
  const cut = createCut();
  let now = 0, next = 0, match = null, round = 0, stop = 0; // the stop of the blow of the last K.O., and the round it ended: the state does not tell how long it was, once it is over

  function end(a) {
    const r = runs[a];
    if (r.n >= 2) { const e = ends[a]; e.n = r.n; e.sum = r.sum; e.hit = r.hit; e.at = now; }
    r.n = 0;
  }
  function fresh(state) {
    now = state.tick;
    if (cut(state)) { for (const r of runs) r.n = 0; for (const e of ends) e.at = NEVER; for (const p of pops) p.born = NEVER; } // what a round says is not said in the next
    for (const f of state.fighters) if (runs[1 - f.idx].n > 0 && f.comboHits === 0) end(1 - f.idx); // he is on his feet again
  }
  function pop(text, x, y, color, side = 0) { // `side`: the word is all on that side of x, -1 or 1; 0: its middle is at x
    if (!text) return;
    const p = pops[next]; next = (next + 1) % pops.length;
    p.text = text; p.born = now; p.x = x; p.y = y; p.color = color; p.side = side; p.tilt = now % 2 ? POP.tilt : -POP.tilt;
  }

  function note(ev, state) {
    fresh(state);
    if (ev.type === 'hit' && !ev.blocked && !ev.armored) {
      const r = runs[ev.attacker], att = state.fighters[ev.attacker], def = state.fighters[ev.defender];
      if (ev.combo < 2) { r.sum = 0; r.said = false; }
      r.n = ev.combo; r.sum += ev.damage; r.hit = now;
      if (ev.combo >= 2 && !r.said && def.action === 'knockdown') { // the blow that closes a combo: he does not stand after it
        r.said = true; pop(pick(words.closers?.[att.charId], now), def.x, def.y + getChar(def.charId).stats.h + POP.head, getChar(att.charId).skin.fx);
      } else if (getChar(att.charId).moves[ev.move].prop === 'bell') pop(words.fatalities.seminatore.bell, def.x, def.y + getChar(def.charId).stats.h + POP.head, GOLD); // whenever it rings
    } else if (ev.type === 'ko') {
      match = state; round = state.round; stop = state.hitstop + 1;
      if (runs[1 - ev.loser].n > 0) end(1 - ev.loser); // he does not get up: it ends here
    } else if (ev.type === 'land' && ev.thrown) {
      const f = state.fighters[ev.idx], by = state.fighters[1 - ev.idx], side = Math.sign(f.x - by.x) || by.facing; // not over who stands by him, or on him
      pop(pick(words.lands, now), f.x + (side * getChar(f.charId).stats.h) / 2, POP.floor, getChar(by.charId).skin.fx, side);
    }
  }

  // The combo of which the counter tells, that runs or has just ended, or null.
  const told = (a) => (runs[a].n >= 2 ? runs[a] : now - ends[a].at < COUNT.stays ? ends[a] : null);
  // Whether there is a counter on that side of the screen, 0 or 1: what is not as urgent makes room for it.
  function tells(state, a) { fresh(state); return !!told(a); }

  // The counter of who gives a combo, from its second blow: it jumps at each one and grows with them; under it the word of how long it is. When the combo ends its sum
  // is beside it, for a while. Over the bars and the big words. `view`: that of the screen.
  function front(ctx, view, state) {
    fresh(state);
    for (let a = 0; a < 2; a++) {
      const on = told(a);
      if (!on) continue;
      const k = view.scale, since = now - on.hit, grown = Math.min(COUNT.most, COUNT.px + 2 * (on.n - 2)) / COUNT.px;
      const big = grown * (calm() || since >= COUNT.lands ? 1 : 1 + COUNT.jump * (1 - since / COUNT.lands) ** 2), font = fontOf(Math.round(COUNT.px * k));
      const text = countOf(on.n), sum = on === ends[a] ? sumOf(on.sum) : null, grade = gradeOf(on.n);
      const beside = sum ? widthOf(ctx, font, a ? sum : text) + COUNT.gap * k : 0; // how far from the corner the second of the two begins: the sum on the left, the counter on the right
      ctx.save();
      ctx.transform(big, 0, 0, big, view.offX + COUNT.x[a] * k, view.offY + COUNT.top * k); // from its upper corner on the side of the screen: it grows down and toward the middle
      ctx.textAlign = a ? 'right' : 'left'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
      ctx.font = font; ctx.lineWidth = Math.max(2, COUNT.px * 0.14 * k);
      ink(ctx, text, a ? -beside : 0, 0, WHITE);
      if (sum) ink(ctx, sum, a ? 0 : beside, 0, CREAM);
      if (grade) { ctx.font = fontOf(Math.round(COUNT.grade.px * k)); ctx.lineWidth = Math.max(2, COUNT.grade.px * 0.14 * k); ink(ctx, grade, 0, COUNT.grade.down * k, GOLD); }
      ctx.restore();
    }
  }

  // The words at a point of the stage: that of the blow that closes a combo, over the head of who takes it, and that of a body that comes down. In the colour of who
  // strikes; they go with the stage, and stay inside the picture. Over the bodies. `scene`: the view of the stage; `view`: that of the screen.
  function over(ctx, scene, state, view) {
    fresh(state);
    for (const p of pops) {
      const t = now - p.born;
      if (t < 0 || t >= POP.lasts) continue;
      const k = view.scale, zoom = scene.scale / k, font = fontOf(Math.round(POP.px * k)), wide = widthOf(ctx, font, p.text) * zoom, half = wide / 2 + POP.edge * k;
      const low = view.offX + half, high = view.offX + FRAME.W * k - half, x = low > high ? (low + high) / 2 : Math.max(low, Math.min(high, scene.offX + p.x * scene.scale + (p.side * wide) / 2));
      const y = Math.max(view.offY + (BARS_END + POP.px) * k, scene.offY + (STAGE.FLOOR_Y - p.y) * scene.scale);
      const big = zoom * (calm() || t >= POP.lands ? 1 : 1 + (POP.from - 1) * (1 - t / POP.lands) ** 2);
      drawWord(ctx, p.text, x, y, font, Math.max(2, POP.px * 0.14 * k), p.color, big, calm() ? 0 : p.tilt, Math.min(1, (POP.lasts - t) / POP.goes));
    }
  }

  // How large a big word of the screen is now, in times its size: it comes in larger. `age`: ticks since it came (hud.js). `waits`: it is the word of a K.O., which is
  // not said as long as the game stands still for the blow; 0: not yet.
  function slam(state, age, waits = false) {
    if (waits && match === state && round === state.round) age -= stop;
    if (age < 0) return 0;
    return calm() || age >= SLAM.ticks ? 1 : 1 + (SLAM.from - 1) * (1 - age / SLAM.ticks) ** 2;
  }

  return { note, front, over, slam, tells };
}
