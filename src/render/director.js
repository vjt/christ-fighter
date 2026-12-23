import { RULES, STAGE } from '../sim/constants.js';
import { getMove } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { whereHit } from './grab.js';
import { colorOf } from './palette.js';
import { KO_SLOW } from './pace.js';
import { drawTitle } from './words.js';

// The moments of a fight that are seen from nearer, and what is behind the bodies then. It reads the match and never touches it, and it keeps nothing:
// what is shown is told by the state alone, so it is the same in a replay.
// The super, for the ticks the game stands still for it: the camera cuts to who does it, the stable goes dark behind the two, who keep their light, rays turn
// behind him, and his move has its name on a band. The camera cuts back before the game moves again, so that who defends reads the fight.
// The K.O.: long rays behind the two, from where the last blow landed, as long as the game stands still for it and a little more; the camera goes in on who goes down and follows him
// for the ticks that are seen slowly (pace.js), then it goes back to where the two are. Where the blow landed is the one thing kept here: an event tells it, the state does not.
const SUPER = { zoom: 1.5, rise: 17, lead: 40, back: 24 }; // times the size; units the floor goes down, so that his chest is in the middle; units of room before him; the tick of the cut back
const DARK = '#06040e', DEEP = 0.72, COME = 3, GO = 6; // how dark the stable gets, and the ticks it takes to get so and to clear
const RAYS = 12, REACH = 430, TURN = 0.02, CHEST = 0.6; // rays; units they reach; radians a tick; where they start, of his height
const KO = { zoom: 1.2, in: 4, out: 14, reach: 300, grow: 6, fade: 12 }; // times the full size; ticks to get there, and to go back; units the rays reach, and more at each tick; ticks they take to go
const NEVER = -1e9;

// Who does the super the game stands still for, or null.
function owner(state) {
  if (!(state.freeze > 0)) return null;
  for (const f of state.fighters) if (f.action === 'attack' && getMove(f)?.kind === 'super') return f;
  return null;
}
const sinceOf = (state) => RULES.FLASH_TICKS - state.freeze; // ticks since it began

// Rays of light around a point, fading away from it. Painted once, at the first super.
let rays = null;
function wheel() {
  const cv = document.createElement('canvas'), R = 128; cv.width = cv.height = 2 * R;
  const g = cv.getContext('2d'), fade = g.createRadialGradient(R, R, 0, R, R, R);
  fade.addColorStop(0, 'rgba(255, 240, 190, 0.9)'); fade.addColorStop(0.25, 'rgba(255, 226, 150, 0.45)'); fade.addColorStop(1, 'rgba(255, 210, 120, 0)');
  g.fillStyle = fade; g.beginPath();
  for (let i = 0; i < RAYS; i++) { const a = (i * 2 * Math.PI) / RAYS, half = i % 2 ? 0.07 : 0.12; g.moveTo(R, R); g.arc(R, R, R, a - half, a + half); g.closePath(); }
  g.fill();
  return cv;
}

// `calm` says whether less motion was asked for: then the camera stays where it is, and nothing turns or comes in.
export function createDirector({ calm = () => false } = {}) {
  const shot = { zoom: 1, x: 0, rise: 0 }, blows = [{ x: 0, y: 0, at: NEVER }, { x: 0, y: 0, at: NEVER }], last = { x: 0, y: 0, born: NEVER, stop: 0 }; // `blows`: where each was hit last; `last`: the blow of the K.O.
  let match = null;
  const fresh = (state) => { if (match !== state) { match = state; last.born = blows[0].at = blows[1].at = NEVER; } }; // the ticks of another match are not those of this one
  // The rays of the K.O., behind the bodies: the two are read against them.
  function burst(ctx, view, state) {
    fresh(state);
    const t = state.tick - last.born, lasts = last.stop + KO.fade, k = view.scale, r = (KO.reach + KO.grow * t) * k;
    if (t < 0 || t >= lasts) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (lasts - t) / KO.fade);
    ctx.translate(view.offX + last.x * k, view.offY + (STAGE.FLOOR_Y - last.y) * k);
    if (!calm()) ctx.rotate(TURN * t);
    ctx.drawImage((rays ??= wheel()), -r, -r, 2 * r, 2 * r);
    ctx.restore();
  }
  return {
    note(ev, state) {
      fresh(state);
      if (ev.type === 'hit') { const b = blows[ev.defender], { x, y } = whereHit(ev, state); b.x = x; b.y = y; b.at = state.tick; }
      else if (ev.type === 'ko' && blows[ev.loser].at === state.tick) { const b = blows[ev.loser]; last.x = b.x; last.y = b.y; last.born = state.tick; last.stop = state.hitstop; } // not who dies of poison: no blow, no rays
    },
    // The shot the camera holds now, `{ zoom, x, rise }`, or null: where the two are. `camera`: where it would be without one (camera.js), to go from there and back.
    shot(state, camera) {
      if (calm()) return null;
      const f = owner(state), t = state.phaseTicks;
      if (f) {
        if (sinceOf(state) >= SUPER.back) return null;
        shot.zoom = SUPER.zoom; shot.x = f.x + f.facing * SUPER.lead; shot.rise = SUPER.rise; return shot;
      }
      if (state.phase !== 'ko' || state.roundWinner === null || t >= KO_SLOW + KO.out) return null; // two who go down at once: it stays on both
      const near = Math.min(1, t / KO.in, (KO_SLOW + KO.out - t) / KO.out), by = near * near * (3 - 2 * near), down = state.fighters[1 - state.roundWinner];
      shot.zoom = camera.zoom + (KO.zoom - camera.zoom) * by; shot.x = camera.x + (down.x - camera.x) * by; shot.rise = camera.rise * (1 - by); return shot;
    },
    // Over the stage and behind the bodies. `view`: that of the stage.
    behind(ctx, view, state) {
      const f = owner(state);
      if (!f) { burst(ctx, view, state); return; }
      const t = sinceOf(state), much = Math.min(1, (t + 1) / COME, state.freeze / GO), r = REACH * view.scale;
      ctx.save();
      ctx.globalAlpha = DEEP * much; ctx.fillStyle = DARK; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = much;
      ctx.translate(view.offX + f.x * view.scale, view.offY + (STAGE.FLOOR_Y - f.y - CHEST * getChar(f.charId).stats.h) * view.scale);
      if (!calm()) ctx.rotate(TURN * t);
      ctx.drawImage((rays ??= wheel()), -r, -r, 2 * r, 2 * r);
      ctx.restore();
    },
    // Over everything but the buttons. `view`: that of the screen.
    front(ctx, view, state) {
      const f = owner(state);
      if (f) drawTitle(ctx, view, T.moves[f.moveId], colorOf(state, f.idx), calm() ? Infinity : sinceOf(state), f.x < state.fighters[1 - f.idx].x ? -1 : 1);
    },
  };
}
