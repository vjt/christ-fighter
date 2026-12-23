import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../../src/data/roster.js';
import { computeView } from '../../src/render/view.js';
import { beadsOf, drawRosary, LASHES } from '../../src/render/rosary.js';
import { recorder } from '../helpers/dom.js';

globalThis.document ??= { createElement: () => { const cv = {}; cv.getContext = () => recorder(cv, null); return cv; } };
const [ID, { startup, active, recovery }] = Object.entries(ROSTER.madonna.moves).find(([, m]) => m.pose === LASHES), LAST = startup + active + recovery;
const longOf = (t) => { let at = { x: 0, y: 0 }, long = 0; for (const p of beadsOf(t, { startup, active }).beads) { long += Math.hypot(p.x - at.x, p.y - at.y); at = p; } return long; };

test('the rosary: as long at every tick, straight and before her for as long as it strikes, over her head on the way, hanging at both ends', () => {
  for (let t = 0; t <= LAST; t++) assert.ok(Math.abs(longOf(t) - longOf(startup)) < 1e-9, `${t}`);
  const end = (t) => beadsOf(t, { startup, active }).beads.at(-1), blow = end(startup);
  assert.ok(Math.abs(Math.hypot(blow.x, blow.y) - longOf(startup)) < 1e-9, 'straight'); assert.ok(blow.x > 0.98 * longOf(startup));
  for (let t = startup; t < startup + active; t++) assert.deepEqual(end(t), blow, `${t}: out as long as its box`);
  assert.ok(Math.max(...Array.from({ length: startup }, (_, t) => end(t).y)) > 0.7 * longOf(startup)); for (const t of [0, LAST]) assert.ok(end(t).y < -0.98 * longOf(startup), `${t}`);
});

test('it is drawn in her blow alone, from her hand, the same in a mirror, and it is cheap', () => {
  const view = computeView(844, 390), draw = (f) => { const log = []; drawRosary(recorder({}, log), view, [{ f: { charId: 'madonna', x: 400, y: 0, facing: 1, action: 'attack', moveId: ID, actionTick: startup, ...f }, body: { facing: f.facing ?? 1 }, bones: [{ id: 'armF_l', x2: 50, y2: 150 }] }]); return log; };
  for (const f of [{ action: 'idle', moveId: null }, { moveId: 'L1' }, { charId: 'bue', moveId: 'H' }]) assert.deepEqual(draw(f), []);
  const right = draw({}), left = draw({ facing: -1 }), at = (log) => log.find(([k]) => k === 'translate').slice(1), mid = view.offX + 400 * view.scale;
  assert.ok(Math.abs(at(right)[0] - mid - 50 * view.scale) < 1e-6 && Math.abs(at(left)[0] - mid + 50 * view.scale) < 1e-6);
  const same = (log) => log.filter(([k]) => k !== 'translate' && k !== 'scale' && k !== 'drawImage'); assert.deepEqual(same(right), same(left));
  assert.ok(right.filter(([k]) => !k.startsWith('=')).length < 40, `${right.length}`);
});
