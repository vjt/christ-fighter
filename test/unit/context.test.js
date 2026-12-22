import test from 'node:test';
import assert from 'node:assert/strict';
import { watchContext } from '../../src/app/context.js';

// The graphics chip that a phone takes away (src/app/context.js), with a sheet and a page that only have events.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function scene() {
  const said = [], page = Object.assign(new EventTarget(), { visibilityState: 'visible' }), sheet = new EventTarget(), say = (x) => () => said.push(x); globalThis.document = page;
  watchContext(sheet, { pause: say('pause'), resume: say('resume'), giveUp: say('giveUp'), back: say('back'), patience: 40 });
  return { said, lose: () => sheet.dispatchEvent(new Event('webglcontextlost')), restore: () => sheet.dispatchEvent(new Event('webglcontextrestored')), see(v) { page.visibilityState = v; page.dispatchEvent(new Event('visibilitychange')); } };
}
test('taken and given back: the game stands still meanwhile, and nothing is given up', async () => {
  const s = scene(); s.lose(); assert.deepEqual(s.said, ['pause']); await wait(10); s.restore(); await wait(80); assert.deepEqual(s.said, ['pause', 'back', 'resume']);
});
test('not given back: painted, and it goes on; given back later it is there for the next match', async () => {
  const s = scene(); s.lose(); await wait(80); assert.deepEqual(s.said, ['pause', 'giveUp', 'resume']); s.restore(); assert.deepEqual(s.said.slice(3), ['back', 'resume']);
  s.lose(); assert.equal(s.said.at(-1), 'pause', 'and it may happen again'); s.restore();
});
test('in the background there is no hurry: the time runs from when the page is in sight', async () => {
  const s = scene(); s.see('hidden'); s.lose(); await wait(80); assert.deepEqual(s.said, ['pause']); s.see('visible'); await wait(15); assert.deepEqual(s.said, ['pause']); await wait(60); assert.deepEqual(s.said, ['pause', 'giveUp', 'resume']);
});
