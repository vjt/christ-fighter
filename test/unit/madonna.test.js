import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { bonesOf } from '../../src/render/body.js';
import { createEffects } from '../../src/render/effects.js';
import { inHands } from '../../src/render/grab.js';
import { drawHud } from '../../src/render/hud.js';
import { createMotion } from '../../src/render/motion.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { newFight, place, run, simulateMatch, tap } from '../helpers/sim.js';

// La Madonna as she is seen, and as the computer plays her. What her moves do is in status.test.js and boxes.test.js.
const c = getChar('madonna'), K = c.stats.h / 200, COILS = IN.SPECIAL | IN.SW_LEFT;
const facing = (chars, x0, x1) => run(place(newFight({ chars }), x0, x1), 1);

test('who is taken is drawn in her coils, on the floor, with the end of the tail behind him and the rest in front', () => {
  for (const [chars, x0, x1, press] of [[['madonna', 'gesu'], 300, 440, [COILS, 0]], [['gesu', 'madonna'], 400, 540, [0, IN.SPECIAL | IN.SW_RIGHT]]]) {
    const s = facing(chars, x0, x1), me = chars.indexOf('madonna'), f = s.fighters[me], motion = createMotion(), seen = [];
    tap(s, ...press); motion.pose(s, f, c);
    while (!s.hitstop) { assert.ok(inHands(s, s.fighters).every((a) => !a.held)); run(s, 1); motion.pose(s, f, c); }
    while (s.hitstop) {
      const held = inHands(s, s.fighters)[1 - me];
      assert.ok(held.held); assert.equal(held.y, 0); seen.push((held.x - f.x) * f.facing);
      const tail = bonesOf(c, motion.pose(s, f, c), K).filter((b) => b.id.startsWith('tail'));
      const behind = tail.filter((b) => b.z > 0), across = tail.filter((b) => !(b.z > 0)).flatMap((b) => [b.x1, b.x2]);
      assert.deepEqual(behind.map((b) => b.id), ['tail8']);
      if (seen.length === 10) { // he is in: the tail goes across him and past him, and its end comes back behind him
        const [at] = seen.slice(-1), side = getChar('gesu').stats.w / 2, [tip] = behind;
        assert.ok(Math.min(...across) < at - side && Math.max(...across) > at + side / 2, `${across} round ${at}`);
        assert.ok(tip.x2 < tip.x1 && tip.x2 < at + side, `${tip.x1} ${tip.x2} behind ${at}`);
      }
      run(s, 1);
    }
    assert.ok(seen.some((x) => Math.abs(x - 92 * K) < 0.5), `${seen}`);
    run(s, 3); assert.ok(inHands(s, s.fighters).every((a) => !a.held));
  }
});
test('at the wall he is not held behind it', () => {
  const s = facing(['madonna', 'gesu'], STAGE.WALL_R - 70, STAGE.WALL_R);
  tap(s, COILS); while (!s.hitstop) run(s, 1);
  while (s.hitstop) { assert.ok(inHands(s, s.fighters)[1].x <= STAGE.WALL_R); run(s, 1); }
});

test('drops rise from who is poisoned, as long as he is', () => {
  const s = facing(['madonna', 'babbo'], 200, 800), fx = createEffects(), [, o] = s.fighters;
  fx.watch(s); assert.equal(fx.count('venom'), 0);
  o.status.poison = 120;
  let most = 0;
  for (let i = 0; i < 120; i++) { run(s, 1); fx.watch(s); fx.watch(s); most = Math.max(most, fx.count('venom')); } // a frame drawn twice adds nothing
  assert.ok(most >= 3 && most <= 4, `${most}`);
  for (let i = 0; i < 50; i++) { run(s, 1); fx.watch(s); }
  assert.equal(fx.count('venom'), 0);
});
test('the bar of who is poisoned is violet, and says why', () => {
  const texts = [], fills = [], ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : k === 'canvas' ? { width: 960, height: 540 } : k === 'measureText' ? (t) => ({ width: 12 * t.length })
      : k === 'fillText' ? (t, x) => texts.push([t, x]) : k === 'fillRect' ? (...r) => fills.push([o.fillStyle, ...r]) : () => {}),
  });
  const view = { scale: 1, offX: 0, offY: 0 }, look = (s) => { texts.length = fills.length = 0; drawHud(ctx, view, s); };
  const violet = () => fills.filter(([colour, , , , h]) => colour === '#a565ea' && h === 24).length, words = () => texts.filter(([t]) => t === T.poisoned);
  const s = run(newFight({ chars: ['madonna', 'babbo'] }), 60);
  look(s); assert.deepEqual([violet(), words().length], [0, 0]);
  s.fighters[1].status.poison = 200;
  look(s); assert.equal(violet(), 1); assert.equal(words().length, 1);
  assert.ok(words()[0][1] > 480, 'on his side'); assert.ok(texts.some(([t]) => t === 'Babbo Natale'));
});

test('the computer uses everything she has', () => {
  const started = new Set();
  for (let seed = 1; seed <= 5; seed++) for (const chars of [['madonna', 'babbo'], ['babbo', 'madonna']]) {
    simulateMatch({ chars, seed, watch: (s) => started.add(s.fighters[chars.indexOf('madonna')].moveId) });
  }
  for (const id of ['sputo', 'strisciata', 'coda', 'spire', 'peccato']) assert.ok(started.has(id), id);
});
