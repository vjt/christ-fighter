import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createHands } from '../../src/render/grab.js';
import { createMotion } from '../../src/render/motion.js';
import { tieOf } from '../../src/render/own/germano.js';
import { createOwn, OWN } from '../../src/render/own/index.js';
import { colorOf } from '../../src/render/palette.js';
import { drawHazard, drawProjectile, GRIP, LIES, LOOK, TOOLS } from '../../src/render/props.js';
import { HELD } from '../../src/render/tools.js';
import { movePhase } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

let sheets = 0; // the canvases made for the pictures
const paper = () => {
  const said = [], ctx = new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? { addColorStop() {} } : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said };
};
globalThis.document = { createElement: () => { sheets += 1; return { getContext: () => paper().ctx }; } };
const VIEW = { scale: 0.5, offX: 10, offY: 20 }, MOST = 260; // calls in a frame, for all that is his: a balloon that bursts is the most

for (const id of Object.keys(OWN)) {
  const { moves } = getChar(id);
  test(`what ${id} throws, leaves and holds is drawn`, () => {
    for (const [name, { projectile, hazard, prop, pose, snaps }] of Object.entries(moves)) {
      if (projectile) assert.equal(typeof LOOK[name], 'function', name); if (hazard) assert.equal(typeof LIES[name]?.draw, 'function', name);
      if (prop) assert.ok(HELD.includes(prop) && TOOLS[prop] && Number.isFinite(GRIP[pose]), `${name}: ${prop} in ${pose}`); if (snaps) assert.ok(HELD.includes(snaps) && TOOLS[snaps], `${name}: ${snaps}`);
    }
  });
  test(`every move of ${id}, near and far, on either side: every number is one, nothing is painted at the blow, and to draw is only to read`, () => {
    for (const name of Object.keys(moves)) for (const side of [1, -1]) for (const away of [110, 480]) for (const calm of [false, true]) {
      const s = place(newFight({ chars: side > 0 ? [id, 'babbo'] : ['babbo', id] }), 500, 500 + away), one = side > 0 ? 0 : 1, f = s.fighters[one], own = createOwn({ calm: () => calm }), motion = createMotion(), hands = createHands();
      step(s, [0, 0]); own.draw(paper().ctx, VIEW, s, []); const color = colorOf(s, one); // here he is painted, in the colour of who plays him
      Object.assign(f, { action: 'attack', moveId: name, actionTick: 0, moveConnect: null, y: moves[name].air ? 60 : 0 }); const made = sheets;
      for (let i = 0; i < 130; i++) {
        step(s, [0, 0]); const was = JSON.stringify(s), actors = hands(s, s.fighters), cast = castOf(s, actors, actors.map((x) => motion.pose(s, x, getChar(x.charId)))), p = paper(), why = `${name}, side ${side}, ${away} away, tick ${i}`;
        for (const e of s.events) own.note(e, s); own.draw(p.ctx, VIEW, s, cast); for (const x of s.projectiles) drawProjectile(p.ctx, VIEW, x, color); for (const x of s.hazards) drawHazard(p.ctx, VIEW, x, color, { from: f, calm });
        assert.equal(JSON.stringify(s), was, why); assert.ok(p.said.flat().every((x) => typeof x !== 'number' || Number.isFinite(x)), why); assert.ok(p.said.length <= MOST, `${why}: ${p.said.length} calls`);
        assert.equal(p.said.filter(([k]) => k === 'save').length, p.said.filter(([k]) => k === 'restore').length, why); assert.equal(sheets, made, `${why}: painted in the middle of a blow`);
      }
    }
  });
}

test('the shout is as large as the box it strikes with, in both its forms and in the super, and it is not smaller in its first tick than four fifths of it', () => {
  for (const [move, form] of [['urlo'], ['urlo', 'big'], ['sbroccoTotale']]) {
    const { projectile } = getChar('germano').moves[move], numbers = { ...projectile, ...projectile.forms?.[form] };
    for (const [life, least] of [[numbers.life, 0.78], [numbers.life - 5, 0.95]]) {
      const p = paper(); LOOK[move](p.ctx, { ...VIEW, scale: 1 }, { ...numbers, x: 500, move, owner: 0, form, life }, '#ff0000'); const [, , , , w, h] = p.said.find(([k]) => k === 'drawImage'), k = p.said.filter(([k]) => k === 'scale')[0][2];
      for (const [has, box] of [[w, numbers.w], [h, numbers.h]]) assert.ok((has * k) / 1.3 >= least * box && (has * k) / 1.3 <= 1.1 * box, `${move} ${form}: ${(has * k) / 1.3} for ${box}`);
    }
  }
});
test('his umbrella is shut until it strikes somebody, and opens in his face', () => {
  for (const away of [100, 480]) {
    const s = place(newFight({ chars: ['germano', 'babbo'] }), 500, 500 + away), [f] = s.fighters, motion = createMotion(), seen = new Set(); Object.assign(f, { action: 'attack', moveId: 'H', actionTick: 0, moveConnect: null });
    for (let i = 0; i < 40 && f.action === 'attack'; i++) { step(s, [0, 0]); if (f.action === 'attack') { const [{ tool }] = castOf(s, [f], [motion.pose(s, f, getChar('germano'))]); seen.add(`${movePhase(f, getChar('germano').moves.H) === 'startup' ? 'before' : 'after'} ${tool.prop}`); } }
    assert.deepEqual([...seen], away === 100 ? ['before umbrella', 'after opened'] : ['before umbrella', 'after umbrella']);
  }
});
test('his tie cracks inside the box, at its front, for as long as it strikes', () => {
  const c = getChar('germano'), m = c.moves.cravattata, { x, y, w, h } = m.hitbox, s = place(newFight({ chars: ['germano', 'babbo'] }), 200, 860), [f] = s.fighters, motion = createMotion(); Object.assign(f, { action: 'attack', moveId: 'cravattata', actionTick: 0, moveConnect: null });
  let seen = 0;
  for (let i = 0; i < 30; i++) {
    step(s, [0, 0]); if (f.action !== 'attack' || movePhase(f, m) !== 'active') { motion.pose(s, f, c); continue; }
    const [{ bare, bones }] = castOf(s, [f], [motion.pose(s, f, c)]), hand = bones.find((b) => b.id === 'armF_l'), tip = tieOf(f.actionTick, m).at(-1), at = [hand.x2 + tip.x, hand.y2 + tip.y];
    assert.ok(bare === 'tie' && Math.abs(x + w / 2 - at[0]) <= 12 && at[1] >= y && at[1] <= y + h, `tick ${f.actionTick}: ${at}`); seen += 1;
  }
  assert.equal(seen, m.active);
  while (f.action === 'attack') { const t = f.actionTick; assert.equal(castOf(s, [f], [motion.pose(s, f, c)])[0].bare, t < m.startup + m.active + m.takes.back ? 'tie' : null, `tick ${t}`); step(s, [0, 0]); } // and then it is round his neck again
});
