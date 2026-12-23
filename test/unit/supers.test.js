import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { getMove } from '../../src/sim/moves.js';
import { createSupers } from '../../src/render/supers.js';
import { createMotion } from '../../src/render/motion.js';
import { castOf } from '../../src/render/figures/cast.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that writes down what it is asked: the calls, and what is set.
function paper() {
  const said = [], grad = { addColorStop() {} };
  const ctx = new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? grad : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said, all: (k) => said.filter(([name]) => name === k).map(([, ...a]) => a) };
}
let sheets = 0; // the canvases made for the pictures
globalThis.document = { createElement: () => { sheets += 1; return { getContext: () => paper().ctx }; } };
// The paintings: which were asked for, in that order; `come`: they are here.
const asked = []; let come = true;
globalThis.Image = class { get naturalWidth() { return come ? 1 : 0; } set src(url) { asked.push(url); } };
const files = () => asked.map((url) => url.replace(/^.*\/(?=assets\/)/, ''));

const VIEW = { scale: 0.5, offX: 10, offY: 20 }, near = (v) => Math.round(v * 1e6) / 1e6;
const deer = (x) => x.drawn.filter((d) => d.col < 2); // of what a Tormenta draws: the team, without the red nose of its first
const known = new Map(), sheetOf = (img) => known.get(img) ?? known.set(img, known.size).size - 1; // which sheet a picture is of: a number for each, in the order they are first seen
// The first one does his super, from the tick the button is pressed to the end of the move. At each tick: `t` from when its box opens, what the canvas was asked,
// and the pictures put on it: where the middle of each is, ahead of him, how high its foot is over the floor, and which one of its sheet.
function watch(chars, at = [380, 580], second = 0, bare = false, solid = () => false) { // `bare`: he is not among who is drawn; `solid`: the bodies are in 3D
  const s = place(newFight({ chars }), ...at), supers = createSupers({ solid }), motion = createMotion(); s.fighters[second].meter = RULES.METER_MAX;
  step(s, [0, 0]); // they turn to each other
  const seen = [];
  for (let i = 0; i < 200; i++) {
    step(s, second ? [0, i ? 0 : IN.SUPER] : [i ? 0 : IN.SUPER, 0]);
    const cast = castOf(s, s.fighters, s.fighters.map((x) => motion.pose(s, x, getChar(x.charId), { win: false }))), { x2, y2 } = cast[second].bones.find((b) => b.id === 'armF_l'); // as the renderer makes it
    const f = s.fighters[second], p = paper(), made = sheets; for (const e of s.events) supers.note(e, s); supers.draw(p.ctx, VIEW, s, bare ? [] : cast);
    if (i && f.action !== 'attack') break;
    const move = getMove(f);
    seen.push({
      t: f.actionTick - move.startup - s.freeze, hand: [x2, y2], freeze: s.freeze, stop: s.hitstop, hit: s.events.some((e) => e.type === 'hit'), x: f.x, facing: f.facing, calls: p.said.length, made: sheets - made,
      frame: p.all('transform')[0], rects: p.all('fillRect'), said: p.said, drawn: p.all('drawImage').filter((a) => a.length === 9).map(([img, sx, sy, sw, sh, dx, dy, dw, dh]) => ({ sheet: sheetOf(img), x: near(dx + dw / 2), up: near(-dy - dh), col: Math.round(sx / sw), row: Math.round(sy / sh), wide: dw })),
    });
  }
  return seen;
}

test('the paintings are asked for with the fighter whose super is made of them, at the first tick of a match, once; they are in the repository', () => {
  const s = place(newFight({ chars: ['madonna', 'bue'] }), 380, 580), p = paper(), supers = createSupers();
  supers.draw(p.ctx, VIEW, createMatch({ chars: ['madonna', 'bue'] }), []); assert.deepEqual(files(), [], 'it stands behind a page'); supers.draw(p.ctx, VIEW, s, []);
  assert.deepEqual(files(), ['assets/supers/coil.webp', 'assets/supers/apple.webp', 'assets/supers/clods.webp']);
  assert.equal(p.said.length, 0, 'and nothing is drawn');
  for (let i = 0; i < 3; i++) { step(s, [0, 0]); supers.draw(p.ctx, VIEW, s, []); createSupers().draw(p.ctx, VIEW, s, []); }
  assert.equal(asked.length, 3, 'not again, nor by another fight');
  for (const f of files()) assert.ok(fs.statSync(f).size < 45_000, `${f}: ${fs.statSync(f).size} bytes`);
});

test('the coils are of the skin she has: in a match in 3D those of her model are asked for and drawn, else the painted ones, and never both', () => {
  const s = place(newFight({ chars: ['madonna', 'babbo'] }), 380, 580); let solid = true; const supers = createSupers({ solid: () => solid }), from = asked.length;
  for (let i = 0; i < 3; i++) supers.draw(paper().ctx, VIEW, s, []);
  assert.deepEqual(files().slice(from), ['assets/supers/coil-3d.webp', 'assets/supers/deer.webp'], 'the apple and the painted coil are here since the match before');
  const { size } = fs.statSync('assets/supers/coil-3d.webp'); assert.ok(size < 45_000, `${size} bytes`);
  const drawn = (way) => { const open = watch(['madonna', 'babbo'], [380, 560], 0, false, () => way).find((x) => x.t === 0); return open.drawn.filter((d) => d.wide === 88); };
  const [model, paint] = [drawn(true), drawn(false)], places = (all) => all.map(({ x, up, col, row }) => [x, up, col, row]);
  assert.equal(model.length, 5); assert.deepEqual(places(model), places(paint), 'where the painted ones are'); assert.equal(new Set([...model, ...paint].map((d) => d.sheet)).size, 2); assert.notEqual(model[0].sheet, paint[0].sheet);
  solid = false; const { length } = asked; supers.draw(paper().ctx, VIEW, s, []); assert.equal(asked.length, length, 'the chip is taken away: the painted one, which is here');
});

test('a painting that has not come is not drawn, and the rest of the super is', () => {
  come = false; const late = watch(['babbo', 'gesu']).find((x) => x.t === 0); come = true;
  assert.equal(late.drawn.length, 0); assert.equal(late.rects.length, 12, 'the snow');
  assert.equal(watch(['babbo', 'gesu']).find((x) => x.t === 0).drawn.length, 6);
});

test('nothing is drawn when nobody does a super', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 380, 580), p = paper(), supers = createSupers();
  for (let i = 0; i < 30; i++) { step(s, [i ? 0 : IN.HEAVY, 0]); for (const e of s.events) supers.note(e, s); supers.draw(p.ctx, VIEW, s, []); }
  assert.equal(p.said.length, 0);
});

test('Tormenta di Renne: the team is all over the box at the tick it opens, the red nose in front', () => {
  const seen = watch(['babbo', 'gesu']), open = seen.find((x) => x.t === 0);
  assert.ok(open.hit, 'he is hit at that tick'); assert.equal(open.drawn.length, 6); assert.equal(deer(open).length, 5);
  assert.deepEqual(deer(open).map((d) => d.x).sort((a, b) => a - b), [60, 134, 260, 334, 460], 'the box is from 0 to 500 ahead');
  assert.ok(deer(open).every((d) => d.up >= 0 && d.up < 100 && d.wide === 204), 'on the floor, or about to be');
  const first = deer(open).find((d) => d.x === 460), nose = open.drawn.filter((d) => d.col === 2); assert.equal(nose.length, 1); assert.equal(open.drawn[open.drawn.indexOf(first) + 1], nose[0], 'over it');
  assert.deepEqual([near(nose[0].x - first.x), near(nose[0].up - first.up)], [[179.4, 101.6], [175.1, 95.6]][first.col].map((v, i) => near(v - [102, 92][i])), 'on its nose, where the painting has it');
  assert.deepEqual(open.frame, [0.5, 0, 0, 0.5, 10 + open.x * 0.5, 20 + STAGE.FLOOR_Y * 0.5], 'in units from the floor under him');
});

test('Tormenta di Renne: it comes down from the sky in 12 ticks, the first of them while the game still stands for the name', () => {
  const seen = watch(['babbo', 'gesu']), first = seen.findIndex((x) => x.calls > 0);
  assert.equal(seen[first].t, -12); assert.equal(seen[first].freeze, 6); assert.ok(seen.slice(0, first).every((x) => x.calls === 0));
  assert.ok(deer(seen[first]).every((d) => d.up > 350), 'from over the picture');
  for (let i = first + 1; seen[i].t < 0; i++) assert.ok(deer(seen[i]).every((d, j) => d.x - deer(seen[i - 1])[j].x === 26 && d.up - deer(seen[i - 1])[j].up === -30), `tick ${seen[i].t}`);
  const gallop = seen.filter((x) => x.calls > 0 && x.stop === 0).map((x) => deer(x).map((d) => d.col)); // the picture of each, in the order they are drawn: 3, 1, 4, 0, 2 of the team
  assert.deepEqual(gallop.slice(0, 7).map((cols) => cols[3]), [0, 0, 0, 1, 1, 1, 0], 'a picture for three ticks, then the other'); assert.ok(gallop.every((cols) => new Set(cols).size === 2), 'never all on the same one');
  assert.equal(seen.filter((x) => x.calls > 0).at(-1).t, 25, 'and is gone 26 ticks after'); assert.ok(seen.at(-1).calls === 0);
});

test('Tormenta di Renne: the blow stops the team with the bodies, and the snow goes on', () => {
  const still = watch(['babbo', 'gesu']).filter((x) => x.stop > 0);
  assert.equal(still.length, 14);
  for (const x of still) assert.deepEqual(x.drawn, still[0].drawn);
  assert.notDeepEqual(still[1].rects, still[0].rects); assert.equal(still[0].rects.length, 12);
});

test('Tormenta di Renne: from the other side it is the same, mirrored', () => {
  const left = watch(['gesu', 'babbo'], [380, 580], 1).find((x) => x.t === 0), right = watch(['babbo', 'gesu']).find((x) => x.t === 0);
  assert.equal(left.facing, -1); assert.deepEqual(left.frame, [-0.5, 0, 0, 0.5, 10 + 580 * 0.5, 20 + STAGE.FLOOR_Y * 0.5]);
  assert.deepEqual(left.drawn, right.drawn);
});

test('Cacciata dal Tempio: the whip is in the hand he has over his head; when the box opens it is down before him, its end in the box, and cracks; the table and the first coins are in the air', () => {
  const seen = watch(['gesu', 'babbo'], [380, 560]), open = seen.find((x) => x.t === 0), cord = open.said.find(([k]) => k === 'quadraticCurveTo'), [hx, hy] = open.hand;
  assert.ok(open.hit); assert.ok(Math.abs(hx) < 20 && hy > 190, `the hand that holds a tool, in this frame: ${open.hand}`);
  for (const x of seen.filter((x) => x.said.some(([k]) => k === 'moveTo'))) assert.deepEqual(x.said.find(([k]) => k === 'moveTo').slice(1), [x.hand[0], -x.hand[1]], `tick ${x.t}: it begins in his hand`);
  const end = [hx + 110 * Math.cos(0.75), hy - 110 * Math.sin(0.75)]; assert.deepEqual(cord.slice(3).map(near), [end[0], -end[1]].map(near), 'its end: 110 units from his hand');
  assert.ok(end[0] > 5 && end[0] < 115 && end[1] > 60 && end[1] < 190, `in his box: ${end}`);
  assert.deepEqual(open.drawn.filter((d) => d.col === 2).map((d) => [d.x, near(d.up + d.wide / 2)]), [end.map(near)], 'the crack, on its end');
  const left = watch(['babbo', 'gesu'], [380, 560], 1).find((x) => x.t === 0); assert.equal(left.facing, -1); assert.deepEqual(left.said.find(([k]) => k === 'moveTo'), open.said.find(([k]) => k === 'moveTo'), 'from the other side, the same');
  const none = watch(['gesu', 'babbo'], [380, 560], 0, true).find((x) => x.t === 0); assert.ok(!none.said.some(([k]) => k === 'moveTo') && none.said.some(([k]) => k === 'rotate'), 'no hand, no whip: the table flies all the same');
  assert.equal(open.drawn.filter((d) => d.col < 2).length, 2, 'coins');
  const table = open.said.find(([k]) => k === 'translate'); assert.ok(table[1] > 70 && -table[2] > 60, `the table: ${table}`);
  assert.equal(seen.find((x) => x.calls > 0).t, -5, 'the table goes up as soon as the game moves again');
  const lashes = seen.filter((x) => x.stop === 0 && x.drawn.some((d) => d.col === 2)).map((x) => x.t); assert.deepEqual(lashes, [0, 1, 8, 9, 10, 17, 18, 19], 'three lashes');
});

test('Bottega: the tools come down on the box, the first on the floor when it opens, and stay in it', () => {
  const seen = watch(['giuseppe', 'babbo'], [380, 560]), open = seen.find((x) => x.t === 0), middle = (d) => near(d.up + 32.2); // a tool is in a picture 64.4 units high
  assert.ok(open.hit); assert.equal(open.drawn.length, 9); assert.ok(open.drawn.every((d) => d.x >= 25 && d.x <= 175), 'the box is from 25 to 175 ahead of him');
  assert.equal(middle(open.drawn[0]), 18.2, 'in the floor'); assert.equal(open.drawn.filter((d) => middle(d) < 200).length, 5, 'and four over the head of who is in the box, 200 high');
  const before = seen[seen.indexOf(open) - 1]; assert.deepEqual(open.drawn.slice(1, 8).map((d, i) => before.drawn[i + 1].up - d.up), Array(7).fill(28), 'they fall');
  assert.deepEqual(open.drawn.map((d) => d.row), [0, 1, 2, 3, 0, 1, 2, 3, 0], 'hammer, saw, plane, nail');
  const last = seen.filter((x) => x.calls > 0).at(-1); assert.equal(last.t, 27); assert.ok(last.drawn.every((d) => middle(d) === 18.2)); assert.equal(seen.find((x) => x.calls > 0).t, -12);
  assert.equal(seen.find((x) => x.t === 2).rects.length, 4, 'shavings where one has just got to the floor');
});

test('Ih-Oh: the bray goes before him and does not stop for the blow, the dust stays where he was', () => {
  const seen = watch(['asinello', 'babbo'], [380, 560]), still = seen.filter((x) => x.stop > 0), puff = still[0].drawn[0].sheet;
  const waves = (x) => x.drawn.filter((d) => d.sheet !== puff), dust = (x) => x.drawn.filter((d) => d.sheet === puff && d.wide !== 0.9 * 64); // the two that whirl at his hooves are all of one size
  assert.equal(waves(still[0]).length, 3); assert.ok(waves(still[0]).every((d) => d.x >= 30 && d.x <= 140), 'his box is from 10 to 130 ahead');
  assert.equal(still[0].drawn.length - waves(still[0]).length - dust(still[0]).length, 2, 'the whirl');
  assert.notDeepEqual(waves(still[1]), waves(still[0]), 'it goes on');
  const run = seen.find((x) => x.t === 6 && x.stop === 0), behind = dust(run).map((d) => d.x);
  assert.equal(behind.length, 4, 'a puff every two ticks'); assert.equal(behind.at(-1), -24, 'the last at his heels');
  assert.deepEqual(behind, [...behind].sort((a, b) => a - b), 'the older ones farther behind'); assert.ok(behind[0] <= -24 - 6 * 10, 'he does 10 units a tick');
  const after = seen.find((x) => x.t === 30); assert.equal(waves(after).length, 0, 'he brays as long as he runs'); assert.ok(dust(after).length > 0, 'the dust hangs');
  assert.equal(seen.filter((x) => x.calls > 0).at(-1).t, 33);
});

test('Aratura: the furrow is open from where he began to where he got to, with its heaps where they were; also when a wall stops him and he is pushed back', () => {
  for (const at of [[380, 560], [1300, 1450]]) {
    const seen = watch(['bue', 'babbo'], at), run = seen.filter((x) => x.calls > 0), heaps = (x) => x.drawn.filter((d) => d.wide === 48).map((d) => d.x + x.x);
    assert.equal(run[0].t, 0); assert.equal(run.at(-1).t, 59, 'as long as the move');
    let end = at[0]; // the farthest he has been
    for (const x of run) {
      end = Math.max(end, x.x); assert.deepEqual(x.rects[0], [at[0] - x.x, 4, end + 20 - at[0], 10], `tick ${x.t}`);
      assert.deepEqual(heaps(x), Array.from({ length: Math.ceil((end - at[0] - 8) / 36) }, (_, i) => at[0] + 18 + 36 * i), `tick ${x.t}`);
    }
    const far = end - at[0], last = run.at(-1).x; assert.ok(at[0] > 1000 ? far < 250 : far > 300, `he has gone ${far}, of the 360 of his ticks`);
    if (at[0] > 1000) assert.ok(last < end - 50, `the body that came down at the wall has pushed him back: ${last}, from ${end}`); else assert.equal(last, end);
  }
});

test('Aratura: the clods fly up and back from his hooves and come down, eight at most', () => {
  const seen = watch(['bue', 'babbo'], [380, 560]), clods = (x) => x.drawn.filter((d) => d.wide === 24 * 1.4);
  assert.ok(seen.every((x) => clods(x).length <= 8 && clods(x).every((d) => d.up >= 0)));
  const one = seen.filter((x) => x.stop === 0 && x.t >= 0 && x.t < 12).map((x) => clods(x)[0]); // the first of them, born as the box opens
  assert.equal(one.length, 12); assert.deepEqual([one[0].x, one[0].up], [24, 0]); assert.ok(one.every((d, i) => !i || d.x < one[i - 1].x), 'back');
  assert.ok(one[6].up > 20 && one[11].up < one[6].up, 'up and down');
  assert.equal(clods(seen.find((x) => x.t === 45)).length, 0, 'none when he has stopped');
});

test('Peccato: the five coils are closed on the box when it opens, and the apple is bitten only if it hits', () => {
  const seen = watch(['madonna', 'babbo'], [380, 560]), open = seen.find((x) => x.t === 0), coils = (x) => x.drawn.filter((d) => d.sheet === open.drawn[0].sheet), apple = (x) => x.drawn.find((d) => d.x === 125 && d.wide === 74);
  assert.ok(open.hit); assert.deepEqual(coils(open).map((d) => [d.x, d.wide]), [[40, 88], [78, 88], [116, 88], [154, 88], [192, 88]], 'her box is from 20 to 230 ahead');
  assert.deepEqual(seen.filter((x) => x.t < 0 && x.calls > 0).map((x) => coils(x).length), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5], 'one after the other');
  assert.deepEqual(seen.filter((x) => x.t < 0 && x.calls > 0).map((x) => [apple(x).up, apple(x).col]), Array.from({ length: 10 }, (_, i) => [118 + 26 * (10 - i), 0]), 'it comes down whole');
  assert.equal(apple(open).col, 1, 'bitten'); assert.equal(open.drawn.length, 5 + 1 + 6, 'and the venom goes up');
  const still = seen.filter((x) => x.stop > 0); assert.equal(still.length, 16); assert.notDeepEqual(still[1].drawn.slice(6), still[0].drawn.slice(6), 'also in the stop');
  const missed = watch(['madonna', 'babbo'], [300, 1000]).filter((x) => x.calls > 0);
  assert.ok(missed.every((x) => !x.hit && apple(x).col === 0 && x.drawn.length <= 6), 'nobody has bitten'); assert.equal(missed.at(-1).t, 25);
});

test('a super costs no more than 40 calls a tick, and its pictures are made once', () => {
  for (const chars of [['babbo', 'gesu'], ['gesu', 'babbo'], ['giuseppe', 'babbo'], ['asinello', 'babbo'], ['bue', 'babbo'], ['madonna', 'babbo']]) {
    const seen = watch(chars), again = watch(chars);
    assert.ok(seen.some((x) => x.calls > 0), chars[0]);
    for (const x of seen) assert.ok(x.calls <= 40, `${chars[0]}, tick ${x.t}: ${x.calls}`);
    assert.ok(again.every((x) => x.made === 0), `${chars[0]}: nothing is made the second time`);
  }
});
