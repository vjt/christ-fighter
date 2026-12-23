import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { inActive } from '../../src/sim/moves.js';
import { getChar } from '../../src/data/roster.js';
import { bonesOf, girthOf } from '../../src/render/body.js';
import { createEffects } from '../../src/render/effects.js';
import { createMotion } from '../../src/render/motion.js';
import { HP, newFight, place, run, runCollect, simulateMatch, tap } from '../helpers/sim.js';

// One tick after they are placed, so that they face each other.
const facing = (chars, x0, x1) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (events) => events.filter((e) => e.type === 'hit').map((e) => [e.move, e.damage, e.blocked]);
function untilHit(s, a = 0, b = 0) {
  const events = [];
  for (let i = 0; i < 60 && !hits(events).length; i++) events.push(...runCollect(s, 1, a, b));
  return hits(events);
}

test('Testardo: a guard costs him no health and no ground; it costs Babbo both', () => {
  for (const [foe, chip, push] of [['asinello', 0, 0], ['babbo', 10, 8]]) {
    const s = facing(['gesu', foe], STAGE.WALL_R - 110, STAGE.WALL_R), [, def] = s.fighters;
    tap(s, IN.SPECIAL | IN.RIGHT, IN.RIGHT);
    assert.deepEqual(untilHit(s, 0, IN.RIGHT), [['acque', chip, true]], foe);
    assert.deepEqual([def.hp, def.vx, def.action], [HP(s, 1) - chip, push, 'blockstun'], foe);
  }
});
test('Raglio takes the fish out of the air, his own stays', () => {
  const s = facing(['gesu', 'asinello'], 300, 600);
  tap(s, IN.SPECIAL);
  for (let i = 0; i < 40 && !(s.projectiles[0]?.x >= 414); i++) run(s, 1);
  assert.equal(s.projectiles[0].x, 414);
  s.projectiles.push({ ...s.projectiles[0], owner: 1, x: 580, vx: 0, life: 500 }); // within the bray too
  tap(s, 0, IN.SPECIAL);
  assert.deepEqual(hits(runCollect(s, 40)), []);
  assert.deepEqual(s.projectiles.map((p) => p.owner), [1]); assert.equal(s.fighters[1].hp, HP(s, 1));
});
test('Raglio shoves whoever is in front of him', () => {
  const s = facing(['babbo', 'asinello'], 300, 420);
  tap(s, 0, IN.SPECIAL);
  assert.deepEqual(hits(runCollect(s, 90)), [['raglio', 30, false]]);
  assert.equal(s.fighters[0].x, 195);
});
test('who does nothing but bray leaves the time for a present between one Raglio and the next', () => {
  const lands = (when) => { const s = facing(['asinello', 'babbo'], 500, 760); let hit = null; for (let t = 0; t < 90 && !hit; t++) { tap(s, t % 6 ? 0 : IN.SPECIAL, t === when ? IN.SPECIAL : 0); hit = s.events.find((e) => e.type === 'hit'); } return hit?.move === 'regalo'; };
  assert.ok(Array.from({ length: 40 }, (_, when) => lands(when)).some(Boolean));
});
test('Rotolata goes under a jab: he is a ball on the floor', () => {
  for (const late of [1, 3, 6]) {
    const s = facing(['asinello', 'babbo'], 300, 420), events = [];
    tap(s, IN.SPECIAL | IN.RIGHT);
    for (let i = 1; i < 40; i++) events.push(...runCollect(s, 1, 0, i === late ? IN.LIGHT : 0));
    assert.deepEqual(hits(events), [['rotolata', 65, false]], `${late}`);
  }
});
test('Rotolata goes through Babbo and comes out behind him', () => {
  const s = facing(['asinello', 'babbo'], 300, 420), [f, o] = s.fighters;
  tap(s, IN.SPECIAL | IN.RIGHT);
  assert.deepEqual(hits(runCollect(s, 40)), [['rotolata', 65, false]]);
  assert.ok(f.x > o.x + (60 + 116) / 2 - 1, `${f.x} and ${o.x}: apart again`);
  assert.deepEqual([f.facing, o.facing, f.action], [-1, 1, 'idle']);
});
test('only the active ticks go through: a roll that ends inside Babbo puts him outside, and walking he is stopped', () => {
  const s = facing(['asinello', 'babbo'], 300, 520), [f, o] = s.fighters, apart = (60 + 116) / 2;
  tap(s, IN.SPECIAL | IN.RIGHT);
  let inside = 0;
  while (f.action === 'attack') {
    if (inActive(f, 'through') && Math.abs(o.x - f.x) < apart) inside += 1;
    run(s, 1);
  }
  assert.ok(inside > 0, 'the roll never got into him'); assert.ok(Math.abs(o.x - f.x) >= apart, `${f.x} and ${o.x}`);
  const w = facing(['asinello', 'babbo'], 300, 420), [g, q] = w.fighters;
  for (let i = 0; i < 40; i++) { run(w, 1, IN.RIGHT); assert.ok(q.x - g.x >= apart, `${g.x} and ${q.x}`); }
});
test('Rotolata goes through the fish', () => {
  const s = facing(['asinello', 'gesu'], 300, 700), [f] = s.fighters;
  tap(s, 0, IN.SPECIAL); run(s, 21); tap(s, IN.SPECIAL | IN.RIGHT);
  let beside = 0;
  for (let i = 0; i < 40; i++) {
    assert.deepEqual(hits(runCollect(s, 1)), []);
    if (s.projectiles.some((p) => Math.abs(p.x - f.x) < 30 + 15)) beside += 1;
  }
  assert.ok(beside >= 2, `side by side for ${beside} ticks`); assert.equal(f.hp, HP(s, 0));
});
test('four COLPO in a row, and Babbo is on the ground', () => {
  const s = facing(['asinello', 'babbo'], 300, 395), events = [];
  for (let i = 0; i < 12; i++) { tap(s, IN.LIGHT); events.push(...s.events, ...runCollect(s, 4)); }
  assert.deepEqual(hits(events), [['L1', 25, false], ['L2', 25, false], ['L3', 24, false], ['L4', 38, false]]);
  assert.ok(['knockdown', 'down'].includes(s.fighters[1].action));
});
test('Doppio Calcio sends him far', () => {
  const s = facing(['asinello', 'babbo'], 300, 400);
  tap(s, IN.SPECIAL | IN.LEFT);
  assert.deepEqual(untilHit(s), [['doppio', 115, false]]);
  assert.deepEqual([s.fighters[1].action, s.fighters[1].vx, s.fighters[1].vy], ['knockdown', 8, 8]);
});

// --- how he is drawn ---
const c = getChar('asinello'), K = c.stats.h / 200;
function drawn(moveId) { // his pose on every tick of a move, as he stands on the floor
  const s = place(newFight({ chars: ['asinello', 'babbo'] }), 300, 700), [f] = s.fighters, m = c.moves[moveId], motion = createMotion();
  motion.pose(s, f, c); Object.assign(f, { action: 'attack', moveId });
  return Array.from({ length: m.startup + m.active + m.recovery }, (_, i) => {
    s.tick += 1; f.actionTick = i;
    if (m.advance && i >= m.startup && i < m.startup + m.active) f.x += m.advance;
    const pose = motion.pose(s, f, c);
    return { pose, segs: Object.fromEntries(bonesOf(c, pose, K).map((b) => [b.id, b])), active: i >= m.startup && i < m.startup + m.active };
  });
}
test('Doppio Calcio: he turns his back once, and both hooves are where it hits', () => {
  const frames = drawn('doppio'), { startup, hitbox: h } = c.moves.doppio;
  const turns = frames.map(({ pose }) => !!pose.flip).filter((flip, i, a) => i > 0 && flip !== a[i - 1]);
  assert.deepEqual(turns, [true, false]); assert.ok(!frames[0].pose.flip);
  for (const id of ['footF', 'footB']) {
    const { x2, y2 } = frames[startup].segs[id];
    assert.ok(-x2 > h.x - h.w / 2 && -x2 <= h.x + h.w / 2 && y2 > h.y && y2 < h.y + h.h, `${id} ${-x2} ${y2}`);
  }
});
test('Rotolata: he turns over once, forward, and nothing of him goes into the floor', () => {
  const frames = drawn('rotolata').filter((f) => f.active), girth = girthOf(c, frames[0].pose, K);
  const turned = frames.map(({ pose }) => frames[0].pose.angles.torso - pose.angles.torso);
  for (let i = 1; i < turned.length; i++) assert.ok(turned[i] > turned[i - 1], `${turned}`);
  assert.ok(Math.abs(turned.at(-1) - (360 * (frames.length - 1)) / frames.length) < 1e-6, `${turned}`);
  for (const [i, { segs }] of frames.entries()) {
    if (i === 0) continue; // the first is the pose itself, on its feet
    for (const [id, s] of Object.entries(segs)) if (!id.startsWith('foot')) assert.ok(Math.min(s.y1, s.y2) >= girth[id] - 1, `tick ${i} ${id}: ${Math.min(s.y1, s.y2)}`);
  }
});
test('Ih-Oh!: his legs run, each in front of the other in turn', () => {
  const ahead = drawn('ihoh').filter((f) => f.active).map(({ segs }) => Math.sign(segs.footF.x2 - segs.footB.x2));
  assert.ok(ahead.filter((v, i) => i > 0 && v !== ahead[i - 1]).length >= 2, `${ahead}`);
});
test('the bray is seen: once, from his mouth, on the side he faces', () => {
  for (const [bits, chars, x0, x1] of [[[IN.SPECIAL, 0], ['asinello', 'babbo'], 300, 700], [[0, IN.SPECIAL], ['babbo', 'asinello'], 300, 700]]) {
    const fx = createEffects(), s = facing(chars, x0, x1); fx.watch(s);
    tap(s, ...bits); fx.watch(s); assert.equal(fx.count('bray'), 0);
    let most = 0;
    for (let i = 0; i < 20; i++) { run(s, 1); fx.watch(s); fx.watch(s); most = Math.max(most, fx.count('bray')); }
    assert.equal(most, 1);
    for (let i = 0; i < 30; i++) { run(s, 1); fx.watch(s); }
    assert.equal(fx.count('bray'), 0);
  }
});
test('the computer uses everything he has', () => {
  const started = new Set();
  for (let seed = 1; seed <= 5; seed++) for (const chars of [['asinello', 'babbo'], ['babbo', 'asinello']]) {
    simulateMatch({ chars, seed, watch: (s) => started.add(s.fighters[chars.indexOf('asinello')].moveId) });
  }
  for (const id of ['raglio', 'rotolata', 'impennata', 'doppio', 'ihoh']) assert.ok(started.has(id), id);
});
