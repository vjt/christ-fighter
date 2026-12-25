import { forceOf } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { HEAVY } from '../audio/cues.js';

// What a blow does to the picture while the game stands still for it: who took it has the colour of who gave it, and trembles; and the stage is pushed the way the blow went.
// Cosmetic only: the simulation never reads it. Its clock is the tick of the match, which goes on through the stop of a blow, so the frame rate does not matter.
// Nothing is made in a frame: one blow is kept for each fighter, the shakes are a ring, and what is given back is written over each time.
// The lights of the place answer the same blows (lights.js): of each shake that a blow made, how hard it was of the hardest (`much`), which way it went and where it landed (`at`).
const FEEL = { // units: how far who is hit trembles, and how far the stage is pushed
  quick: { tremble: 1, shake: 0 },
  strong: { tremble: 3, shake: 6 },
  special: { tremble: 3, shake: 7 },
  super: { tremble: 5, shake: 12 },
};
const KO = { tremble: 5, shake: 14 }; // the blow that ends a round
const GUARD = 1;           // units he trembles behind his guard, under a strong blow
const TINT = 3;            // ticks a fresh hit is seen on a body
const LAND = 6, STOMP = 4; // units up and down: a body that comes down on the floor, by its weight; a hoof
const RING = 4, TURN = 2.2; // the shakes kept; radians a tick the stage swings back and forth

function feelOf(move, force) {
  if (move.kind === 'super') return FEEL.super;
  if (force < HEAVY) return FEEL.quick;
  return move.kind === 'special' ? FEEL.special : FEEL.strong;
}

// `calm` says whether less motion was asked for: then nothing trembles or shakes.
export function createImpact({ calm = () => false } = {}) {
  const blank = () => ({ born: -1e9, stop: 0, ticks: 0, tremble: 0, dir: 1, color: null, shook: null }); // `shook`: the shake it made
  const blows = [blank(), blank()]; // the last blow each fighter took
  const shakes = Array.from({ length: RING }, () => ({ born: -1e9, ticks: 1, amp: 0, x: 0, y: 0, much: 0, way: 1, at: 0 }));
  const out = { dx: 0, dy: 0 }, bodies = [], shown = [];
  let seen = null, next = 0, now = 0;

  function fresh(state) {
    now = state.tick;
    if (seen === state) return;
    seen = state;
    for (const b of blows) { b.born = -1e9; b.color = null; }
    for (const s of shakes) s.born = -1e9;
  }
  // The stage is pushed `amp` units along (x, y), from now. A blow goes along the floor and lands at `at`: the lights answer that, not a body that comes down.
  function push(amp, ticks, x, y, at = 0) {
    if (!(amp > 0)) return null;
    const s = shakes[next]; next = (next + 1) % RING;
    s.born = now; s.amp = amp; s.ticks = ticks; s.x = x; s.y = y;
    s.much = x ? amp / KO.shake : 0; s.way = x; s.at = at;
    return s;
  }

  function note(ev, state) {
    fresh(state);
    if (ev.type === 'hit') {
      const att = state.fighters[ev.attacker], def = state.fighters[ev.defender], move = getChar(att.charId).moves[ev.move];
      if (move.grab) return; // he is in the hands of the other: the floor answers, when he comes down on it
      const force = forceOf(ev, state), feel = feelOf(move, force), b = (blows[def.idx] ??= blank());
      b.born = now; b.stop = force; b.dir = Math.sign(def.x - att.x) || att.facing;
      if (ev.armored) { b.tremble = 0; b.ticks = force; b.color = getChar(def.charId).skin.fx; } // he did not flinch: his own colour, as long as the game stands still for it
      else if (ev.blocked) { b.tremble = force < HEAVY ? 0 : GUARD; b.ticks = 0; b.color = null; }
      else { b.tremble = feel.tremble; b.ticks = TINT; b.color = getChar(att.charId).skin.fx; }
      b.shook = ev.blocked ? null : push(feel.shake, 8 + force, b.dir, 0, def.x);
    } else if (ev.type === 'ko') {
      const b = blows[ev.loser];
      if (b && b.born === now) { // the blow of this tick was the last one: its shake is the hardest, and it is one blow, not two
        const at = state.fighters[ev.loser].x, s = b.shook;
        b.tremble = KO.tremble;
        if (s && s.born === now && s.way === b.dir && s.at === at) { s.amp = KO.shake; s.much = 1; } else push(KO.shake, 8 + b.stop, b.dir, 0, at);
      }
    } else if (ev.type === 'land' && ev.thrown) {
      push(LAND * (getChar(state.fighters[ev.idx].charId).skin.bulk || 1), 14, 0, 1);
    } else if (ev.type === 'launch' && getChar(state.fighters[ev.idx].charId).moves[ev.move].projectile.y === 0) { // a wave that runs along the floor starts under a hoof
      push(STOMP, 14, 0, 1);
    }
  }

  // What a scene makes come down (finishers.js) pushes the stage up and down as a body does: no event of the game says so. In `wait` ticks from now, for so many `ticks`.
  function stomp(state, amp, ticks, wait = 0) { fresh(state); const s = push(amp, ticks, 0, 1); if (s) s.born += wait; }

  // Offset of the scene in view units: the strongest shake that is running. It starts the way the blow went, and swings back.
  function shake(state) {
    fresh(state);
    let top = 0; out.dx = out.dy = 0;
    if (calm()) return out;
    for (const s of shakes) {
      const t = now - s.born, left = 1 - t / s.ticks, a = s.amp * left * left;
      if (t < 0 || left <= 0 || a <= top) continue;
      top = a; const d = a * Math.cos(TURN * t);
      out.dx = d * s.x; out.dy = d * s.y;
    }
    return out;
  }

  // Who is drawn, and where: `actors` as they are, but for who trembles under a blow. He goes back and forth along it, less at each tick, to the end of the stop.
  function struck(state, actors) {
    fresh(state);
    let any = false; shown.length = actors.length;
    for (let i = 0; i < actors.length; i++) {
      const f = actors[i], b = blows[f.idx], t = b ? now - b.born : -1;
      shown[i] = f;
      if (calm() || t < 0 || t >= b.stop || !b.tremble) continue;
      const body = (bodies[i] ??= {}); // by his place among who is drawn, not by who he is: one fighter may be there more than once
      Object.assign(body, f).x = f.x + b.dir * b.tremble * (1 - t / b.stop) * (t % 2 ? -1 : 1);
      shown[i] = body; any = true;
    }
    return any ? shown : actors;
  }

  // The colour over the body of `f`, or null: that of who hit him, for the first ticks of the blow.
  function flash(f) {
    const b = blows[f.idx], t = b ? now - b.born : -1;
    return t < 0 || t >= b.ticks ? null : b.color;
  }

  // The shakes that are kept, for the lights of the place: the same few, written over.
  const ring = (state) => { fresh(state); return shakes; };

  return { note, stomp, shake, struck, flash, blows: ring };
}
