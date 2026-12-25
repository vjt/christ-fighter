import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ATLAS } from '../../src/data/atlas/index.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { lightOn } from '../../src/render/figures/cutout.js';
import { pieceMatrix } from '../../src/render/props.js';
import { turnedWidth } from '../../src/render/skin-cutout.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const apply = ([a, b, c, d, e, f], x, y) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
const frameOf = (facing, k = 1.5) => ({ k, facing, P: (lx, ly) => ({ sx: 300 + facing * lx * k, sy: 400 - ly * k }) });
const piece = { x: 0, y: 0, w: 120, h: 40, ax: 20, ay: 18, len: 80 };

for (const facing of [1, -1]) {
  test(`a piece starts and ends on its bone, facing ${facing}`, () => {
    for (const seg of [{ x1: 0, y1: 100, x2: 30, y2: 140 }, { x1: 5, y1: 60, x2: -20, y2: 10 }]) {
      const fr = frameOf(facing), m = pieceMatrix(piece, seg, fr, 0.4);
      const s = apply(m, piece.ax, piece.ay), e = apply(m, piece.ax + piece.len, piece.ay);
      const S = fr.P(seg.x1, seg.y1), E = fr.P(seg.x2, seg.y2);
      near(s.x, S.sx); near(s.y, S.sy); near(e.x, E.sx); near(e.y, E.sy);
    }
  });
  test(`the width depends on the fighter, not on the length of the bone, facing ${facing}`, () => {
    const fr = frameOf(facing);
    for (const len of [20, 70]) {
      const m = pieceMatrix(piece, { x1: 0, y1: 0, x2: len, y2: 0 }, fr, 0.4);
      const s = apply(m, piece.ax, piece.ay), up = apply(m, piece.ax, piece.ay - 10);
      near(up.x, s.x); near(s.y - up.y, 10 * 0.4 * fr.k); // the upper side stays up when mirrored
    }
  });
}

test('a piece of the tail that runs away from the camera is short between its joints only: its ends stay round', () => {
  for (const facing of [1, -1]) for (const n of [80 * 0.4, 12, 0.5]) { // as long as it is, and shorter
    const fr = frameOf(facing), m = pieceMatrix(piece, { x1: 10, y1: 50, x2: 10 + n * 0.6, y2: 50 + n * 0.8, z: 20 }, fr, 0.4);
    const l = apply(m, 0, piece.ay), r = apply(m, piece.w, piece.ay), S = fr.P(10, 50);
    near(Math.hypot(r.x - l.x, r.y - l.y), ((piece.w - piece.len) * 0.4 + n) * fr.k);
    near(Math.hypot(S.sx - l.x, S.sy - l.y), piece.ax * 0.4 * fr.k);
  }
});
test('a turned torso is narrower, never less than its depth', () => {
  near(turnedWidth(1, 0.6), 1); near(turnedWidth(0, 0.6), 0.6);
  assert.ok(turnedWidth(0.5, 0.6) > 0.6 && turnedWidth(0.5, 0.6) < 1);
  near(turnedWidth(-0.5, 0.6), turnedWidth(0.5, 0.6));
});

for (const facing of [1, -1]) {
  test(`the lantern lights the side of a piece that faces it, facing ${facing}`, () => {
    const up = { x1: 0, y1: 0, x2: 0, y2: 80 }, of = (seg) => pieceMatrix(piece, seg, frameOf(facing), 0.4);
    const share = (m, lx, ly) => { const a = [0, 0, 0, 0]; for (const { side, alpha } of lightOn(m, lx, ly, 0)) a[side] += alpha; return a; };
    const over = share(of(up), 0, -100); // the bone points at the lantern: only its end is lit
    near(over[0], 1); near(over[2] + over[3], 0);
    const m = of(up), right = share(m, 100, 0), left = share(m, -100, 0);
    near(right[0] + right[1], 0, 1e-9); near(right[2] + right[3], 1); near(right[2], left[3]); near(right[3], left[2]);
    // the lit side is the one on the right of the screen: +y of the picture goes there if m[2] > 0
    assert.equal(right[2] > 0.5, m[2] > 0);
  });
}
test('the light fades with the distance', () => {
  const m = pieceMatrix(piece, { x1: 0, y1: 0, x2: 0, y2: 80 }, frameOf(1), 0.4), at = (far) => lightOn(m, 100, 0, far)[1].alpha;
  assert.ok(at(100) > at(300) && at(300) > at(800) && at(800) > 0);
});

test('every fighter the player can meet is painted', () => { for (const id of ROSTER_ORDER) assert.ok(ATLAS[id], id); });

for (const [id, at] of Object.entries(ATLAS)) {
  test(`atlas of ${id}: one piece per bone, inside the picture, picture small enough`, () => {
    assert.ok(ROSTER[id]);
    assert.ok(at.unit > 0 && at.depth > 0 && at.depth <= 1);
    assert.deepEqual(Object.keys(at.pieces).sort(), rigOf(ROSTER[id]).bones.map((b) => b.id).sort());
    for (const q of Object.values(at.loose)) assert.ok(at.pieces[q.on] && q.limit >= 0 && q.period > 0 && q.damping > 0); // a limit of 0: it comes off, and does not swing
    for (const [bone, q] of Object.entries({ ...at.pieces, ...at.loose })) {
      assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.w <= at.w && q.y + q.h <= at.h, `${bone} outside`);
      assert.ok(q.len > 0 && q.ax >= 0 && q.ax + q.len <= q.w && q.ay >= 0 && q.ay <= q.h, `${bone} joints outside`);
    }
    assert.ok(at.light.step >= at.h, 'the four sides overlap');
    assert.ok([at.image, at.light.image, at.face].reduce((sum, f) => sum + fs.statSync(f).size, 0) <= 230 * 1024, 'over 230 KB');
  });
}
