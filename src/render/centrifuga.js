import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { RULES, STAGE } from '../sim/constants.js';
import { boneOf, circleOf, copyOf, neckOf, part, puff, sheetOf, smooth, spring, stir, turned, written } from './finisher-kit.js';

// La Centrifuga, the finisher of Mario. He throws a washing machine over who has lost, stuffs him into its window and shoves the door shut, on a foot. All the soap goes in, and the box after it.
// Then it spins, and jumps, and he hugs it to hold it where it is, while the foam turns pink and what is in it gets smaller. What comes out is a third of what went in, and is hung out to dry by
// two pegs with a sock that is nobody's, and the label of the wash, which should have been read first: by hand only. Mario falls asleep on his feet. When all is done the little one kicks.
// What Mario does with his body is his own moves.
Object.assign(T.fatalities.centrifuga, { beats: ['DENTRO!', 'SAPONE!', 'CENTRIFUGA!'], heat: '90°', label: ['SOLO', 'A MANO'], snore: 'Z' }); // its words, which the first page does not carry
const AT = { machine: [0, 0, 240, 267, 1.5], door: [242, 0, 186, 186, 1.5], label: [430, 0, 244, 156, 2], suds: [430, 158, 148, 92, 2], pink: [580, 158, 148, 92, 2], box: [242, 188, 120, 156, 2], sock: [676, 0, 85, 115, 2.5], peg: [364, 188, 36, 96, 4], glint: [430, 254, 68, 68, 2] };
const WINDOW = { up: 78, r: 50, door: 60 }, HALF = AT.machine[2] / AT.machine[4] / 2; // the middle of it over the floor, its glass, the door round it; half of the machine
const DIAL = { x: 49.5, up: 158, px: 17, room: 38, ink: '#ff5a3c' }, DRAWER = { x: -48, up: 166 };

const WALK = 40, HOME = 150, NEAR = 116;  // ticks he takes to come; units from the middle of the machine he stands at, and at which he has his hands on it
const LAND = { move: 'lavatrice', skips: 18, from: 6, hit: 20, size: 0.45, up: 215, arc: 110, settles: 18 }; // it leaves his hands, as large as the one he throws in a fight, and grows
const STUFF = { move: 'abbraccio', at: 24, goes: 16, grips: 30, in: 48, back: 38, holds: 85, lasts: 39, arc: 60 };
const SHUT = { move: 'L2', at: 48, lasts: 31, from: 52, hit: 57, settles: 14 }, WASHED = 60;
const SOAP = { takes: 8, tips: 10, over: 7, pours: 15, ends: 30, flies: 15, rises: 30, turn: 2.3, lies: 118 }, SOAPED = 34; // ticks since the second act began
const POURS = { move: 'lavatrice', up: 16, lasts: 52 }; // `up`: the tick of the move at which his arms are up
const SPIN = { move: 'L1', lasts: 18, hugs: 12, from: 8, to: 54, turns: 3, hop: 11, every: 0.5, slides: 4 }, SMALL = 0.35;
const OPEN = { at: 56, lasts: 6, falls: 0.35 }, HANG = { at: 63, lasts: 15, arc: 26, pegs: [80, 85], line: 50, settles: 26, dips: 9 }, LINE = 262; // units over the floor
const SOCK = { at: 90, x: -74, up: 28 }, LABEL = { at: 97, slam: 5, from: 1.8, x: 110, up: 43, size: 1.1, text: 21, lines: [-12, 14], px: 26, room: 68, ink: '#24304c' };
const SLEEP = { at: 104, z: [110, 118, 126], px: [20, 28, 38] }, KICK = 11;
const AWAY = 16;                          // ticks the machine goes in, when a beat is missed
const ROOM = 195, LEAN = 200;             // units from the end of the stage to the middle of it all: where the label hangs, and where he stands
const FOAM = [[-24, -2], [26, 0], [0, -20]]; // where the suds are, from the middle of what is over the soap

const wall = (x) => Math.max(STAGE.WALL_L + 10, Math.min(STAGE.WALL_R - 10, x));

export function createScene({ calm }) {
  const sheet = sheetOf('centrifuga'), copies = [], shown = [], words = T.fatalities.centrifuga;
  const at = { side: 1, spot: 0, home: 0, from: 0, a0: -1, b1: -1, b2: -1, end: -1, x: 0, up: 0, line: LINE };
  // The clocks of the three acts. Who is quick with the next tap waits for the end of what is being done: the second act has no soap for who is not in yet.
  function places(state, play) {
    const fin = state.finish, w = state.fighters[fin.winner], l = state.fighters[1 - fin.winner], held = Math.max(0, play.missed), still = swings();
    at.side = Math.sign(l.x - w.x) || w.facing; at.from = l.x;
    const [low, high] = at.side > 0 ? [LEAN, ROOM] : [ROOM, LEAN]; at.spot = Math.max(low, Math.min(STAGE.W - high, l.x)); at.home = wall(at.spot - at.side * HOME);
    at.a0 = Math.max(-1, play.t[0] - held); at.b1 = Math.max(-1, Math.min(play.t[1] - held, at.a0 - WASHED)); at.b2 = Math.max(-1, Math.min(play.t[2], at.b1 - SOAPED)); at.end = play.last - RULES.FATALITY_TICKS;
    const much = still * part((at.b2 - SPIN.from) / 14) * (1 - part((at.b2 - SPIN.to + 10) / 10)); // how much it shakes
    at.x = at.spot + much * SPIN.slides * Math.sin(1.9 * at.b2); at.up = much * SPIN.hop * Math.abs(Math.sin(SPIN.every * at.b2));
    at.line = LINE + 240 * (1 - smooth(part((at.b2 - HANG.line) / 12))) - still * HANG.dips * (spring((at.b2 - HANG.at - HANG.lasts) / HANG.settles) + 0.7 * stir(at.end, KICK));
  }
  const swings = () => (calm() ? 0 : 1);
  const opened = () => (at.b2 >= OPEN.at ? smooth(part((at.b2 - OPEN.at) / OPEN.lasts)) : at.a0 < SHUT.hit ? 1 - part((at.a0 - SHUT.from) / (SHUT.hit - SHUT.from)) ** 2 : 0.12 * swings() * Math.max(0, spring((at.a0 - SHUT.hit) / SHUT.settles) * (at.a0 > SHUT.hit + 1)));

  // The door turns about the side that is far from Mario: a quarter of a turn, and a little more, is all open.
  function door(ctx, view, open, x, up, size = 1) {
    if (sheet.naturalWidth === 0) return;
    const k = view.scale * size, c = AT.door, w = c[2] / c[4], edge = w / 2 - WINDOW.door;
    ctx.save(); ctx.translate(view.offX + (x + at.side * WINDOW.door * size) * view.scale, view.offY + (STAGE.FLOOR_Y - up - WINDOW.up * size) * view.scale); ctx.scale(-at.side * k * Math.cos(1.95 * open), k);
    ctx.drawImage(sheet, c[0], c[1], c[2], c[3], -edge, -w / 2, w, w); ctx.restore();
  }
  function machine(ctx, view, x, up, size = 1, turn = 0) {
    turned(ctx, view, sheet, AT.machine, x, up, size, turn, 1, at.side, [AT.machine[2] / 2, AT.machine[3]]);
  }
  // What is behind the glass: the soap comes up to its middle and is white, then pink. Nobody sees a rim: it is cut by the window.
  function foam(ctx, view) {
    const { b1, b2 } = at, full = part((b1 - SOAP.pours) / SOAP.rises) * (1 - 0.55 * part((b2 - OPEN.at) / 12)), pink = part((b2 - SPIN.from - 6) / 24); if (full <= 0) return;
    const k = view.scale, cx = view.offX + at.x * k, cy = view.offY + (STAGE.FLOOR_Y - at.up - WINDOW.up) * k, r = WINDOW.r * k, top = WINDOW.up - WINDOW.r + (38 - 8 * part((b2 - SPIN.from) / 12)) * full, rocks = swings() * (b2 >= OPEN.at ? 0 : 1);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.clip();
    for (const [cell, fill, alpha] of [[AT.suds, '#eceef2', pink < 1 ? 1 : 0], [AT.pink, '#f2a6b8', pink]]) if (alpha > 0) {
      ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.fillRect(cx - r, view.offY + (STAGE.FLOOR_Y - at.up - top + 14) * k, 2 * r, 2 * r);
      FOAM.forEach(([x, y], i) => turned(ctx, view, sheet, cell, at.x + x, at.up + top + y + 3 * rocks * Math.sin(b1 / 6 + 2 * i), 1.05, 0, alpha, i % 2 ? -1 : 1));
    }
    const fast = part((b2 - SPIN.from - 8) / 8) * (1 - part((b2 - SPIN.to + 12) / 10)) * swings();
    if (fast > 0) { ctx.globalAlpha = 0.5 * fast; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = at.side * 0.8 * b2 + i * 1.7; ctx.lineWidth = (2 + i) * k; ctx.beginPath(); ctx.arc(cx, cy, (16 + 9 * i) * k, a, a + 1.1); ctx.stroke(); } }
    ctx.restore();
  }
  // What comes out of it, on the floor before it and from its drawer.
  function spilt(ctx, view) {
    const { side, spot, b2 } = at, out = smooth(part((b2 - SPIN.from - 10) / 20)), low = smooth(part((b2 - OPEN.at - 2) / 12)); if (out <= 0) return;
    turned(ctx, view, sheet, AT.suds, at.x + side * DRAWER.x, at.up + DRAWER.up - 4 + 6 * out, 0.8 * out);
    if (low > 0) for (let i = -1; i <= 1; i += 1) turned(ctx, view, sheet, i ? AT.pink : AT.suds, spot + 34 * i, 12 * low - 2 * Math.abs(i), (i ? 0.75 : 1) * low, 0, 1, i || 1);
  }
  // The line goes from one end of the picture to the other, and is lowest where he hangs.
  function line(ctx, view) {
    if (at.b2 < HANG.line) return;
    const k = view.scale, x = view.offX + at.spot * k, y = view.offY + (STAGE.FLOOR_Y - at.line) * k, wide = ctx.canvas.width, high = 16 * k;
    ctx.strokeStyle = '#efe6d0'; ctx.lineWidth = Math.max(1.5, 2.6 * k); ctx.beginPath(); ctx.moveTo(x - wide, y - 2 * high); ctx.quadraticCurveTo(x - wide / 4, y, x, y); ctx.quadraticCurveTo(x + wide / 4, y, x + wide, y - 2 * high); ctx.stroke();
  }
  const peg = (ctx, view, x, t) => { if (t >= 0) turned(ctx, view, sheet, AT.peg, x, at.line + 2 + 30 * (1 - part(t / 4)) ** 2, 1); };
  function hung(ctx, view, cast) {
    const { side, spot, b2 } = at, still = swings(), sways = still * 0.12 * stir(at.end, KICK), s = b2 - SOCK.at, l = b2 - LABEL.at; line(ctx, view);
    if (s >= 0) { turned(ctx, view, sheet, AT.sock, spot + side * SOCK.x, at.line - SOCK.up, 1.15, side * (sways + still * 0.3 * spring(s / 24)), part(s / 3), side); peg(ctx, view, spot + side * SOCK.x - side * 7, s); }
    if (l >= 0) {
      const x = spot + side * LABEL.x, big = 1 + still * (LABEL.from - 1) * (1 - part(l / LABEL.slam)) ** 2, size = LABEL.size * big, turn = still * 0.05 * spring((l - LABEL.slam) / 24);
      turned(ctx, view, sheet, AT.label, x, at.line - LABEL.up, size, turn); words.label.forEach((word, i) => written(ctx, view, word, x + LABEL.text * size, at.line - LABEL.up - LABEL.lines[i] * size, LABEL.px * LABEL.size, LABEL.room * LABEL.size, LABEL.ink, null, turn, big));
      for (let i = -1; i <= 1; i += 2) peg(ctx, view, x + 52 * i, l);
    }
    const his = cast.find(({ f }) => f.idx !== at.winner);
    for (let i = 0; i < 2; i++) { const arm = his && boneOf(his.bones, i ? 'armB_u' : 'armF_u'); if (arm) peg(ctx, view, his.f.x + his.f.facing * arm.x1, b2 - HANG.pegs[i]); }
  }
  // All the soap there is: out of his hands into the drawer, and the box over the machine to the floor.
  function soap(ctx, view, his) {
    const { side, spot, b1 } = at, hand = boneOf(his.bones, 'armB_l'); if (b1 < SOAP.takes || !hand) return; // in the far one: nothing passes before his face
    const x = his.f.x + his.f.facing * hand.x2, up = his.f.y + hand.y2 + 16, tips = smooth(part((b1 - SOAP.tips) / SOAP.over)), flown = part((b1 - SOAP.ends) / SOAP.flies), shakes = b1 > SOAP.pours && b1 < SOAP.ends ? 4 * swings() * Math.sin(1.3 * b1) : 0;
    const to = spot + side * SOAP.lies, y = up + (15 - up) * flown * flown + 90 * flown * (1 - flown);
    turned(ctx, view, sheet, AT.box, x + (to - x) * flown, y + shakes, 0.85, side * (SOAP.turn * tips + (2.5 * Math.PI - SOAP.turn) * flown), 1, side);
    if (b1 >= SOAP.pours && b1 < SOAP.ends + 6) { ctx.fillStyle = '#eef4ff'; const k = view.scale; for (let i = 0; i < 12; i++) { const u = ((b1 * 0.09 + i / 12) % 1), t = b1 - u * 11; if (t < SOAP.pours || t > SOAP.ends) continue; ctx.fillRect(view.offX + (x + side * 26 + (spot + side * DRAWER.x - x - side * 26) * u + 9 * Math.sin(5 * i)) * k, view.offY + (STAGE.FLOOR_Y - up - 8 + (up + 8 - DRAWER.up) * u * u) * k, 6 * k, 6 * k); } }
  }

  return {
    sheet,
    tap(state, beat, things, play) { if (beat === 0) { places(state, play); things.bleed(state, { x: at.spot - at.side * WINDOW.door, y: WINDOW.up, dir: -at.side }, SHUT.hit); } }, // the door shuts on a foot
    cast(state, actors, play) {
      places(state, play); at.winner = state.finish.winner;
      const { side, spot, home, a0, b1, b2 } = at, w = state.fighters[at.winner], l = state.fighters[1 - at.winner], still = swings(), near = spot - side * NEAR;
      shown.length = actors.length;
      for (let i = 0; i < actors.length; i++) {
        const f = actors[i], mine = copyOf(copies, i, f); shown[i] = mine; mine.waits = false;
        const does = (move, t, hit = false) => { mine.action = 'attack'; mine.moveId = move; mine.actionTick = t; mine.moveConnect = hit ? 'hit' : null; mine.plain = move !== LAND.move || b1 >= 0; }; // the machine that he throws in a fight is there once
        if (f.idx !== at.winner) {
          if (a0 < STUFF.at || play.missed >= 0) continue;
          mine.action = 'idle'; if (a0 < STUFF.grips) continue; // the arms around him hold him up
          const char = getChar(l.charId), { h } = char.stats, curl = circleOf(char, 'crouch', true), wash = WINDOW.r / curl.r, went = part((a0 - STUFF.grips) / (STUFF.in - STUFF.grips)), out = part((b2 - HANG.at) / HANG.lasts); let turn, mid, x;
          mine.facing = -side; mine.front = true;
          if (out <= 0) { // head first, and over; then with the soap, and with the drum. He is curled up: what turns is the middle of that
            if (went > 0.3) { mine.action = 'crouch'; mine.crouching = true; }
            mine.scale = 1 + (wash - 1) * went; mine.scale += (Math.min(wash, SMALL) - mine.scale) * smooth(part((b2 - SPIN.from) / (SPIN.to - SPIN.from)));
            turn = still * (2 * Math.PI * went + 0.3 * part((a0 - STUFF.in) / 20) * Math.sin((a0 - STUFF.in) / 15) * (1 - part(b2 / SPIN.from)) + 2 * Math.PI * SPIN.turns * smooth(part((b2 - SPIN.from) / (SPIN.to - SPIN.from))));
            const folds = mine.scale * part((went - 0.3) / 0.2), dx = folds * curl.x, dy = folds * (curl.y - h / 2), cos = Math.cos(turn), sin = Math.sin(turn);
            x = at.from + (at.x - at.from) * went - mine.facing * (dx * cos + dy * sin); mid = h / 2 + (at.up + WINDOW.up - h / 2) * went + 4 * STUFF.arc * went * (1 - went) - (dy * cos - dx * sin);
          } else { mine.scale = SMALL; mine.action = 'finished'; mine.crouching = false; turn = still * 2 * Math.PI * smooth(out); x = spot; const hangs = at.line - (neckOf(char) - h / 2) * SMALL; mid = WINDOW.up + (hangs - WINDOW.up) * smooth(out) + 4 * HANG.arc * out * (1 - out); }
          mine.x = x; mine.turn = turn; mine.y = mid - (h / 2) * mine.scale;
          const kicks = stir(at.end, KICK), { kickLight } = char.commands.stand; if (kicks > 0) does(kickLight, Math.round(kicks * char.moves[kickLight].startup));
          continue;
        }
        const u = state.phase === 'finish' && a0 < 0 ? Math.min(1, state.phaseTicks / WALK) : 1;
        mine.facing = side; mine.x = w.x + (home - w.x) * u; mine.waits = state.phase === 'finish' || a0 >= 0;
        if (play.missed >= 0) { mine.waits = false; continue; } // he stands where he was, as the game has him
        const grabs = at.from - side * STUFF.holds; mine.x += (grabs - mine.x) * (smooth(part((a0 - STUFF.goes) / 12)) - smooth(part((a0 - STUFF.back) / 12))) * (a0 >= 0);
        mine.x += (near - mine.x) * smooth(part(b1 / 8)); mine.x = wall(mine.x);
        if (u < 1 && Math.abs(home - w.x) > 2) mine.action = (home - w.x) * side > 0 ? 'walkF' : 'walkB';
        else if (b2 >= SLEEP.at) { mine.action = 'dizzy'; mine.actionTick = b2 - SLEEP.at; }
        else if (b2 >= SPIN.hugs) { // he holds it, and goes up and down with it
          const t = b2 < SPIN.to ? Math.min(7, b2 - SPIN.hugs) : b2 - SPIN.to + 7; if (t < STUFF.lasts) does(STUFF.move, t); mine.x += at.x - spot; mine.y = 0.7 * at.up;
        } else if (b2 >= 0) does(SPIN.move, b2);
        else if (b1 >= 0) { const t = b1 < SOAP.ends ? Math.min(POURS.up, b1) : b1 - SOAP.ends + POURS.up; if (t < POURS.lasts) does(POURS.move, t); }
        else if (a0 >= SHUT.at) { if (a0 < SHUT.at + SHUT.lasts) does(SHUT.move, a0 - SHUT.at); }
        else if (a0 >= STUFF.at) does(STUFF.move, a0 - STUFF.at, a0 >= STUFF.grips);
        else if (a0 >= 0) does(LAND.move, a0 + LAND.skips);
      }
      return shown;
    },
    // The machine, its open door and the line are behind the two.
    behind(ctx, view, state, play) {
      places(state, play);
      const { side, spot, a0, b2 } = at, gone = play.missed; if (a0 < LAND.from || gone >= AWAY) return;
      const came = part((a0 - LAND.from) / (LAND.hit - LAND.from)), from = at.home + side * 20, size = LAND.size + (1 - LAND.size) * came, away = gone >= 0 ? 2.5 * gone * gone : 0;
      const x = from + (at.x - from) * came, up = at.up + LAND.up * (1 - came * came) + 4 * LAND.arc * came * (1 - came) + away, lands = swings() * spring((a0 - LAND.hit) / LAND.settles);
      ctx.save(); const fx = view.offX + x * view.scale, fy = view.offY + (STAGE.FLOOR_Y - up) * view.scale; ctx.translate(fx, fy); ctx.scale(1 + 0.05 * lands, 1 - 0.05 * lands); ctx.translate(-fx, -fy);
      machine(ctx, view, x, up, size); if (came >= 1) written(ctx, view, words.heat, x + side * DIAL.x, up + DIAL.up, DIAL.px, DIAL.room, DIAL.ink);
      const open = opened(); if (open >= 1 || gone >= 0) door(ctx, view, open, x, up, size); ctx.restore();
      if (b2 >= OPEN.at) foam(ctx, view);
    },
    over(ctx, view, state, cast, play) {
      places(state, play);
      const { side, spot, a0, b1, b2 } = at, gone = play.missed; if (a0 < LAND.from || gone >= AWAY) return;
      if (gone >= 0) { const l = state.fighters[1 - at.winner]; if (a0 >= STUFF.grips) puff(ctx, view, l.x, 80, 160 + 8 * gone, 0.8 * (1 - gone / AWAY)); return; } // it flies off, and he is there again
      const dust = a0 - LAND.hit, his = cast.find(({ f }) => f.idx === at.winner); if (dust >= 0 && dust < 14) for (let d = -1; d <= 1; d += 2) puff(ctx, view, spot + d * (HALF + 5 * dust), 12 + dust, 60 + 6 * dust, 0.7 * (1 - dust / 14));
      if (b2 < OPEN.at) foam(ctx, view);
      const open = opened(); if (a0 >= SHUT.from && open < 1) door(ctx, view, open, at.x, at.up);
      if (his) soap(ctx, view, his);
      spilt(ctx, view); hung(ctx, view, cast);
      if (his) { const head = boneOf(his.bones, 'head'); if (head) SLEEP.z.forEach((t, i) => { const u = part((b2 - t) / 6); if (u > 0) written(ctx, view, words.snore, his.f.x - side * (6 + 20 * i), his.f.y + head.y2 + 26 + 24 * i, SLEEP.px[i] * u, 60, '#ffffff', '#17213a', -0.15 * side); }); }
    },
  };
}
