import { FONT } from '../data/font.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES } from '../sim/constants.js';
import { createCut } from './cut.js';
import { inAlt } from './palette.js';

const FEDE_W = 200, FEDE_H = 10, POISON = '#a565ea', VENOM_PX = 18;
const BAR_W = 380, BAR_H = 24, BAR_Y = 44, NAME_PX = 22, NAME_Y = 38;
const PLATE = 8; // room on each side of a name that stands on a plate
const BAR_X = [50, 530]; // left bar anchored at the left edge, right bar at the right edge

// On-screen sizes of the HUD text and bars, CSS px (checked by P11).
export const BARS_END = BAR_Y + BAR_H + 28; // units from the top: under the pips of the rounds, and a little air
export function hudMetrics(view) {
  return { nameFontPx: NAME_PX * view.scale, barHeightPx: BAR_H * view.scale };
}

// The big centred word, from the round phase; null when there is none.
export function bannerText(state) {
  const t = state.phaseTicks;
  switch (state.phase) {
    case 'intro':
      if (t <= 60) return state.wins[0] === 1 && state.wins[1] === 1 ? T.roundFinal : `${T.round} ${state.round}`;
      return T.fightGo;
    case 'fight': return t <= 30 ? T.fightGo : null;
    case 'ko': return state.roundWinner === null ? T.doubleKo : T.ko;
    case 'timeup': return state.roundWinner === null ? T.draw : T.timeUp;
    case 'matchEnd': {
      const w = state.result && state.result.winner;
      return w === 0 ? T.youWin : w === 1 ? T.youLose : T.draw;
    }
    default: return null;
  }
}

// Ticks since that word came: FIGHT is said from tick 61 of the intro, and on into the fight.
export function bannerAge(state) {
  const t = state.phaseTicks;
  return state.phase === 'intro' && t > 60 ? t - 61 : state.phase === 'fight' ? t + RULES.INTRO_TICKS - 61 : t;
}
const FULL = () => 1; // the size of a big word, when nobody says how it comes in

// The big words stand on the beam of the stable, between the round pips and the lantern; the small ones go under
// the lantern.
export const BANNER = { y: 127, px: 72 }, UNDER = 228, BEATS = 494; // the words of the beats are on the floor, off the scene

function drawCentred(ctx, view, text, y, px, fill) {
  const k = view.scale;
  ctx.font = `900 ${px * k}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, px * 0.12 * k); ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
  const x = view.offX + 480 * k, yy = view.offY + y * k;
  ctx.strokeText(text, x, yy);
  ctx.fillStyle = fill; ctx.fillText(text, x, yy);
}

// Cosmetic memory of the running combo: shown while it runs and for 45 ticks after, never in another round.
export function createComboTracker() {
  const rec = [null, null]; // per attacker: { n, last }
  let res = null; // the last resurrection stage text: { stage, tick }
  const cut = createCut();
  return {
    note(ev, tick) { if (ev.type === 'resurrection' && ev.stage > 0) res = { stage: ev.stage, tick }; },
    resText(state) { return res && state.tick - res.tick < 70 && state.tick >= res.tick ? T.resurrection[res.stage - 1] : null; },
    resAge(state) { return res ? state.tick - res.tick : 0; }, // ticks since that text came
    update(state) {
      if (cut(state)) { rec[0] = rec[1] = null; res = null; }
      for (const d of state.fighters) {
        const a = 1 - d.idx;
        if (d.comboHits >= 2) rec[a] = { n: d.comboHits, last: state.tick };
      }
    },
    get(idx, state) {
      const r = rec[idx];
      return r && state.tick - r.last <= 45 ? r.n : 0;
    },
  };
}

function comboWord(n) {
  return n >= 7 ? T.combo7 : n >= 5 ? T.combo5 : n >= 3 ? T.combo3 : null;
}

function drawCombo(ctx, view, idx, n) {
  const k = view.scale;
  const x = view.offX + (idx === 0 ? 60 : 900) * k;
  ctx.textAlign = idx === 0 ? 'left' : 'right'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
  const line = (text, y, px, fill) => {
    ctx.font = `900 ${px * k}px ${FONT}`; ctx.lineWidth = Math.max(2, px * 0.14 * k);
    ctx.strokeText(text, x, view.offY + y * k); ctx.fillStyle = fill; ctx.fillText(text, x, view.offY + y * k);
  };
  line(`${n} ${T.hits}`, 170, 48, '#ffffff');
  const word = comboWord(n);
  if (word) line(word, 214, 32, '#e8c547');
}

// A tap before the ring is there does nothing, but it was seen: the ring shakes its head.
const NO_TICKS = 18, WAIT_TICKS = 40;
export function createFinishSign() {
  let seen = null;
  return {
    note(e, state) { if (e.type === 'finishEarly') seen = { finish: state.finish, tick: state.tick }; },
    since(state) { return seen && seen.finish === state.finish ? state.tick - seen.tick : Infinity; },
  };
}
const RING = { x: 480, y: 270, r: 30 };
export const ringAt = (view) => ({ x: view.offX + RING.x * view.scale, y: view.offY + RING.y * view.scale, r: RING.r * view.scale });

// The finisher: "FINISCILO!", a ring closing onto a fixed one for the current beat,
// the word of the last beat hit. The fixed ring is pale until a tap is good. `early`: ticks since a tap that was not. `slam`: see drawHud.
function drawFinish(ctx, view, state, early, slam) {
  const k = view.scale, fin = state.finish, p = state.phaseTicks, big = BANNER.px * slam(state, p); // each of the big words here comes with its phase
  if (state.phase === 'finish' && fin) {
    drawCentred(ctx, view, T.finishIt, BANNER.y, big, '#ffd54a');
    const target = RULES.FINISH_BEATS[fin.beat];
    const left = target + RULES.FINISH_WINDOW - p; // ticks to the end of the window
    const good = left >= 0 && left <= 2 * RULES.FINISH_WINDOW, no = !good && early < NO_TICKS;
    const { x: mid, y: cy } = ringAt(view), cx = mid + (no ? 9 * k * Math.sin(early * 1.4) * (1 - early / NO_TICKS) : 0);
    ctx.lineWidth = Math.max(2, 4 * k);
    ctx.strokeStyle = no ? '#e0503a' : `rgba(255,255,255,${good ? 0.9 : 0.4})`;
    ctx.beginPath(); ctx.arc(cx, cy, RING.r * k, 0, Math.PI * 2); ctx.stroke();
    if (!good && early < WAIT_TICKS) drawCentred(ctx, view, T.finishWait, RING.y + RING.r + 22, 24, '#ffffff');
    if (good) { // the ring is there as long as a tap is good
      const r = RING.r + (90 * left) / (2 * RULES.FINISH_WINDOW);
      ctx.strokeStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (fin && (state.phase === 'finish' || state.phase === 'fatality')) {
    drawCentred(ctx, view, T.fatalities[fin.fatality].beats[fin.results.filter(Boolean).length - 1] || '', BEATS, 28, '#fff3b0');
  }
  if (state.phase === 'fatality') drawCentred(ctx, view, T.fatalities[fin.fatality].name, BANNER.y, big, '#ffd54a');
  if (state.phase === 'finishFail') drawCentred(ctx, view, T.finishFail, BANNER.y, big, '#e0503a');
  if (state.phase === 'matchEnd' && state.result && state.result.forgiven) drawCentred(ctx, view, T.forgive, UNDER, 36, '#fff3b0');
}

// The counter of the flag `fps`: under the bars of the one on the left, over the words of the combos. On a plate, so that it is read on any stage, and
// inside the safe area: in the corner of the screen, where it was, a phone with a notch cut it off.
const FPS = { x: BAR_X[0], y: 92, w: 146, h: 46 }, FPS_ROOM = 8;
export function fpsBox(view, { left, top }) {
  const k = view.scale;
  return { x: Math.max(view.offX + FPS.x * k, left + FPS_ROOM), y: Math.max(view.offY + FPS.y * k, top + FPS_ROOM), w: FPS.w * k, h: FPS.h * k };
}
export function drawFps(ctx, view, layout, now) {
  const { x, y, w, h } = fpsBox(view, layout);
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x, y, w, h);
  ctx.font = `900 ${0.7 * h}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`${now ?? '–'} fps`, x + w / 2, y + h / 2, 0.92 * w);
}

// `slam(state, age, waits)`: how large a big word is now, in times its size, `age` ticks after it came; 0: it is not said yet. `waits`: it is the word of a K.O. (comic.js).
export function drawHud(ctx, view, state, combo = null, early = Infinity, slam = FULL) {
  const k = view.scale;
  ctx.font = `900 ${NAME_PX * k}px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  for (const f of state.fighters) {
    const c = getChar(f.charId);
    const x = view.offX + BAR_X[f.idx] * k;
    const y = view.offY + BAR_Y * k;
    const frac = f.hp / c.stats.hp;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, BAR_W * k, BAR_H * k);
    const sick = f.status.poison > 0;
    ctx.fillStyle = sick ? POISON : frac > 0.3 ? '#e8c547' : '#e0503a';
    const w = BAR_W * k * frac;
    // the bar drains toward the outside edge
    ctx.fillRect(f.idx === 0 ? x : x + BAR_W * k - w, y, w, BAR_H * k);
    ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(1, 2 * k);
    ctx.strokeRect(x, y, BAR_W * k, BAR_H * k);
    // FEDE: under the health bar, on the outer side
    const mw = FEDE_W * k, mx = f.idx === 0 ? x : x + BAR_W * k - mw, my = y + (BAR_H + 6) * k;
    const full = f.meter >= RULES.METER_MAX;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(mx, my, mw, FEDE_H * k);
    ctx.fillStyle = full ? `hsl(45 100% ${60 + 15 * Math.sin(state.tick / 5)}%)` : '#5aa0e0';
    const fw = mw * f.meter / RULES.METER_MAX;
    ctx.fillRect(f.idx === 0 ? mx : mx + mw - fw, my, fw, FEDE_H * k);
    ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(1, 2 * k); ctx.strokeRect(mx, my, mw, FEDE_H * k);
    ctx.textAlign = f.idx === 0 ? 'left' : 'right';
    if (sick) { // beside FEDE, before the pips of the rounds
      const at = f.idx === 0 ? mx + mw + 10 * k : mx - 10 * k, low = my + (FEDE_H + 4) * k;
      ctx.font = `900 ${VENOM_PX * k}px ${FONT}`; ctx.lineWidth = 3 * k; ctx.lineJoin = 'round';
      ctx.strokeText(T.poisoned, at, low); ctx.fillStyle = '#d9b3ff'; ctx.fillText(T.poisoned, at, low);
      ctx.font = `900 ${NAME_PX * k}px ${FONT}`;
    }
    let edge = f.idx === 0 ? x : x + BAR_W * k;
    if (inAlt(state, f.idx)) { // against his double: his name on his colour (always the one on the right)
      const pw = ctx.measureText(c.name).width + 2 * PLATE * k;
      ctx.fillStyle = c.skin.alt; ctx.fillRect(edge - pw, view.offY + 17 * k, pw, 27 * k);
      edge -= PLATE * k;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(c.name, edge, view.offY + NAME_Y * k);
  }
  // timer between the bars, round pips under each bar
  const secs = Math.max(0, Math.ceil(state.timer / 60));
  drawCentred(ctx, view, String(secs), 58, 44, '#ffffff');
  for (const f of state.fighters) {
    for (let i = 0; i < RULES.ROUNDS_TO_WIN; i++) {
      const inner = f.idx === 0 ? BAR_X[0] + BAR_W - 14 - i * 26 : BAR_X[1] + 14 + i * 26;
      ctx.beginPath();
      ctx.arc(view.offX + inner * k, view.offY + (BAR_Y + BAR_H + 16) * k, 8 * k, 0, Math.PI * 2);
      ctx.fillStyle = state.wins[f.idx] > i ? '#e8c547' : 'rgba(0,0,0,0.5)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, 2 * k); ctx.strokeStyle = '#000'; ctx.stroke();
    }
  }
  if (combo) {
    combo.update(state);
    for (const f of state.fighters) { const n = combo.get(f.idx, state); if (n >= 2) drawCombo(ctx, view, f.idx, n); }
  }
  if (combo) {
    const rt = combo.resText(state);
    if (rt) drawCentred(ctx, view, rt, BANNER.y, BANNER.px * slam(state, combo.resAge(state)), '#fff3b0');
  }
  for (const f of state.fighters) {
    // a small halo while the Resurrezione is still unspent
    if (f.carisma && f.carisma.used === false) {
      ctx.font = `900 ${NAME_PX * k}px ${FONT}`;
      const nw = ctx.measureText(getChar(f.charId).name).width + (inAlt(state, f.idx) ? 2 * PLATE * k : 0);
      const x = f.idx === 0 ? view.offX + BAR_X[0] * k + nw + 22 * k : view.offX + (BAR_X[1] + BAR_W) * k - nw - 22 * k;
      const y = view.offY + (NAME_Y - 6) * k;
      ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = Math.max(2, 3 * k);
      ctx.beginPath(); ctx.ellipse(x, y, 10 * k, 4 * k, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  drawFinish(ctx, view, state, early, slam);
  const banner = bannerText(state), big = banner ? slam(state, bannerAge(state), state.phase === 'ko') : 0;
  if (big) drawCentred(ctx, view, banner, BANNER.y, BANNER.px * big, '#f2e6c0');
}
