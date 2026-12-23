import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { drawHearths, drawSoot } from '../../src/render/chimney.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createEffects } from '../../src/render/effects.js';
import { createGlory } from '../../src/render/glory.js';
import { createLoaves } from '../../src/render/loaves.js';
import { createMotion } from '../../src/render/motion.js';
import { createStars } from '../../src/render/stars.js';
import { computeView } from '../../src/render/view.js';
import { recorder } from '../helpers/dom.js';
import { newFight, place, run, tap } from '../helpers/sim.js';

// What is drawn for the new rules: the stars of who is dizzy, the gold of the Trasfigurazione, the soot of the chimney, the loaves of the doubles. When, and with how much motion.
globalThis.document = { createElement: () => { const cv = {}; cv.getContext = () => recorder(cv, null); return cv; } };
const view = computeView(960, 540), motion = createMotion(), still = { calm: () => true };
const castNow = (s) => castOf(s, s.fighters, s.fighters.map((f) => motion.pose(s, f, getChar(f.charId))));
function calls(name, draw) { const log = []; draw(recorder({}, log)); return log.filter(([k]) => k === name); }

test('the stars are of who is dizzy in the fight: none flies off the loser who sways before the finisher', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 700, 790), [, o] = s.fighters, stars = createStars(); s.wins = [1, 0]; o.carisma.used = true; o.hp = 1; let sways = 0;
  for (let t = 0; t < 400 && s.phase !== 'matchEnd'; t++) { step(s, [t ? 0 : IN.LIGHT, 0]); sways += o.action === 'dizzy'; assert.equal(calls('closePath', (ctx) => stars(ctx, view, s)).length, 0, `${s.phase}, tick ${s.phaseTicks}`); }
  assert.ok(sways > 60, String(sways));
});
test('who wants less motion sees the stars stand still, and none fall', () => {
  const starsOf = (opts) => { const s = place(newFight(), 300, 900), [, o] = s.fighters, stars = createStars(opts); Object.assign(o, { action: 'dizzy', stun: RULES.DIZZY_TICKS, actionTick: 0 }); return { s, see: () => calls('lineTo', (ctx) => stars(ctx, view, s)) }; };
  const a = starsOf(still), b = starsOf(), count = (ways) => ways.length / 10;
  assert.equal(count(a.see()), 5); assert.equal(count(b.see()), 5); tap(a.s, 0, IN.LIGHT); tap(b.s, 0, IN.LIGHT); assert.equal(count(a.see()), 5); assert.equal(count(b.see()), 6, 'one falls off');
  const turns = ({ s, see }) => { const spin = () => { const [, x, y] = see()[0], f = s.fighters[1]; return [x, y, f.stun]; }, one = spin(); s.fighters[1].stun -= 3; const two = spin(); assert.equal(one[2] - two[2], 3); return one[0] !== two[0] || one[1] !== two[1]; };
  assert.equal(turns(a), false); assert.equal(turns(b), true);
});
test('the gold runs off him when he loses it, and not in a new round or in a new match', () => {
  const glory = createGlory(), grains = (s) => calls('arc', (ctx) => glory.front(ctx, view, s, castNow(s))).length;
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 900), [f] = s.fighters; f.status.charged = 1; run(s, 1); assert.equal(grains(s), 0); f.status.charged = 0; run(s, 1); assert.ok(grains(s) > 20);
  run(s, 60); assert.equal(grains(s), 0); f.status.charged = 1; run(s, 1); grains(s); s.timer = 1; while (s.phase !== 'fight' || s.round === 1) { run(s, 1); assert.equal(grains(s), 0, `round ${s.round}, ${s.phase}`); }
  f.status.charged = 1; run(s, 1); grains(s); const again = createMatch({ chars: ['babbo', 'gesu'] }); for (let t = 0; t < 60; t++) { run(again, 1); assert.equal(grains(again), 0); }
});
test('the light of who has it goes down the chimney with him', () => {
  const glory = createGlory(), s = place(newFight({ chars: ['babbo', 'gesu'] }), 400, 700), [f] = s.fighters; f.status.charged = 1; run(s, 1); tap(s, IN.SPECIAL | IN.LEFT); assert.equal(f.moveId, 'comignolo'); let away = 0;
  while (f.moveId === 'comignolo') { const cast = castNow(s), light = calls('drawImage', (ctx) => glory.behind(ctx, view, s, cast)).length, sand = calls('arc', (ctx) => glory.front(ctx, view, s, cast)).length; away += cast[0].gone; assert.deepEqual([light, sand], [cast[0].gone ? 0 : 1, 0], String(f.actionTick)); run(s, 1); }
  assert.ok(away > 10); assert.equal(f.status.charged, 1);
});
test('for who wants less motion no loaf flies, no ember either, and the fire does not flicker; where he comes up is told all the same', () => {
  const s = place(newFight({ chars: ['gesu', 'babbo'] }), 300, 900), e = { type: 'undouble', idx: 0, x: 400 }; for (const [opts, n] of [[still, 0], [{}, 7]]) { const loaves = createLoaves(opts); loaves.note(e, s); assert.equal(loaves.count, n); }
  const b = place(newFight({ chars: ['babbo', 'gesu'] }), 400, 700), { gone: [, up] } = getChar('babbo').moves.comignolo; run(b, 1); tap(b, IN.SPECIAL | IN.LEFT); while (b.fighters[0].actionTick < up - 3) run(b, 1);
  const embers = (calm) => calls('drawImage', (ctx) => drawSoot(ctx, view, b, calm)).length; assert.equal(embers(false) - embers(true), 9); assert.ok(embers(true) >= 1);
  const fire = (calm) => calls('=globalAlpha', (ctx) => drawHearths(ctx, view, b, calm)).map(([, v]) => v); assert.notDeepEqual(fire(true), fire(false)); assert.ok(fire(true).includes(0.8));
});
test('a cloud that a blow clears rolls away, and for who wants less motion it only fades', () => {
  const s = newFight({ chars: ['babbo', 'bue'] }), at = (opts, n) => { const fx = createEffects(opts), log = []; fx.add({ type: 'cleared', hazard: { owner: 1, move: 'fiato', x: 560, y: 50, w: 130, h: 130, life: 90 } }, s); fx.drawHits(recorder({}, log), view, s.tick + n); return log; };
  const look = (opts) => [2, 8].map((n) => at(opts, n)), alphas = (log) => log.filter(([k]) => k === '=globalAlpha').map(([, a]) => a), places = (log) => log.filter(([k]) => !k.startsWith('='));
  for (const opts of [undefined, still]) { const [soon, late] = look(opts); assert.ok(places(soon).length > 10); assert.ok(alphas(late)[0] < alphas(soon)[0], 'it fades'); assert[opts ? 'deepEqual' : 'notDeepEqual'](places(soon), places(late)); }
});
