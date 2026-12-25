import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { EYE } from './camera.js';
import { copyOf, part, puff, put, sheetOf, smooth, spring, stir } from './finisher-kit.js';
import { LOOK } from './props.js';
import { fontOf, widthOf } from './words.js';

// La Porta, the finisher of Germano. A heavy door comes down with its frame, open, and who has lost stands in it. Germano swings the leaf through him, and back; then he goes red, takes a step back
// and slams it with all of him, shouting. Nothing moves. The sign that asks not to slam it drops from one of its nails, the leaf opens by itself, and who has lost is on the inside of it, as flat as
// paper: he peels off and comes down as paper does. When all is done he stirs, once more.
// What Germano does with his body is his own moves.
Object.assign(T.fatalities.porta, { beats: ['AVANTI!', 'INDRIO!', 'SBAM!'], sign: ['NON SBATTERE', 'LA PORTA'] }); // its words, which the first page does not carry
const AT = { frame: [0, 0, 486, 542, 2], front: [488, 0, 300, 456, 2], back: [488, 458, 300, 456, 2], sign: [0, 544, 208, 96, 2] };
const LEAF = { w: 150, h: 228, foot: 4, thick: 9, strips: 15, edge: '#2a180b', dark: 0.42 }; // units; it is drawn in so many strips, and is so much darker when we see it from its side
const SIGN = { up: 158, w: 104, h: 48, nail: [5, 5], lines: [-8, 12], px: 18, room: 88, ink: '#3a1a10', iron: '#17120f' }; // its middle, over the foot of the leaf; a nail, from its upper corner
const FAR = 900;                                     // units from us to who fights: what is nearer is larger

const WALK = 34, DOOR = { from: 32, lands: 42, high: 620, settles: 18, stomps: [9, 14] }; // ticks: both go to their places, the door comes down
const TURN = Math.PI / 180, OPEN = 126 * TURN, INSIDE = -72 * TURN, WIDE = 138 * TURN, FLAT = 166 * TURN; // the leaf: 0 when it is shut, more than that toward us, less into what is behind
const SWING = { back: 3, hit: 8, lasts: 13, settles: 20, stuns: 15, sways: 26, sway: 0.24, star: [34, 0.25, 6] }; // the first two: it is drawn back, is on him, is at its other end
const SLAM = { back: 11, hit: 18, shout: [12, 44], leans: 36, stomps: [17, 24], bits: 14, star: [230, 0.03, 8] };
const SHOUT = { move: 'sbroccoTotale', projectile: getChar('germano').moves.sbroccoTotale.projectile }; // all of what he shouts, in one balloon
const DROP = { at: 42, lasts: 44 }, CREAK = { at: 64, lasts: 28 }, PEEL = { at: 106, bends: 8, tips: 5, lasts: 42, up: 84, sway: 30 }, DONE = 82;
const PAPER = { up: 12, wide: 1.12, tall: 0.98, falls: 0.8, lies: 0.34, stirs: 0.3 };
const STAND = 250, NEAR = 142, STEP = 276, OFF = 300; // units from the door Germano stands at, has it in his hands at, steps back to, and goes away to
const RED = [0.4, 0.7, 1];                           // how angry he is before each beat
const AWAY = 16;                                     // ticks the door goes in, when a beat is missed
const ROOM = { door: 128, his: OFF + 40 };           // units from the ends of the stage to the middle of the door: past the door, and where Germano is

const spotOf = (state) => { // where who has lost is, or where there is room for it all
  const l = state.fighters[1 - state.finish.winner], side = sideOf(state), [left, right] = side > 0 ? [ROOM.his, ROOM.door] : [ROOM.door, ROOM.his];
  return Math.max(left, Math.min(STAGE.W - right, l.x));
};
const sideOf = (state) => { const w = state.fighters[state.finish.winner], l = state.fighters[1 - state.finish.winner]; return Math.sign(l.x - w.x) || w.facing; };
const from = (a, b, u) => a + (b - a) * u;

export function createScene({ calm, stomp }) {
  const sheet = sheetOf('porta'), copies = [], shown = [], angry = {}, words = T.fatalities.porta;
  const at = { side: 1, spot: 0, a0: -1, a1: -1, a2: -1, end: -1, up: 0, turn: 0 };
  let landed = null; // the finisher whose door has pushed the stage
  const still = () => (calm() ? 0 : 1);
  // The leaf `t` ticks into a swing from `a` to `b`: it is shut, and on him, at the tick of the blow.
  function swung(t, a, b) {
    if (t < SWING.back) return a * (1 + 0.06 * smooth(part(t / SWING.back)));
    if (t < SWING.hit) return a * 1.06 * (1 - part((t - SWING.back) / (SWING.hit - SWING.back)) ** 1.7);
    return b * (t < SWING.lasts ? Math.sin((Math.PI / 2) * part((t - SWING.hit) / (SWING.lasts - SWING.hit))) : 1 - 0.09 * still() * Math.sin(Math.PI * part((t - SWING.lasts) / SWING.settles)));
  }
  // A beat can be tapped before what the last one began is over: each goes on from where the leaf is.
  function turnOf({ a0, a1, a2 }) {
    if (a2 >= CREAK.at) { const u = part((a2 - CREAK.at) / CREAK.lasts); return FLAT * (smooth(u) + 0.025 * Math.sin(6 * Math.PI * u)); }
    if (a2 >= SLAM.hit) return 0;
    if (a2 >= 0) { const was = swung(a1 - a2, swung(a0 - a1, OPEN, INSIDE), OPEN); return a2 < SLAM.back ? from(was, WIDE, smooth(a2 / SLAM.back)) : WIDE * (1 - ((a2 - SLAM.back) / (SLAM.hit - SLAM.back)) ** 2); }
    if (a1 >= 0) return swung(a1, swung(a0 - a1, OPEN, INSIDE), OPEN);
    return a0 >= 0 ? swung(a0, OPEN, INSIDE) : OPEN;
  }
  function places(state, play) {
    const held = Math.max(0, play.missed);
    at.side = sideOf(state); at.spot = spotOf(state);
    at.a0 = play.t[0] - held; at.a1 = play.t[1] - held; at.a2 = play.t[2]; at.end = play.last - RULES.FATALITY_TICKS; // a beat that is missed stops the clocks
    const falls = state.phase === 'finish' && at.a0 < 0 ? part((state.phaseTicks - DOOR.from) / (DOOR.lands - DOOR.from)) : 1;
    at.up = play.missed >= 0 ? DOOR.high * (play.missed / AWAY) ** 2 : DOOR.high * (1 - falls ** 2); at.turn = turnOf(at);
  }

  // A point of the leaf: `u` units from its hinges, `v` over its foot, `b` behind its front. Where it is seen, and how much larger.
  const seen = { x: 0, y: 0, k: 1 };
  function point(u, v, b) {
    const { side, spot, turn, up } = at, k = FAR / (FAR - u * Math.sin(turn) + b * Math.cos(turn));
    seen.x = spot + side * (u * Math.cos(turn) + b * Math.sin(turn) - LEAF.w / 2) * k; seen.y = EYE + (LEAF.foot + v - EYE) * k + up; seen.k = k; return seen;
  }
  function leaf(ctx, view) {
    const k = view.scale, X = (u, b) => view.offX + point(u, 0, b).x * k, Y = (u, v, b) => view.offY + (STAGE.FLOOR_Y - point(u, v, b).y) * k, sin = Math.sin(at.turn);
    const front = (X(LEAF.w, 0) - X(0, 0)) * at.side > 0, b = front ? 0 : LEAF.thick, cell = front ? AT.front : AT.back;
    if (sin > 0) { ctx.fillStyle = LEAF.edge; ctx.beginPath(); for (const [v, c] of [[0, 0], [LEAF.h, 0], [LEAF.h, LEAF.thick], [0, LEAF.thick]]) ctx.lineTo(X(LEAF.w, c), Y(LEAF.w, v, c)); ctx.closePath(); ctx.fill(); }
    ctx.save(); ctx.beginPath(); for (const [u, v] of [[0, 0], [0, LEAF.h], [LEAF.w, LEAF.h], [LEAF.w, 0]]) ctx.lineTo(X(u, b), Y(u, v, b)); ctx.closePath(); ctx.clip();
    for (let i = 0; i < LEAF.strips; i++) {
      const u0 = (LEAF.w * i) / LEAF.strips, u1 = (LEAF.w * (i + 1)) / LEAF.strips, big = seenK(u0, b) > seenK(u1, b) ? u0 : u1, x0 = X(u0, b), x1 = X(u1, b), top = Y(big, LEAF.h, b);
      ctx.save(); ctx.translate(x0, top); ctx.scale(x1 < x0 ? -1 : 1, 1); ctx.drawImage(sheet, cell[0] + (cell[2] * i) / LEAF.strips, cell[1], cell[2] / LEAF.strips, cell[3], 0, 0, Math.abs(x1 - x0) + 0.6, Y(big, 0, b) - top); ctx.restore();
    }
    ctx.globalAlpha = LEAF.dark * Math.abs(sin); ctx.fillStyle = '#0a0716'; ctx.fillRect(Math.min(X(0, b), X(LEAF.w, b)), Y(LEAF.w, LEAF.h, b) - 60 * k, Math.abs(X(LEAF.w, b) - X(0, b)), (LEAF.h + 120) * k); ctx.restore();
    sign(ctx, view, b);
  }
  const seenK = (u, b) => point(u, 0, b).k;
  // There is one on each side of it: that on the inside is still in its place when he comes off it. It is as narrow as the leaf is seen there; its letters are never turned round.
  function sign(ctx, view, b) {
    const k = view.scale, half = LEAF.w / 2, narrow = Math.abs(point(half + 1, 0, b).x - point(half - 1, 0, b).x) / 2, p = point(half, SIGN.up, b), { w, h, nail } = SIGN, t = part((at.a2 - DROP.at) / DROP.lasts);
    const hangs = b > 0 || at.a2 < DROP.at ? 0 : Math.atan2(w / 2 - nail[0], h / 2 - nail[1]) * (1 - still() * spring(t)); // that on the front, by one nail: its middle goes under it
    ctx.save(); ctx.translate(view.offX + p.x * k, view.offY + (STAGE.FLOOR_Y - p.y) * k); ctx.scale(narrow * k, p.k * k); ctx.translate(nail[0] - w / 2, nail[1] - h / 2);
    ctx.save(); ctx.rotate(hangs); ctx.translate(-nail[0], -nail[1]);
    ctx.fillStyle = 'rgba(8, 5, 12, 0.45)'; ctx.fillRect(2, 3, w, h); ctx.drawImage(sheet, AT.sign[0], AT.sign[1], AT.sign[2], AT.sign[3], 0, 0, w, h);
    ctx.fillStyle = SIGN.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    words.sign.forEach((text, i) => { const font = fontOf(SIGN.px), fit = Math.min(1, SIGN.room / widthOf(ctx, font, text)); ctx.save(); ctx.translate(w / 2, h / 2 + SIGN.lines[i]); ctx.scale(fit, fit); ctx.font = font; ctx.fillText(text, 0, 0); ctx.restore(); });
    ctx.restore();
    ctx.fillStyle = SIGN.iron; for (const x of [0, w - 2 * nail[0]]) { ctx.beginPath(); ctx.arc(x, 0, 2.2, 0, 2 * Math.PI); ctx.fill(); }
    ctx.restore();
  }

  // A blow: a star, for a moment. `r0`: units from its middle to a point of it at first, `grows`: how much of that at each tick.
  function star(ctx, view, t, up, r0, grows, lasts) {
    if (t < 0 || t >= lasts) return;
    const k = view.scale, r = r0 * (1 + grows * t * still()) * k; ctx.save(); ctx.globalAlpha = 1 - t / (lasts + 1); ctx.translate(view.offX + at.spot * k, view.offY + (STAGE.FLOOR_Y - up) * k); ctx.fillStyle = '#fff6c8'; ctx.strokeStyle = '#1c120a'; ctx.lineWidth = 3 * k; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 18; i++) { const d = i % 2 ? 0.45 * r : r; ctx.lineTo(d * Math.cos((i * Math.PI) / 9 + 0.2), d * Math.sin((i * Math.PI) / 9 + 0.2)); } ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  }
  // What the slam brings down from the stones, and what stays of it on the floor.
  function bits(ctx, view, t) {
    if (t < 0) return;
    const k = view.scale; ctx.save(); ctx.strokeStyle = '#2b2520'; ctx.lineWidth = 1.2 * k;
    for (let i = 0; i < SLAM.bits; i++) {
      const a = (i * 0.618) % 1, c = (i * 0.414 + 0.3) % 1, out = i % 2 ? 1 : -1, h = 236 + 34 * c, v = 1 + 3 * a, low = 2 - 16 * ((i * 0.732) % 1), last = (v + Math.sqrt(v * v + 2 * 0.55 * (h - low))) / 0.55, s = Math.min(t, last), r = (3 + 5 * c) * k;
      ctx.save(); ctx.translate(view.offX + (at.spot + out * (14 + 104 * a + 1.3 * c * s)) * k, view.offY + (STAGE.FLOOR_Y - Math.max(low, h + v * s - 0.275 * s * s)) * k); ctx.rotate(out * (0.3 + 0.2 * a) * s); ctx.fillStyle = i % 3 ? '#a89d8c' : '#d3cabb';
      ctx.beginPath(); ctx.moveTo(-r, -0.4 * r); ctx.lineTo(0.2 * r, -0.9 * r); ctx.lineTo(r, 0.1 * r); ctx.lineTo(-0.1 * r, 0.8 * r); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  function dust(ctx, view, t, lasts, much) { if (t >= 0 && t < lasts) for (let d = -1; d <= 1; d += 2) puff(ctx, view, at.spot + d * (112 + 5 * t), 12 + t, 60 + 6 * t, much * (1 - t / lasts)); }

  // Who has lost: in the doorway, struck twice; then nothing of him, until the leaf shows its other side.
  function lost(mine, f, state) {
    const { side, spot, a0, a1, a2 } = at, u = state.phase === 'finish' && a0 < 0 ? part(state.phaseTicks / WALK) : 1;
    mine.x = from(f.x, spot, u); if (state.phase === 'finishFail' || mine.action === 'ko') return;
    if (u < 1 && Math.abs(spot - f.x) > 2) { mine.action = (spot - f.x) * f.facing > 0 ? 'walkF' : 'walkB'; return; }
    if (a2 < SLAM.hit) {
      const second = a1 >= SWING.hit, t = second ? a1 - SWING.hit : a0 - SWING.hit; if (t < 0) return;
      if (t < SWING.stuns) { mine.action = 'hitstun'; mine.actionTick = t; } else mine.action = 'dizzy';
      mine.turn = (second ? -1 : 1) * side * f.facing * SWING.sway * still() * spring(part(t / SWING.sways)); return;
    }
    const peels = a2 - PEEL.at;
    if (peels < PEEL.bends) { // on the leaf, as it is seen
      const b = LEAF.thick, p = point(LEAF.w / 2, PAPER.up, b), flat = Math.max(0, -Math.cos(at.turn)), bends = smooth(part(peels / PEEL.bends));
      mine.hidden = (point(LEAF.w, 0, b).x - point(0, 0, b).x) * side >= 0; point(LEAF.w / 2, PAPER.up, b);
      mine.x = p.x; mine.y = p.y; mine.action = 'hitstun'; mine.actionTick = 0; mine.pressed = [PAPER.wide * p.k * flat, PAPER.tall * p.k * (1 - 0.12 * bends)]; mine.turn = 0.35 * bends * still(); return;
    }
    const t = part((peels - PEEL.bends) / (PEEL.lasts - PEEL.bends)), sways = (1 - t) * Math.sin(3 * Math.PI * t) * still(), down = t >= 1; // from side to side, less each time
    mine.x = spot - side * LEAF.w + side * PEEL.sway * sways; mine.y = from(PAPER.up, PEEL.up, smooth(part((peels - PEEL.bends) / PEEL.tips))) * (1 - t) ** 1.3; mine.action = down ? 'ko' : 'knockdown'; mine.actionTick = Math.round(t * 20);
    mine.pressed = [PAPER.wide, from(PAPER.falls, PAPER.lies, t) + PAPER.stirs * stir(at.end, 12)]; mine.turn = 0.4 * (1 - t) * Math.cos(3 * Math.PI * t) * still();
  }
  // Germano, by how far from the door he is.
  function his(mine, f, state) {
    const { side, spot, a0, a1, a2 } = at, u = state.phase === 'finish' && a0 < 0 ? part(state.phaseTicks / WALK) : 1, stand = spot - side * STAND;
    const does = (move, t) => { mine.action = 'attack'; mine.moveId = move; mine.actionTick = t; };
    mine.facing = side; mine.x = from(f.x, stand, u); mine.waits = state.phase === 'finish' || (a2 >= 0 && a2 < DONE);
    const beat = a2 >= 0 ? 2 : a1 >= 0 ? 1 : 0; mine.carisma = Object.assign(angry, f.carisma, { rage: a2 >= CREAK.at ? 0 : RED[beat] * 300, on: a2 >= 0 && a2 < CREAK.at ? 1 : 0 });
    if (state.phase === 'finishFail' || state.phase === 'matchEnd' && a2 < 0) { mine.carisma = f.carisma; return; }
    if (u < 1) { if (Math.abs(stand - f.x) > 2) mine.action = (stand - f.x) * side > 0 ? 'walkF' : 'walkB'; return; }
    let off = STAND;
    if (a2 >= SLAM.leans) { // he turns his back on it
      const goes = part((a2 - SLAM.leans - 6) / (DONE - SLAM.leans - 6)); off = from(NEAR, OFF, goes);
      if (goes > 0) { mine.facing = -side; if (goes < 1) mine.action = 'walkF'; }
    } else if (a2 >= SLAM.back) { off = from(STEP, NEAR, part((a2 - SLAM.back) / (SLAM.hit - SLAM.back)) ** 1.5); does('L3', Math.min(a2 - SLAM.back + 2, 9)); }
    else if (a2 >= 0) { off = from(STAND, STEP, smooth(a2 / SLAM.back)); does('urlo', Math.min(12, a2 + 2)); }
    else if (a1 >= 0) { off = from(NEAR, STAND, smooth(part((a1 - 3) / (SWING.lasts - 3)))); if (a1 < 4) does('L2', a1 + 4); else if (a1 < 24) does('urlo', Math.min(12, a1)); }
    else if (a0 >= 0) { off = from(STAND, NEAR, smooth(part((a0 - 1) / SWING.hit))); if (a0 < 26) does('L3', a0); }
    mine.x = spot - side * off;
  }

  return {
    sheet,
    tap(state, beat, things) { // the slam: the stage feels it, and a little of him comes out at both sides
      if (beat !== 2) return;
      stomp(state, ...SLAM.stomps, SLAM.hit);
      for (let dir = -1; dir <= 1; dir += 2) things.bleed(state, { x: spotOf(state) + dir * (LEAF.w / 2 + 4), y: 120, dir }, SLAM.hit);
    },
    cast(state, actors, play) {
      places(state, play);
      if (state.phase === 'finish' && landed !== state.finish && state.phaseTicks >= DOOR.lands) { landed = state.finish; stomp(state, ...DOOR.stomps); }
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) { const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false; if (f.idx === state.finish.winner) his(mine, f, state); else lost(mine, f, state); }
      return shown;
    },
    // The frame; and the leaf, when it is behind who stands in the doorway, and from when it is shut: Germano has his hands on it.
    behind(ctx, view, state, play) {
      places(state, play); if (at.up >= DOOR.high) return;
      const lands = state.phase === 'finish' && at.a0 < 0 ? state.phaseTicks - DOOR.lands : Infinity;
      star(ctx, view, at.a2 - SLAM.hit, 130, ...SLAM.star);
      put(ctx, view, sheet, AT.frame, at.spot, at.up, 1, 1 + still() * (0.05 * spring(lands / DOOR.settles) + 0.03 * spring((at.a2 - SLAM.hit) / DOOR.settles)));
      if (at.turn <= 0 || at.a2 >= SLAM.hit) leaf(ctx, view);
    },
    over(ctx, view, state, cast, play) {
      places(state, play); if (at.up >= DOOR.high) return;
      const { side, spot, a0, a1, a2 } = at;
      if (at.turn > 0 && a2 < SLAM.hit) leaf(ctx, view);
      if (play.missed >= 0) return;
      if (state.phase === 'finish' && a0 < 0) dust(ctx, view, state.phaseTicks - DOOR.lands, 12, 0.7);
      star(ctx, view, a0 - SWING.hit, 150, ...SWING.star); star(ctx, view, a1 - SWING.hit, 130, ...SWING.star);
      dust(ctx, view, a2 - SLAM.hit, 20, 0.85); bits(ctx, view, a2 - SLAM.hit);
      if (a2 >= SLAM.shout[0] && a2 < SLAM.shout[1]) { const x = cast.find((one) => one.f.idx === state.finish.winner).f.x; const { move, projectile: { w, h, life } } = SHOUT; LOOK[move](ctx, view, { move, w, h, x: x - side * 112, y: 146, vx: -side, life: life - (a2 - SLAM.shout[0]) }, getChar('germano').skin.fx); }
    },
  };
}
