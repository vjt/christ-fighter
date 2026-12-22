import test from 'node:test';
import assert from 'node:assert/strict';
import { watchContext } from '../../src/app/context.js';

// The graphics chip that a phone takes away (src/app/context.js), with a sheet and a page that only have events.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function scene() {
  const said = [], page = Object.assign(new EventTarget(), { visibilityState: 'visible' }), sheet = new EventTarget(); globalThis.document = page;
  watchContext(sheet, { lost: () => said.push('lost'), goOn: () => said.push('goOn'), back: (same) => said.push(same ? 'back' : 'back late'), patience: 40 });
  return { said, lose: () => sheet.dispatchEvent(new Event('webglcontextlost')), restore: () => sheet.dispatchEvent(new Event('webglcontextrestored')), see(v) { page.visibilityState = v; page.dispatchEvent(new Event('visibilitychange')); } };
}
test('taken and given back in time: the match is as it was', async () => {
  const s = scene(); s.lose(); assert.deepEqual(s.said, ['lost']); await wait(10); s.restore(); await wait(80); assert.deepEqual(s.said, ['lost', 'back']);
});
test('not given back: it goes on painted; given back later it is there for the next match', async () => {
  const s = scene(); s.lose(); await wait(80); assert.deepEqual(s.said, ['lost', 'goOn']); s.restore(); assert.deepEqual(s.said, ['lost', 'goOn', 'back late']);
  s.lose(); s.restore(); assert.deepEqual(s.said.slice(3), ['lost', 'back'], 'and it may happen again');
});
test('in the background there is no hurry: the time runs from when the page is in sight', async () => {
  const s = scene(); s.see('hidden'); s.lose(); await wait(80); assert.deepEqual(s.said, ['lost']); s.see('visible'); await wait(15); assert.deepEqual(s.said, ['lost']); await wait(60); assert.deepEqual(s.said, ['lost', 'goOn']);
});
