import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout, hitTest, VIEWPORTS } from '../../src/input/touch-layout.js';
import { BANNER } from '../../src/render/hud.js';
import { drawTouchOverlay, shownOf } from '../../src/render/touch-overlay.js';
import { computeView } from '../../src/render/view.js';

const name = (v) => `${v.w}x${v.h}`;
const discs = (L) => [L.buttons.light, L.buttons.heavy, L.buttons.lowLight, L.buttons.lowHeavy];
const rectsIntersect = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const dist = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
function gapDiscRect(d, q) {
  const nx = Math.max(q.x, Math.min(d.cx, q.x + q.w));
  const ny = Math.max(q.y, Math.min(d.cy, q.y + q.h));
  return Math.hypot(d.cx - nx, d.cy - ny) - d.r;
}

for (const v of VIEWPORTS) {
  const L = computeLayout(v);

  test(`P1 ${name(v)}: targets at least 64 px, pill at least 44 high`, () => {
    assert.ok(L.D >= 64);
    for (const d of discs(L)) assert.ok(d.r * 2 >= 64 - 1, `diameter ${d.r * 2}`);
    assert.ok(L.buttons.super.h >= 44);
  });

  test(`P1 ${name}: round buttons inside the safe area below the HUD`, () => {
    for (const d of discs(L)) {
      assert.ok(d.cx - d.r >= L.left && d.cx + d.r <= L.right, 'horizontal');
      assert.ok(d.cy - d.r >= L.hud && d.cy + d.r <= L.bottom, 'vertical');
    }
  });

  test(`P1 ${name}: gaps of at least 8 px`, () => {
    const ds = discs(L);
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) assert.ok(dist(ds[i], ds[j]) - ds[i].r - ds[j].r >= 8, `disc ${i}-${j}`);
      assert.ok(gapDiscRect(ds[i], L.buttons.super) >= 8, `disc ${i}-pill`);
    }
  });

  test(`P2 ${name}: zones, buttons and the pause square do not collide`, () => {
    assert.equal(rectsIntersect(L.stick.zone, L.swipeZone), false);
    const sw = L.swipeZone;
    for (const d of discs(L)) assert.ok(d.cx - d.r >= sw.x && d.cx + d.r <= sw.x + sw.w);
    const p = L.buttons.super;
    assert.ok(p.x >= sw.x && p.x + p.w <= sw.x + sw.w);
    assert.equal(rectsIntersect(L.pause, p), false);
    for (const d of discs(L)) assert.ok(gapDiscRect(d, L.pause) > 0);
    assert.equal(rectsIntersect(L.pause, L.stick.zone), false);
    assert.equal(rectsIntersect(L.pause, L.swipeZone), false);
  });

  test(`P2 ${name}: the stick zone is at least 2.6 R wide and high`, () => {
    assert.ok(L.stick.zone.w >= 2.6 * L.R, `w ${L.stick.zone.w}`);
    assert.ok(L.stick.zone.h >= 2.6 * L.R, `h ${L.stick.zone.h}`);
  });

  test(`${name}: the four discs make a square, high row above the low one`, () => {
    const b = L.buttons;
    assert.equal(b.light.cx, b.lowLight.cx); assert.equal(b.heavy.cx, b.lowHeavy.cx);
    assert.equal(b.light.cy, b.heavy.cy); assert.equal(b.lowLight.cy, b.lowHeavy.cy);
    assert.ok(b.light.cy < b.lowLight.cy); assert.ok(b.light.cx < b.heavy.cx);
  });

  test(`${name}: the fixed stick ring sits inside its zone and clear of the buttons`, () => {
    const c = L.stick.center, z = L.stick.zone, R = L.stick.radius;
    assert.ok(c.cx - R >= z.x && c.cx + R <= z.x + z.w, 'horizontal');
    assert.ok(c.cy - R >= z.y && c.cy + R <= z.y + z.h, 'vertical');
    for (const d of discs(L)) assert.ok(dist(c, d) - R - d.r >= 8, 'gap to a button');
  });

  test(`${name(v)}: a thumb on the very edge of the glass takes the stick, and a swipe starts there`, () => {
    const c = L.stick.center;
    assert.equal(hitTest(L, 0, c.cy), 'stick'); assert.equal(hitTest(L, c.cx, v.h - 1), 'stick');
    assert.equal(hitTest(L, v.w - 1, L.hud), 'swipe'); assert.equal(hitTest(L, L.swipeZone.x + 1, v.h - 1), 'swipe');
  });

  test(`P2 ${name(v)}: the pause is drawn where it is touched, and clear of the words of the match`, () => {
    const filled = [], q = L.pause, view = computeView(v.w, v.h);
    const ctx = new Proxy({ fillRect: (...a) => filled.push(a) }, { get: (t, k) => t[k] ?? (() => {}), set: () => true });
    drawTouchOverlay(ctx, L, view);
    assert.equal(filled.length, 2, 'two bars');
    for (const [x, y, w, h] of filled) assert.ok(x >= q.x && x + w <= q.x + q.w && y >= q.y && y + h <= q.y + q.h, `${x},${y}`);
    assert.ok(q.w >= 44 && q.h >= 44);
    assert.ok(q.y + q.h <= view.offY + (BANNER.y - BANNER.px / 2) * view.scale, 'over FINISCILO!');
  });

  test(`${name}: hitTest`, () => {
    const b = L.buttons;
    assert.equal(hitTest(L, b.light.cx, b.light.cy), 'light');
    assert.equal(hitTest(L, b.heavy.cx, b.heavy.cy), 'heavy');
    assert.equal(hitTest(L, b.lowLight.cx, b.lowLight.cy), 'lowLight');
    assert.equal(hitTest(L, b.lowHeavy.cx, b.lowHeavy.cy), 'lowHeavy');
    assert.equal(hitTest(L, b.super.x + b.super.w / 2, b.super.y + b.super.h / 2), 'super');
    assert.equal(hitTest(L, L.pause.x + 22, L.pause.y + 22), 'pause');
    assert.equal(hitTest(L, L.stick.zone.x + 10, L.stick.zone.y + 10), 'stick');
    assert.equal(hitTest(L, L.swipeZone.x + 2, L.swipeZone.y + 2), 'swipe');
    assert.equal(hitTest(L, L.stick.zone.x + 10, L.hud - 5), null);
  });
}

test('in the last picture of a finisher the stick and the buttons go, and stay away until the next match; the pause is there', () => {
  const at = (phase, phaseTicks, fatality) => shownOf({ phase, phaseTicks, result: fatality === undefined ? null : { fatality } });
  for (const [why, ...how] of [['a fight', 'fight', 300], ['the three beats', 'finish', 100], ['a beat was missed', 'finishFail', 30], ['a match without a finisher', 'matchEnd', 60, null]]) assert.equal(at(...how), 1, why);
  assert.equal(at('fatality', 0), 1); assert.ok(at('fatality', 6) > 0 && at('fatality', 6) < 1); assert.equal(at('fatality', 12), 0); assert.equal(at('fatality', 149), 0); assert.equal(at('matchEnd', 0, 'pacco_regalo'), 0);
  const L = computeLayout(VIEWPORTS[0]), draw = (shown) => { // what is drawn, each with how much of it is there
    const said = [], own = { globalAlpha: 1 }, ctx = new Proxy(own, { get: (t, k) => t[k] ?? (() => { said.push([k, own.globalAlpha]); }) });
    drawTouchOverlay(ctx, L, null, { superReady: true, shown }); return { bars: said.filter(([k]) => k === 'fillRect'), rest: said.filter(([k]) => ['fill', 'stroke', 'fillText'].includes(k)) };
  };
  const whole = draw(1), half = draw(0.5), none = draw(0);
  for (const { bars } of [whole, half, none]) assert.deepEqual(bars, [['fillRect', 1], ['fillRect', 1]]);
  assert.ok(whole.rest.length > 10 && whole.rest.every(([, a]) => a === 1)); assert.deepEqual(half.rest.map(([k]) => k), whole.rest.map(([k]) => k)); assert.ok(half.rest.every(([, a]) => a === 0.5)); assert.deepEqual(none.rest, []);
});

test('how a special is done, over the fight: only for who is told so, with the stage seen through it, and gone with the controls', () => {
  const L = computeLayout(VIEWPORTS[0]), draw = (how) => { const said = [], own = { globalAlpha: 1 }, ctx = new Proxy(own, { get: (t, k) => t[k] ?? (() => { said.push([k, own.globalAlpha]); }) }); own.save = () => { own.kept = [...(own.kept ?? []), own.globalAlpha]; }; own.restore = () => { own.globalAlpha = own.kept.pop(); }; drawTouchOverlay(ctx, L, null, how); return said; };
  const without = draw({}), told = draw({ hint: true }), faint = told.filter(([, a]) => a !== 1); assert.ok(faint.length > 10 && faint.every(([k, a]) => a === (/^(setLineDash|strokeRect)$/.test(k) ? 0.3 : 0.7))); assert.deepEqual(told.filter(([, a]) => a === 1), without);
  assert.deepEqual([...new Set(draw({ hint: true, shown: 0.5 }).filter(([k]) => /^(stroke|strokeRect|fillText)$/.test(k)).map(([, a]) => a))].sort(), [0.15, 0.35, 0.5, 1], 'the pause is there as it was'); assert.deepEqual(draw({ hint: true, shown: 0 }), draw({ shown: 0 }));
});
