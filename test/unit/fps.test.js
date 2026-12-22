import test from 'node:test';
import assert from 'node:assert/strict';
import { createFps } from '../../src/app/fps.js';
import { createComboTracker, drawFps, drawHud, fpsBox } from '../../src/render/hud.js';
import { computeView } from '../../src/render/view.js';
import { computeLayout, VIEWPORTS } from '../../src/input/touch-layout.js';
import { boot, recorder } from '../helpers/dom.js';
import { newFight, run } from '../helpers/sim.js';

// `n` frames of `ms`, from where the clock is.
const clock = (m) => { let t = 1000; return { run(n, ms, running = true) { for (let i = 0; i < n; i++) { t += ms; m.frame(t, running); } }, away(ms) { t += ms; } }; };

test('the frames of the last second, the mean and the worst second of the fight', () => {
  const m = createFps(), c = clock(m);
  c.run(30, 1000 / 60); assert.equal(m.now, null); assert.equal(m.fight, null, 'nothing is said before a second has passed');
  c.run(300, 1000 / 60); assert.equal(m.now, 60); assert.deepEqual(m.fight, { mean: 60, worst: 60 });
  c.run(60, 1000 / 30); assert.equal(m.now, 30); assert.equal(m.fight.worst, 30); assert.ok(m.fight.mean > 49 && m.fight.mean < 53, `${m.fight.mean}`);
  c.run(300, 1000 / 60); assert.equal(m.now, 60); assert.equal(m.fight.worst, 30, 'the worst one stays');
  c.run(1, 700); c.run(60, 1000 / 60); assert.ok(m.fight.worst < 25, `a stop of 700 ms is seen: ${m.fight.worst}`);
});

test('a pause is not a slow second, and another fight begins from nothing', () => {
  const m = createFps(), c = clock(m);
  c.run(90, 1000 / 60);
  c.run(200, 1000 / 60, false); c.away(60000);
  c.run(90, 1000 / 60);
  assert.deepEqual(m.fight, { mean: 60, worst: 60 });
  m.reset(); assert.equal(m.now, null); assert.equal(m.fight, null);
  c.away(5000); c.run(90, 1000 / 40); assert.deepEqual(m.fight, { mean: 40, worst: 40 });
});

// What the HUD paints, as boxes: the bars, the dots of the rounds, the words (each letter as wide as 0.7 of its height).
function painted(log) {
  const out = [], now = {};
  for (const [k, ...a] of log) {
    if (k[0] === '=') { now[k.slice(1)] = a[0]; continue; }
    if (k === 'fillRect' || k === 'strokeRect') out.push({ x: a[0], y: a[1], w: a[2], h: a[3] });
    if (k === 'arc') out.push({ x: a[0] - a[2], y: a[1] - a[2], w: 2 * a[2], h: 2 * a[2] });
    if (k === 'fillText') {
      const px = Number(/([\d.]+)px/.exec(now.font)[1]), w = 0.7 * px * a[0].length;
      out.push({ x: a[1] - (now.textAlign === 'center' ? w / 2 : now.textAlign === 'right' ? w : 0), y: a[2] - (now.textBaseline === 'middle' ? px / 2 : px), w, h: px, text: a[0] });
    }
  }
  return out;
}
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const offDisc = (q, cx, cy, r) => Math.hypot(cx - Math.max(q.x, Math.min(cx, q.x + q.w)), cy - Math.max(q.y, Math.min(cy, q.y + q.h))) >= r;

const NOTCH = 59, ROUND = 56; // of the largest iPhone: how far the notch goes in, and the round of its corners
for (const { w, h, insets } of VIEWPORTS) {
  for (const [side, more] of [['no notch', {}], ['on the left', { l: NOTCH, r: 0 }], ['on the right', { l: 0, r: NOTCH }], ['on both sides', { l: NOTCH, r: NOTCH }]]) {
    test(`${w}x${h}, ${side}: the counter is in the safe area, off the corners, the controls and the HUD`, () => {
      const L = computeLayout({ w, h, insets: { ...insets, ...more } }), view = computeView(w, h), q = fpsBox(view, L);
      assert.ok(q.x >= L.left && q.x + q.w <= L.right && q.y >= L.top && q.y + q.h <= L.bottom, 'in the safe area');
      for (const [x, y] of [[q.x, q.y], [q.x, q.y + q.h]]) { const dx = ROUND - x, dy = Math.max(ROUND - y, ROUND - (h - y)); assert.ok(dx <= 0 || dy <= 0 || Math.hypot(dx, dy) <= ROUND, `cut by a round corner at ${x}, ${y}`); }
      const b = L.buttons, c = L.stick.center;
      for (const d of [b.light, b.heavy, b.lowLight, b.lowHeavy]) assert.ok(offDisc(q, d.cx, d.cy, d.r));
      assert.ok(offDisc(q, c.cx, c.cy, L.stick.radius), 'the stick'); assert.ok(apart(q, b.super) && apart(q, L.pause));
      const s = run(newFight({ chars: ['gesu', 'madonna'] }), 200), log = [], combo = createComboTracker();
      for (const f of s.fighters) { f.status.poison = 100; f.comboHits = 7; }
      drawHud(recorder({}, log), view, s, combo);
      for (const p of painted(log)) assert.ok(apart(q, p), `on ${p.text || 'a bar'}: ${JSON.stringify([q, p])}`);
      const mine = []; drawFps(recorder({}, mine), view, L, 120);
      const [plate, text] = painted(mine); assert.deepEqual(plate, q); assert.equal(text.text, '120 fps'); assert.ok(text.h >= 18, `${text.h} px: too small to read while one plays`);
    });
  }
}

const says = (e) => e.log.filter(([k, s]) => k === 'fillText' && / fps$/.test(s)).map(([, s]) => s);
const line = (e) => e.ui.all().filter((x) => x.className === 'fps').map((x) => x.textContent);
const end = (e) => { Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 0 } }); e.until(() => e.sb.screen !== 'fight'); };

test('with the flag: the number while he plays, the two of the fight on the pause and at its end', async () => {
  const e = await boot({ hash: 'autostart,cpu=off,seed=1,touch,fps' });
  e.log.length = 0; e.frame(1); assert.deepEqual(says(e), ['– fps'], 'its place is seen at once');
  e.frame(200); e.log.length = 0; e.frame(1); assert.deepEqual(says(e), ['60 fps']);
  e.frame(60, 1000 / 20); // three slow seconds
  e.key('Escape'); assert.equal(e.sb.screen, 'fight'); assert.match(line(e).join(), /^\d\d fps in media, 20 nel secondo peggiore$/);
  e.log.length = 0; e.frame(5); assert.deepEqual(says(e), [], 'the number is not left behind the pause');
  e.button('RIPRENDI').click(); e.frame(120); end(e);
  assert.equal(e.sb.screen, 'result'); assert.match(line(e).join(), /^\d\d fps in media, 20 nel secondo peggiore$/);
  e.button('RIVINCITA').click(); e.button('BOTTE!').click(); e.frame(100); e.key('Escape'); assert.deepEqual(line(e), ['60 fps in media, 60 nel secondo peggiore'], 'of this fight, not of the one before');
});

test('without the flag nothing of it is there, and a link that adds it counts in the page that is open', async () => {
  const e = await boot({ hash: 'autostart,cpu=off,seed=1,touch' });
  e.log.length = 0; e.frame(200); assert.deepEqual(says(e), []);
  e.key('Escape'); assert.deepEqual(line(e), []);
  const { state } = e.sb, go = (hash) => { globalThis.location.hash = hash; e.win.fire('hashchange'); };
  go('#fps'); assert.deepEqual(line(e), ['60 fps in media, 60 nel secondo peggiore'], 'on the pause that is on the screen');
  e.button('RIPRENDI').click(); e.log.length = 0; e.frame(1); assert.deepEqual(says(e), ['60 fps']);
  assert.equal(e.sb.state, state, 'the fight goes on'); assert.equal(e.reloads, 0);
  go(''); e.log.length = 0; e.frame(1); assert.deepEqual(says(e), []); end(e); assert.deepEqual(line(e), []);
});
