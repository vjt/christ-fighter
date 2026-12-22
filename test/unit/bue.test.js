import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { getChar } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { createEffects } from '../../src/render/effects.js';
import { createImpact } from '../../src/render/impact.js';
import { inHands } from '../../src/render/grab.js';
import { createMotion } from '../../src/render/motion.js';
import { isOver } from '../../src/render/props.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { newFight, place, run, simulateMatch, tap } from '../helpers/sim.js';

// Il Bue as he is seen, and as the computer plays him. What his moves do is in grab.test.js and hazards.test.js.
const c = getChar('bue'), K = c.stats.h / 200, GRAB = IN.SPECIAL | IN.SW_LEFT;
const facing = (chars, x0, x1) => run(place(newFight({ chars }), x0, x1), 1);
function drawn(moveId, connect = null) { // his pose on every tick of a move, as he stands on the floor
  const s = place(newFight({ chars: ['bue', 'babbo'] }), 300, 700), [f] = s.fighters, m = c.moves[moveId], motion = createMotion(), active = m.active || 0;
  motion.pose(s, f, c); Object.assign(f, { action: 'attack', moveId });
  return Array.from({ length: m.startup + active + m.recovery }, (_, i) => {
    s.tick += 1; f.actionTick = i;
    if (i === m.startup) f.moveConnect = connect;
    if (m.advance && i >= m.startup && i < m.startup + active) f.x += m.advance;
    const pose = motion.pose(s, f, c);
    return { pose, segs: Object.fromEntries(bonesOf(c, pose, K).map((b) => [b.id, b])), active: i >= m.startup && i < m.startup + active };
  });
}

test('Incornata and Aratura: the horns come first, and his legs run', () => {
  for (const id of ['incornata', 'aratura']) {
    const { startup, hitbox: h } = c.moves[id], frames = drawn(id), { head } = frames[startup].segs;
    assert.ok(head.x2 > h.x && head.x2 <= h.x + h.w / 2 && head.y2 > h.y && head.y2 < h.y + h.h, `${id}: ${head.x2} ${head.y2}`);
    for (const { x2 } of ['armF_l', 'armB_l'].map((b) => frames[startup].segs[b])) assert.ok(x2 < head.x2, `${id}: a fist is before the head`);
    const ahead = frames.filter((f) => f.active).map(({ segs }) => Math.sign(segs.footF.x2 - segs.footB.x2));
    assert.ok(ahead.filter((v, i) => i > 0 && v !== ahead[i - 1]).length >= 1, `${id}: ${ahead}`);
  }
});
test('Zoccolata: the knee goes up, and the hoof is on the floor when the wave starts', () => {
  const frames = drawn('zoccolata'), { startup } = c.moves.zoccolata, hoof = frames.slice(0, startup + 1).map(({ segs }) => segs.footF.y2);
  assert.ok(Math.max(...hoof) > 45, `${Math.max(...hoof)}`); assert.ok(hoof[startup] < 1, `${hoof[startup]}`);
  assert.ok(hoof[startup - 1] > 5, 'it comes down hard, not little by little');
});
test('Fiato: his head goes back, then forward with the breath', () => {
  const frames = drawn('fiato'), { startup } = c.moves.fiato, lean = frames.slice(0, startup + 1).map(({ pose }) => pose.angles.head);
  assert.ok(Math.max(...lean) > 115, `${Math.max(...lean)}`); assert.ok(lean[startup] < 70, `${lean[startup]}`);
});
test('Scornata throws upward if it takes somebody, and only then', () => {
  const { startup } = c.moves.scornata, hands = (connect) => { const { segs } = drawn('scornata', connect)[startup + 8]; return Math.min(segs.armF_l.y2, segs.armB_l.y2); };
  assert.ok(hands('hit') > c.stats.h * 0.95, `${hands('hit')}`); assert.ok(hands(null) < c.stats.h * 0.7, `${hands(null)}`);
});

test('who is taken is drawn in his hands, off the floor, and the simulation knows nothing of it', () => {
  for (const [chars, x0, x1, press] of [[['bue', 'gesu'], 300, 400, [GRAB, 0]], [['gesu', 'bue'], 400, 500, [0, IN.SPECIAL | IN.SW_RIGHT]]]) {
    const s = facing(chars, x0, x1), me = chars.indexOf('bue'), f = s.fighters[me], o = s.fighters[1 - me];
    tap(s, ...press);
    while (!s.hitstop) { assert.deepEqual(inHands(s, s.fighters), s.fighters); run(s, 1); }
    const was = JSON.stringify(s), ys = [];
    assert.equal(inHands(s, s.fighters)[1 - me].y, 0, 'he is pulled in, he does not jump there');
    while (s.hitstop) {
      const seen = inHands(s, s.fighters), held = seen[1 - me];
      assert.equal(seen[me], f); assert.equal(held.action, 'hitstun');
      ys.push(held.y);
      if (held.y === 30) assert.ok((held.x - f.x) * f.facing > c.stats.w / 2 && (held.x - f.x) * f.facing < 130, `${held.x - f.x}`);
      run(s, 1);
    }
    assert.equal(Math.max(...ys), 30); assert.ok(ys.at(-1) < 5, 'he goes down again for the throw');
    assert.deepEqual([JSON.parse(was).fighters[1 - me].x, JSON.parse(was).fighters[1 - me].y], [o.x, 0]);
    run(s, 3); assert.deepEqual(inHands(s, s.fighters), s.fighters);
  }
});
test('at the wall he is not held behind it; a blow that is no grab holds nobody', () => {
  const s = facing(['bue', 'gesu'], STAGE.WALL_R - 60, STAGE.WALL_R);
  tap(s, GRAB); while (!s.hitstop) run(s, 1);
  while (s.hitstop) { assert.ok(inHands(s, s.fighters)[1].x <= STAGE.WALL_R); run(s, 1); }
  const t = facing(['bue', 'gesu'], 300, 400);
  tap(t, IN.HEAVY); while (!t.hitstop) run(t, 1);
  assert.deepEqual(inHands(t, t.fighters), t.fighters);
});
test('the hoof shakes the stage up and down when it lands, not for who asked for less motion', () => {
  for (const calm of [false, true]) {
    const fx = createEffects({ calm: () => calm }), im = createImpact({ calm: () => calm }), s = facing(['bue', 'babbo'], 200, 800);
    fx.watch(s); tap(s, IN.SPECIAL | IN.SW_UP); fx.watch(s);
    let first = null, dust = 0;
    for (let i = 0; i < 40; i++) {
      run(s, 1); fx.watch(s); for (const e of s.events) im.note(e, s);
      const { dx, dy } = im.shake(s);
      if (first === null && Math.abs(dy) > 0.5) { first = s.fighters[0].actionTick; assert.equal(dx, 0); }
      dust = Math.max(dust, fx.count('dust'));
    }
    assert.equal(first === null, calm, `${first}`); assert.ok(calm || first - c.moves.zoccolata.startup <= 1, `${first}`); assert.equal(dust, 2);
  }
});
test('the steam is drawn over the fighters, the nail is not', () => {
  assert.equal(isOver({ move: 'fiato' }), true); assert.equal(isOver({ move: 'chiodo' }), false);
});

test('the computer uses everything he has', () => {
  const started = new Set();
  for (let seed = 1; seed <= 5; seed++) for (const chars of [['bue', 'babbo'], ['babbo', 'bue']]) {
    simulateMatch({ chars, seed, watch: (s) => started.add(s.fighters[chars.indexOf('bue')].moveId) });
  }
  for (const id of ['scornata', 'fiato', 'incornata', 'zoccolata', 'aratura']) assert.ok(started.has(id), id);
});
test('free to act, an inquisitore jumps away from most grabs, a chierichetto from none', () => {
  const away = (level) => {
    let n = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = run(place(newFight({ chars: ['babbo', 'bue'], cpu: [level, 'off'], seed }), 400, 480), 1), [b, f] = s.fighters;
      cpuInput(s, 0); Object.assign(b.ai, { until: s.tick + 60, hold: 0 }); // he has just decided to do nothing
      let taken = false;
      step(s, [cpuInput(s, 0), IN.SPECIAL | IN.SW_RIGHT]);
      while (f.action === 'attack' && f.actionTick < 10) { step(s, [cpuInput(s, 0), 0]); taken ||= s.events.some((e) => e.move === 'scornata'); }
      n += taken ? 0 : 1;
    }
    return n;
  };
  const best = away('inquisitore');
  assert.ok(best >= 60 && best <= 95, `${best} of 100`); // measured: 79
  assert.equal(away('chierichetto'), 0);
});
