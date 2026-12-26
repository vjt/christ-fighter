import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { getChar } from '../../src/data/roster.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createHands } from '../../src/render/grab.js';
import { createMotion } from '../../src/render/motion.js';
import { tieOf } from '../../src/render/own/germano.js';
import { createOwn, OWN } from '../../src/render/own/index.js';
import { carried } from '../../src/render/own/mario.js';
import { cordOf } from '../../src/render/own/padrepio.js';
import { colorOf } from '../../src/render/palette.js';
import { POSES } from '../../src/render/own/margherita.js';
import { drawHazard, drawProjectile, GRIP, held, LIES, LOOK, picture, tool, TOOLS } from '../../src/render/props.js';
import { HELD } from '../../src/render/tools.js';
import { worldToScreen } from '../../src/render/view.js';
import { IN } from '../../src/sim/constants.js';
import { movePhase } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

let sheets = 0; // the canvases made for the pictures
const paper = () => {
  const said = [], ctx = new Proxy({ canvas: { width: 844, height: 390 }, globalAlpha: 1 }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? { addColorStop() {} } : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said };
};
globalThis.Image = class { complete = true; naturalWidth = 966; naturalHeight = 1765; }; // every picture is here at once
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
// What `own` draws in each tick of a move, and where the match is.
function played({ chars = ['mario', 'babbo'], at, one = 0, move, ticks, does = { by: one, move } }) {
  const s = place(newFight({ chars }), ...at), own = createOwn(), motion = createMotion(), hands = createHands(), out = []; own.draw(paper().ctx, VIEW, s, []); Object.assign(s.fighters[does.by], { action: 'attack', moveId: does.move, actionTick: 0, moveConnect: null });
  for (let i = 0; i < ticks; i++) {
    step(s, [0, 0]); const actors = hands(s, s.fighters), poses = actors.map((x) => motion.pose(s, x, getChar(x.charId))), cast = castOf(s, actors, poses), p = paper(); for (const e of s.events) own.note(e, s); own.draw(p.ctx, VIEW, s, cast);
    out.push({ calls: p.said.length, ovals: p.said.filter(([k]) => k === 'ellipse'), torso: cast[one].bones.find((b) => b.id === 'torso'), arms: poses[one].angles.armF_u, hip: poses[one].root.dy, y: s.fighters[one].y, flies: s.projectiles.length, lies: s.hazards.length, events: s.events.map((e) => ({ ...e })) });
  }
  return out;
}
test('a washing machine that has struck nobody breaks when its time is over, and not when it lands', () => {
  const seen = played({ at: [200, 900], move: 'lavatrice', ticks: 260 }), lands = seen.findIndex((x) => x.lies), over = seen.findIndex((x, i) => i > lands && !x.lies);
  assert.ok(lands > 0 && over > lands); for (let i = lands; i < over; i++) if (seen[i].flies === 0) assert.ok(i < lands + 60 || seen[i].calls === 0, `something is left of it at ${i}`);
  assert.ok(seen[over].calls > 0, 'in pieces'); assert.equal(seen[over + 60].calls, 0, 'and they go');
});
const CLOG = 34; // how long it is on his foot, in the 3D figure
test('his clog is as long in the air as the one on his foot, and shows its side, its sole and its strap by turns', () => {
  const { projectile } = getChar('mario').moves.ciabatta, names = new Map([[tool('clog'), 'side'], ...['under', 'above'].map((name) => [picture(`clog ${name}`, () => assert.fail(name)), name])]), seen = [], own = createOwn(); own.draw(paper().ctx, VIEW, place(newFight({ chars: ['mario', 'babbo'] }), 300, 700), []);
  for (let age = 0; age < 40; age++) for (const vx of [projectile.vx, -projectile.vx]) {
    const p = paper(); LOOK.ciabatta(p.ctx, { ...VIEW, scale: 1 }, { ...projectile, vx, x: 500, y: 110, move: 'ciabatta', owner: 0, life: projectile.life - age }, '#ff0000'); const shown = p.said.filter(([k]) => k === 'drawImage'), [, img, , , wide] = shown[0], [, k] = p.said.find(([x]) => x === 'scale');
    assert.equal(shown.length, 1); assert.ok(names.has(img)); assert.ok(Math.abs(wide * Math.abs(k) - CLOG) < 5, `${names.get(img)}: ${wide * k}`); if (vx > 0 && seen.at(-1) !== names.get(img)) seen.push(names.get(img)); // a little room round it in the picture
  }
  assert.deepEqual(seen.slice(0, 4), ['side', 'under', 'side', 'above']);
});
test('the clog in his hand is the one of his foot: his hand is at that foot when it takes it, and the foot is bare until it is back', () => {
  for (const [move, m] of Object.entries(getChar('mario').moves).filter(([, x]) => x.takes)) {
    const s = place(newFight({ chars: ['mario', 'babbo'] }), 200, 900), [f] = s.fighters, motion = createMotion(), seen = []; for (let i = 0; i < 4; i++) { step(s, [0, 0]); motion.pose(s, f, getChar('mario')); }
    Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null });
    for (let i = 0; i < 200 && (f.action === 'attack' || s.projectiles.length); i++) { step(s, [0, 0]); const [{ bones, bare, tool }] = castOf(s, [f], [motion.pose(s, f, getChar('mario'))]), at = (id) => bones.find((b) => b.id === id); seen.push({ bare, tool, hand: at('armF_l'), foot: at('footF'), flies: s.projectiles.length }); }
    const first = seen.findIndex((x) => x.tool), last = seen.findLastIndex((x) => x.tool || x.flies), { hand, foot } = seen[first]; assert.equal(first + 1, m.takes.from, move);
    assert.ok(Math.hypot(hand.x2 - foot.x1, hand.y2 - foot.y1) < CLOG, `${move}: his hand is ${Math.hypot(hand.x2 - foot.x1, hand.y2 - foot.y1).toFixed(0)} from his foot`);
    seen.forEach((x, i) => { assert.equal(x.bare, i >= first && i <= last ? 'clogF' : null, `${move} ${i}`); assert.ok(!x.tool || (x.tool.prop === 'clog' && !x.flies), `${move} ${i}: one clog`); });
  }
});
test('he takes it beside him and lifts it behind his back: until his fist is over his shoulder that and the clog are behind his hips, and they do not come down to them again', () => {
  for (const [move, m] of Object.entries(getChar('mario').moves).filter(([, x]) => x.takes)) {
    const s = place(newFight({ chars: ['mario', 'babbo'] }), 200, 900), [f] = s.fighters, motion = createMotion(); let up = 0; for (let i = 0; i < 4; i++) { step(s, [0, 0]); motion.pose(s, f, getChar('mario')); }
    Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null });
    while (step(s, [0, 0]), f.action === 'attack') {
      const [{ bones, tool: its }] = castOf(s, [f], [motion.pose(s, f, getChar('mario'))]); if (!its) continue;
      const { arm, a } = held(bones, its.pose), hips = bones.find((b) => b.id === 'torso'), points = [[arm.x2, arm.y2], [arm.x2 + CLOG * Math.cos(a), arm.y2 + CLOG * Math.sin(a)]]; if (arm.y2 > hips.y2) up++;
      for (const [x, y] of points) assert.ok(up ? y > hips.y1 : x < hips.x1, `${move} ${f.actionTick}: ${(x - hips.x1).toFixed(0)} before his hips, ${(y - hips.y1).toFixed(0)} over them`);
    }
    assert.ok(up > 0, move);
  }
});
test('of the three of his super each is thrown as the first one was: his arms go up again before it leaves him', () => {
  const { startup, projectile: { shots } } = getChar('mario').moves.adessoBasta, seen = played({ at: [200, 900], move: 'adessoBasta', ticks: 180 }), born = seen.flatMap((x, i) => (x.flies > (seen[i - 1]?.flies ?? 0) ? [i] : []));
  assert.equal(born.length, shots.length); assert.deepEqual(born.map((i) => i - born[0]), shots.map(({ at }) => at)); assert.ok(startup > 0);
  for (const i of born.slice(1)) assert.ok(Math.max(...seen.slice(i - 14, i - 3).map((x) => x.arms)) > seen[i].arms + 40, `at ${i}: ${seen.slice(i - 14, i + 1).map((x) => x.arms.toFixed(0))}`);
});
test('the washing machine goes up behind him and over his head, and never stands before his face', () => {
  for (const move of ['lavatrice', 'adessoBasta']) {
    const s = place(newFight({ chars: ['mario', 'babbo'] }), 200, 900), [f] = s.fighters, motion = createMotion(), c = getChar('mario'), m = c.moves[move], { w, h } = m.projectile, ways = []; for (let i = 0; i < 4; i++) { step(s, [0, 0]); motion.pose(s, f, c); }
    Object.assign(f, { action: 'attack', moveId: move, actionTick: 0 });
    for (let it; step(s, [0, 0]), (it = carried(castOf(s, [f], [motion.pose(s, f, c)])[0].bones, m, f.actionTick)); ) {
      const { x1, y1, x2, y2 } = castOf(s, [f], [motion.pose(s, f, c)])[0].bones.find((b) => b.id === 'head'), dx = (x1 + x2) / 2 - it.x, dy = (y1 + y2) / 2 - it.y - h / 2, [cos, sin] = [Math.cos(it.lean), Math.sin(it.lean)]; // from its middle to the middle of his head
      const off = [Math.abs(dx * cos + dy * sin) - w / 2, Math.abs(dy * cos - dx * sin) - h / 2]; ways.push(it.y); assert.ok(Math.max(...off) > (y2 - y1) / 4, `${move} ${f.actionTick}: ${off.map((x) => x.toFixed(0))} from his head`);
    }
    assert.ok(Math.max(...ways) > c.stats.h - 10 && ways[0] === 0, `${move}: ${Math.max(...ways)}`);
  }
});
test('what is thrown at him sinks in his belly; a blow does not, nor what strikes him while he is busy', () => {
  const seen = played({ chars: ['germano', 'mario'], at: [400, 640], one: 1, ticks: 90, does: { by: 0, move: 'urlo' } }), hit = seen.findIndex((x) => x.events.some((e) => e.type === 'hit'));
  assert.ok(seen[hit].events.find((e) => e.type === 'hit').armored && seen[hit].calls > 0 && seen[hit + 30].calls > 0); assert.equal(seen.at(-1).calls, 0);
  const rings = seen.flatMap(({ ovals, torso }) => ovals.map((oval) => ({ oval, torso }))); assert.ok(rings.length > 20); // on the belly: over his hips, and the widest is under his shoulders
  for (const { oval: [, , y, , high], torso } of rings) { const at = (v) => worldToScreen(VIEW, 0, v).sy; assert.ok(y - high > at(torso.y2) && y > at(torso.y2) && y < at(torso.y1), `${y}, ${high}: ${at(torso.y2)} to ${at(torso.y1)}`); }
  const p = { x: 0, y: 0, vx: 4 }; assert.ok(OWN.mario.takes({ armored: true, defender: 1 }, p, '#ff0000')); assert.equal(OWN.mario.takes({ armored: false, defender: 1 }, p, '#ff0000'), null); assert.equal(OWN.mario.takes({ armored: true, defender: 1 }, undefined, '#ff0000'), null);
});
test('he comes down on his seat, and gets up from there', () => {
  const { landRecovery } = getChar('mario').moves.sederata, { sat, idle } = HUMANOID.poses, seen = played({ at: [200, 900], move: 'sederata', ticks: 70 }), down = seen.findIndex((x, i) => i > 12 && x.y === 0);
  assert.ok(Math.abs(seen[down].arms - sat.angles.armF_u) < 1 && Math.abs(seen[down].hip - sat.root.dy) < 1, `${JSON.stringify(seen[down])}`); assert.ok(Math.abs(seen[down + landRecovery + 6].hip - idle.root.dy) < 6);
});
// Which pose of the cat lies there on its sheet: its kind, but for the one that sits on the floor.
function catIn(sx, sy) { const [kind, { at }] = Object.entries(POSES).findLast(([, { at }]) => at <= sy); return kind === 'leaps' && sy === at && sx === 0 ? 'cat crouches' : `cat ${kind}`; }
// The pictures that are drawn, by their names, and where, in units.
function where(said, names, scale = VIEW.scale) {
  const stack = [], seen = []; let at = { x: 0, y: 0, k: 1 }; // where the canvas is, turned or not
  for (const [k, a, b, ...more] of said) {
    if (k === 'save') stack.push({ ...at }); else if (k === 'restore') at = stack.pop(); else if (k === 'scale') at.k *= a; else if (k === 'translate') { at.x += a * Math.abs(at.k); at.y += b * Math.abs(at.k); }
    else if (k === 'drawImage') seen.push({ name: names.get(a) ?? (more.length > 3 ? catIn(b, ...more) : 'other'), x: (at.x - VIEW.offX) / scale, y: (worldToScreen({ ...VIEW, scale }, 0, 0).sy - at.y) / scale, dir: Math.sign(at.k), size: Math.abs(at.k) / scale });
  }
  return seen;
}
// Which of Margherita's pictures are drawn, and where, in units: `film` gives a list for each tick, with the match as it was.
const PICTURES = (color) => ({ hole: 'hole', nova: `nova ${color}`, ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`planet ${i}`, `planet ${i}`])) });
function stars({ him = 'babbo', side = 1, away = 300, ticks, set = () => {}, bits = () => [0, 0] }) {
  const s = place(newFight({ chars: side > 0 ? ['margherita', him] : [him, 'margherita'] }), 480 - away / 2, 480 + away / 2), one = side > 0 ? 0 : 1, own = createOwn(), motion = createMotion(), hands = createHands(), out = []; own.draw(paper().ctx, VIEW, s, []); set(s, s.fighters[one], s.fighters[1 - one]);
  const names = new Map(Object.entries(PICTURES(colorOf(s, one))).map(([name, key]) => [picture(key, () => assert.fail(key)), name]));
  for (let i = 0; i < ticks; i++) {
    const [mine, his] = bits(i); step(s, side > 0 ? [mine, his] : [his, mine]); const actors = hands(s, s.fighters), cast = castOf(s, actors, actors.map((x) => motion.pose(s, x, getChar(x.charId)))), p = paper(); for (const e of s.events) own.note(e, s); own.draw(p.ctx, VIEW, s, cast); const seen = where(p.said, names);
    out.push({ seen, cats: seen.filter(({ name }) => name.startsWith('cat')), cast, s: structuredClone(s), one, events: s.events.map((e) => ({ ...e })) });
  }
  return out;
}
const blow = (move) => (s, f) => { Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null }); f.carisma.near = 0; };
test('there is one cat: on her shoulder, where the match has it while it runs or strikes, and nowhere while it is away', () => {
  const { back } = getChar('margherita').carisma.params;
  for (const side of [1, -1]) for (const move of ['zampata', null]) {
    const seen = stars({ side, him: 'gesu', away: move ? 420 : 110, ticks: 470, set: (s, f, o) => { o.hp = 1e6; if (move) blow(move)(s, f); } }); let ran = 0, sat = 0, none = 0;
    for (const [i, { cats, s, one }] of seen.entries()) {
      const f = s.fighters[one], b = s.bodies.find((x) => x.owner === one), why = `${move}, side ${side}, tick ${i}`; assert.ok(cats.length <= 1, why);
      if (b && move) { ran += 1; assert.ok(cats[0].x === b.x && cats[0].dir === f.facing, `${why}: ${cats[0]?.x} for ${b.x}`); } else if (!b && f.carisma.away === 0) { sat += 1; assert.ok(cats.length === 1 && Math.abs(cats[0].x - f.x) < 110 && (f.action === 'attack' || (cats[0].y > 110 && (cats[0].x - f.x) * f.facing < 0)), `${why}: ${JSON.stringify(cats)}`); }
      else if (!b && !cats.length) none += 1;
    }
    assert.ok(sat > 5 && none > back - 100 && (!move || ran > 20), `${move}: sat ${sat}, away ${none}, ran ${ran}`);
  }
});
test('the cat gets out of the way when she throws, and is back on her shoulder when she stands again', () => {
  const seen = stars({ away: 100, ticks: 70, set: (s, f) => { f.carisma.near = 0; f.carisma.away = 0; }, bits: (i) => [i === 0 ? IN.LIGHT | IN.LOW_LIGHT : 0, 0] }), hit = seen.findIndex(({ events }) => events.some((e) => e.type === 'hit')), floor = seen.findIndex(({ cats }) => cats[0]?.name === 'cat crouches' && cats[0].y < 30);
  assert.ok(hit > 0 && floor > hit && floor < hit + 12, `${hit}, ${floor}`); for (const { cats, s } of seen) if (!s.bodies.length) assert.equal(cats.length, 1); const last = seen.findLast(({ s }) => s.fighters[0].action === 'attack'); assert.ok(last.cats[0].y > 110, JSON.stringify(last.cats));
});
test('in a finisher the cat goes with her: where she is turned over, as small as she is, and on the floor when she is flat', () => {
  const s = place(newFight({ chars: ['margherita', 'babbo'] }), 300, 700), [f, o] = s.fighters, own = createOwn(), names = new Map(Object.entries(PICTURES(colorOf(s, 0))).map(([name, key]) => [picture(key, () => assert.fail(key)), name])); own.draw(paper().ctx, VIEW, s, []); f.carisma.near = 0; f.carisma.away = 0;
  const catOf = (more) => { const p = paper(), actors = [{ ...f, ...more }, o], motion = createMotion(); own.draw(p.ctx, VIEW, s, castOf(s, actors, actors.map((x) => motion.pose(s, x, getChar(x.charId))))); const cats = where(p.said, names).filter(({ name }) => name.startsWith('cat')); assert.equal(cats.length, 1); return cats[0]; };
  const lying = { action: 'knockdown', y: 160, vy: 0 }, middle = 160 + getChar('margherita').stats.h / 2, lies = catOf(lying), over = catOf({ ...lying, turn: 0.95 }), under = catOf({ ...lying, turn: 0.95 + Math.PI });
  assert.ok(lies.x < 300 - 80 && over.x > lies.x + 20 && over.y > middle + 40 && under.y < middle, JSON.stringify({ lies, over, under }));
  const whole = catOf({}), half = catOf({ scale: 0.5 }); assert.ok(Math.abs(half.size - whole.size / 2) < 1e-6 && Math.abs((half.x - 300) / (whole.x - 300) - 0.5) < 0.02 && Math.abs(half.y / whole.y - 0.5) < 0.02, JSON.stringify({ whole, half }));
  const carried = catOf({ action: 'hitstun', y: 12, pressed: [1, 1] }), flat = catOf({ action: 'ko', y: 0, pressed: [1.12, 0.34] }); assert.ok(carried.name === 'cat runs' && carried.y < 25 && flat.name === 'cat crouches' && flat.y < 25 && flat.x < 300, JSON.stringify({ carried, flat }));
});
test('on her shoulder the cat moves its tail and shuts its eyes, and with less motion it sits still; when she is struck it hangs on her back, under her face', () => {
  const s = place(newFight({ chars: ['margherita', 'babbo'] }), 300, 700), [f] = s.fighters, motion = createMotion(); f.carisma.near = 0; f.carisma.away = 0;
  const catAt = (tick, calm, more = {}) => { const own = createOwn({ calm: () => calm }), p = paper(), now = { ...s, tick }, actors = [{ ...f, ...more }, s.fighters[1]]; own.draw(p.ctx, VIEW, now, castOf(now, actors, actors.map((x) => motion.pose(now, x, getChar(x.charId))))); const [, , sx, sy] = p.said.find((said) => said[0] === 'drawImage' && said.length === 10); return { sx, sy, ...where(p.said, new Map()).find(({ name }) => name.startsWith('cat')) }; };
  const poses = (calm) => new Set(Array.from({ length: 200 }, (_, i) => { const { name, sx, sy } = catAt(i + 1, calm); assert.equal(name, 'cat sits'); return `${sx} ${sy}`; })).size; assert.equal(poses(false), 18); assert.equal(poses(true), 1);
  const sits = catAt(1, false), struck = catAt(1, false, { action: 'hitstun' }); assert.ok(struck.name === 'cat hangs' && struck.y < sits.y - 15 && struck.x < f.x, JSON.stringify({ sits, struck }));
});
test('what is thrown into the hole goes round in it and is gone, and what is heavy does not', () => {
  const { life } = getChar('margherita').moves.buco.hazard, eats = (him, move) => stars({ him, away: 420, ticks: life + 30, set: (s, f, o) => { blow('buco')(s, f); Object.assign(o, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null }); } }), has = ({ s }) => s.projectiles.length > 0;
  const seen = eats('babbo', getChar('babbo').commands.special.n), gone = seen.findIndex((x, i) => i > 0 && !has(x) && has(seen[i - 1])), others = (x) => x.seen.filter(({ name, size }) => name === 'other' && size > 0).length;
  assert.ok(gone > 0 && seen[gone].s.hazards.length === 1 && !seen[gone].events.length && others(seen[gone]) > 0, `${gone}`); assert.equal(others(seen[gone + 20]), 0); assert.equal(others(seen[gone - 1]), 0); // until then it is drawn with all that flies
});
test('the hole is as large as what it swallows, soon after it opens', () => {
  const { w, h, life } = getChar('margherita').moves.buco.hazard, wide = (age) => { const p = paper(); LIES.buco.draw(p.ctx, { ...VIEW, scale: 1 }, { move: 'buco', owner: 0, x: 500, y: 65, w, h, life: life - age }, '#ff0000', { calm: true }); const at = p.said.findIndex(([k]) => k === 'drawImage'), [, , , , iw, ih] = p.said[at], [, k] = p.said.slice(0, at).findLast(([x]) => x === 'scale'); return [iw * k, ih * k]; };
  for (const age of [4, 30, life - 7]) { const [a, b] = wide(age); assert.ok(a > 1.2 * w && a < 1.6 * w && b > 1.2 * h && b < 1.6 * h, `${age}: ${a}, ${b}`); } assert.ok(wide(0)[0] < 0.5 * w && wide(life - 1)[0] < 0.5 * w); // two thirds of the picture are black
});
test('little planets go round the head of who had the pan on it, and not of who guards', () => {
  for (const guards of [false, true]) {
    const seen = stars({ away: 120, ticks: 90, set: blow('H'), bits: (i) => [0, guards && i < 40 ? IN.RIGHT : 0] }), hit = seen.findIndex(({ events }) => events.some((e) => e.type === 'hit' && e.move === 'H')), planets = seen.map(({ seen: all }) => all.filter(({ name }) => name.startsWith('planet')));
    assert.equal(!!seen[hit].events.find((e) => e.move === 'H').blocked, guards); if (guards) { assert.ok(planets.every((all) => !all.length)); continue; }
    for (const i of [hit + 8, hit + 20, hit + 35]) { const { cast, s } = seen[i], him = s.fighters[1], head = cast[1].bones.find((b) => b.id === 'head'), at = [him.x + him.facing * head.x2, him.y + head.y2]; assert.ok(planets[i].length >= 3); for (const { x, y } of planets[i]) assert.ok(Math.hypot(x - at[0], y - at[1]) < 60, `${i}: ${x}, ${y}; ${at}`); }
    assert.equal(planets.at(-1).length, 0);
  }
});
test('in a scene she only takes the pose of a move: what is seen with it in a fight is not there', () => {
  const { startup } = getChar('margherita').moves.meteora, much = (plain) => { const s = place(newFight({ chars: ['margherita', 'babbo'] }), 300, 700), own = createOwn(), p = paper(); own.draw(paper().ctx, VIEW, s, []); blow('meteora')(s, s.fighters[0]); s.fighters[0].actionTick = startup - 2; const actors = s.fighters.map((f) => ({ ...f, ...(plain && { plain }) })), motion = createMotion(); own.draw(p.ctx, VIEW, s, castOf(s, actors, actors.map((x) => motion.pose(s, x, getChar(x.charId))))); return p.said.length; };
  assert.ok(much(false) > much(true));
});
test('the supernova is as wide as its box on the first tick that it strikes', () => {
  const { startup, hitbox: { w } } = getChar('margherita').moves.supernova, seen = stars({ away: 700, ticks: startup + 1, set: blow('supernova') }), first = seen.find(({ s, one }) => s.fighters[one].actionTick >= startup), all = first.seen.find(({ name }) => name === 'nova'); assert.ok(Math.abs(all.size - 1) < 0.1 && w === 420, `${all.size}`);
});
// Which of Padre Pio's pictures are drawn, where and how large, in units: a list for each tick, with the match as it was.
const LIGHTS = ['bright', 'flare', 'pale', 'golden', 'ghostly', 'beam', 'faint', 'flood', 'violet', 'stalk', 'sole'];
function lights({ him = 'babbo', side = 1, away = 300, ticks, set = () => {}, calm = false }) {
  const s = place(newFight({ chars: side > 0 ? ['padrepio', him] : [him, 'padrepio'] }), 480 - away / 2, 480 + away / 2), one = side > 0 ? 0 : 1, own = createOwn({ calm: () => calm }), motion = createMotion(), hands = createHands(), out = []; own.draw(paper().ctx, VIEW, s, []); set(s, s.fighters[one], s.fighters[1 - one]);
  const names = new Map(LIGHTS.map((name) => [picture(name, () => assert.fail(name)), name]));
  for (let i = 0; i < ticks; i++) {
    step(s, [0, 0]); const actors = hands(s, s.fighters), cast = castOf(s, actors, actors.map((x) => motion.pose(s, x, getChar(x.charId)))), p = paper(); for (const e of s.events) own.note(e, s); own.draw(p.ctx, VIEW, s, cast); for (const x of s.projectiles) drawProjectile(p.ctx, VIEW, x, colorOf(s, x.owner)); for (const z of s.hazards) drawHazard(p.ctx, VIEW, z, colorOf(s, z.owner), { from: s.fighters[z.owner], calm });
    out.push({ seen: where(p.said, names), cast, s: structuredClone(s), one, others: own.others(s).map((b) => ({ ...b, b: undefined })), events: s.events.map((e) => ({ ...e })) });
  }
  return out;
}
test('his palms shine while he has more than a light costs, the more the more he has, and when he has not they do not', () => {
  const { hp } = getChar('padrepio').stats, { cost } = getChar('padrepio').moves.stimmate.projectile, shine = (left) => lights({ ticks: 3, set: (s, f) => { f.hp = left; } }).at(-1).seen.filter(({ name }) => name === 'bright');
  const [full, half, last, none] = [hp, hp / 2, cost + 1, cost].map(shine); assert.deepEqual([full, half, last, none].map((x) => x.length), [2, 2, 2, 0]); assert.ok(full[0].size > half[0].size && half[0].size > last[0].size && last[0].size > 0.1);
});
test('the light he throws is as large as its box, and who cannot pay for it sees a small one', () => {
  const { projectile } = getChar('padrepio').moves.stimmate, { forms, ...plain } = projectile, drawn = (form) => { const p = paper(); LOOK.stimmate(p.ctx, { ...VIEW, scale: 1 }, { ...plain, ...forms[form], x: 500, y: 125, move: 'stimmate', owner: 0, form, life: plain.life - 20 }, '#ff0000'); return where(p.said, new Map(LIGHTS.map((name) => [picture(name, () => assert.fail(name)), name])), 1); };
  const strong = drawn(), weak = drawn('weak'); assert.deepEqual(weak.map(({ name }) => name), ['faint']); const core = strong.find(({ name }) => name === 'beam'); assert.ok(core && Math.abs(2 * 17 * core.size - plain.h) < 6 && Math.abs(core.y - 125 - plain.h / 2) < 1, JSON.stringify(core)); // its bright part is 17 units to each side
  assert.ok(2 * 7 * weak[0].size < 0.7 * forms.weak.h);
});
test('all the light there is fills its box from his palms to its end, on either side, in every tick that it strikes', () => {
  const { startup, active, hitbox: { x, w, h } } = getChar('padrepio').moves.miracolo;
  for (const side of [1, -1]) {
    const s = place(newFight({ chars: side > 0 ? ['padrepio', 'babbo'] : ['babbo', 'padrepio'] }), 300, 900), one = side > 0 ? 0 : 1, f = s.fighters[one], own = createOwn(), motion = createMotion(), flood = () => picture('flood', () => assert.fail('flood')); own.draw(paper().ctx, VIEW, s, []);
    for (let t = startup - 1; t <= startup + active; t++) {
      Object.assign(f, { action: 'attack', moveId: 'miracolo', actionTick: t, moveConnect: null }); const p = paper(); own.draw(p.ctx, VIEW, s, castOf(s, s.fighters, s.fighters.map((a) => motion.pose(s, a, getChar(a.charId))))); const it = p.said.find(([k, img]) => k === 'drawImage' && img === flood()); if (t < startup) { assert.equal(it, undefined); continue; }
      const [, , left, , wide, high] = it, ends = [left, left + wide].map((v) => (v - VIEW.offX) / VIEW.scale), far = side > 0 ? ends[1] : ends[0], near = side > 0 ? ends[0] : ends[1]; assert.ok(Math.abs(far - f.x - side * (x + w / 2)) < 1e-6, `${far}`); const shine = p.said.filter(([k, img]) => k === 'drawImage' && img === picture('bright', () => assert.fail('bright'))).length; assert.ok(shine > 0 && (near - f.x) * side > 0 && (near - f.x) * side - 90 < x - w / 2, `${near}`); // round his palms there is a light of 90 to each side assert.ok(high / VIEW.scale > h && high / VIEW.scale < 1.25 * h, `${high}`);
    }
  }
});
test('the other one of him comes out of a light behind who he strikes, and is seen to the end of his blow, also when it has struck', () => {
  const { bilocazione: { helper: { startup, active, recovery } } } = getChar('padrepio').moves;
  for (const side of [1, -1]) for (const hits of [true, false]) {
    const seen = lights({ side, him: 'gesu', away: 260, ticks: 60, set: (s, f, o) => { blow('bilocazione')(s, f); if (!hits) o.invuln = 99; } }), there = seen.map(({ others }) => others[0]), first = there.findIndex(Boolean), last = there.findLastIndex(Boolean), struck = seen.findIndex(({ events }) => events.some((e) => e.type === 'hit'));
    assert.ok(seen.every(({ others }) => others.length <= 1)); const f = seen[first].s.fighters[seen[first].one], o = seen[first].s.fighters[1 - seen[first].one]; assert.ok((there[first].x - o.x) * side > 0 && there[first].facing === -f.facing, `${there[first].x}`);
    if (hits) { assert.ok(struck > first && seen[struck + 1].s.bodies.length === 0); } const ticks = there.slice(first, last + 1).map(({ tick }) => tick); assert.ok(ticks.every((t, i) => i === 0 || t === ticks[i - 1] || t === ticks[i - 1] + 1), `${ticks}`); assert.equal(ticks.at(-1), startup + active + recovery - 1, `${side}, ${hits}`);
    for (const i of [first, first + 4]) assert.ok(seen[i].seen.some(({ name, x }) => name === 'pale' && Math.abs(x - there[first].x) < 1), `${i}`); assert.ok(seen.slice(last + 1, last + 6).some(({ seen: all }) => all.some(({ name }) => name === 'pale')), 'and he goes in one');
  }
});
test('his violets are as wide as the ground that is his, once they are open, and are there as long as it is', () => {
  const { x, w, life } = getChar('padrepio').moves.viole.hazard, seen = lights({ away: 700, ticks: life + 40, set: blow('viole') }), born = seen.findIndex(({ s }) => s.hazards.length), z = seen[born].s.hazards[0], open = seen[born + 40].seen.filter(({ name }) => name === 'violet').map((v) => v.x);
  assert.ok(Math.min(...open) < z.x - 0.36 * w && Math.min(...open) > z.x - w / 2 && Math.max(...open) > z.x + 0.36 * w && Math.max(...open) < z.x + w / 2, `${open}`); assert.equal(x, z.x - seen[born].s.fighters[0].x); assert.ok(seen.every(({ s, seen: all }) => s.hazards.length > 0 || all.every(({ name }) => name !== 'violet')));
});
test('the end of his cord is at the end of its box when it strikes, and never far beyond him before; it goes round over his head', () => {
  const m = getChar('padrepio').moves.H, { x, w, h, y } = m.hitbox, k = getChar('padrepio').stats.h / 200, s = place(newFight({ chars: ['padrepio', 'babbo'] }), 300, 800), motion = createMotion(), f = s.fighters[0];
  for (let t = 0; t <= m.startup + m.active; t++) {
    Object.assign(f, { action: 'attack', moveId: 'H', actionTick: t, moveConnect: null }); const { bones, f: he } = castOf(s, s.fighters, s.fighters.map((a) => motion.pose(s, a, getChar(a.charId))))[0], hand = bones.find((b) => b.id === 'armB_l'), all = cordOf(t, m).map((p) => ({ x: hand.x2 + p.x, y: he.y + hand.y2 + p.y })), tip = all.at(-1);
    if (t < m.startup) { assert.ok(all.every((p) => p.x < x + w / 2 + 12), `${t}`); continue; } if (t < m.startup + m.active) assert.ok(Math.abs(tip.x - x - w / 2) < 14 && tip.y > y && tip.y < y + h, `${t}: ${tip.x}, ${tip.y}`);
  }
  assert.ok(k > 0.9);
});
