import { forceOf } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { HEAVY } from '../audio/cues.js';

// What a blow does to the picture while the game stands still for it: who took it has the colour of who gave it, and trembles.
// Cosmetic only: the simulation never reads it. Its clock is the tick of the match, which goes on through the stop of a blow, so the frame rate does not matter.
// Nothing is made in a frame: one blow is kept for each fighter, and what is given back is written over each time.
const FEEL = { // units: how far who is hit trembles
  quick: { tremble: 1 },
  strong: { tremble: 3 },
  special: { tremble: 3 },
  super: { tremble: 5 },
};
const KO = { tremble: 5 }; // the blow that ends a round
const GUARD = 1;           // units he trembles behind his guard, under a strong blow
const TINT = 3;            // ticks a fresh hit is seen on a body

function feelOf(move, force) {
  if (move.kind === 'super') return FEEL.super;
  if (force < HEAVY) return FEEL.quick;
  return move.kind === 'special' ? FEEL.special : FEEL.strong;
}

// `calm` says whether less motion was asked for: then nothing trembles.
export function createImpact({ calm = () => false } = {}) {
  const blank = () => ({ born: -1e9, stop: 0, ticks: 0, tremble: 0, dir: 1, color: null });
  const blows = [blank(), blank()]; // the last blow each fighter took
  const bodies = [], shown = [];
  let seen = null, now = 0;

  function fresh(state) {
    now = state.tick;
    if (seen === state) return;
    seen = state;
    for (const b of blows) { b.born = -1e9; b.color = null; }
  }

  function note(ev, state) {
    fresh(state);
    if (ev.type === 'hit') {
      const att = state.fighters[ev.attacker], def = state.fighters[ev.defender], move = getChar(att.charId).moves[ev.move];
      if (move.grab) return; // he is in the hands of the other
      const force = forceOf(ev, state), feel = feelOf(move, force), b = (blows[def.idx] ??= blank());
      b.born = now; b.stop = force; b.dir = Math.sign(def.x - att.x) || att.facing;
      if (ev.armored) { b.tremble = 0; b.ticks = force; b.color = getChar(def.charId).skin.fx; } // he did not flinch: his own colour, as long as the game stands still for it
      else if (ev.blocked) { b.tremble = force < HEAVY ? 0 : GUARD; b.ticks = 0; b.color = null; }
      else { b.tremble = feel.tremble; b.ticks = TINT; b.color = getChar(att.charId).skin.fx; }
    } else if (ev.type === 'ko') {
      const b = blows[ev.loser];
      if (b && b.born === now) b.tremble = KO.tremble; // the blow of this tick was the last one
    }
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

  return { note, struck, flash };
}
