import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';

const pad = (index) => ({
  index, id: 'Xbox', connected: true, axes: [0, 0],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
});
const push = (p, i, pressed = true) => { p.buttons[i] = { pressed, value: +pressed }; };

async function select() {
  // Identical models; the first player takes the last slot. Empty slots are normal on the web.
  const one = pad(2), two = pad(0), list = [two, null, one];
  const e = await boot({ hash: 'seed=1,p1=babbo,p2=gesu', coarse: false, pads: () => list });
  const tap = (p, i) => { push(p, i); e.frame(2); push(p, i, false); e.frame(2); };
  e.frame(2); e.key('Enter'); e.button('2 GIOCATORI').click(); e.frame(2);
  assert.equal(e.sb.game.page, 'pair');
  return { e, one, two, list, tap };
}

async function fight() {
  const game = await select(), { e, one, two, tap } = game;
  tap(one, 0); tap(one, 2);
  assert.equal(e.sb.game.page, 'pair', 'only one pad has joined');
  tap(two, 0);
  assert.equal(e.sb.game.page, 'opponent', 'the second button does not skip the second choice');
  e.button(T.go).click(); e.button(T.go).click();
  await e.settle(); e.until(() => e.sb.state.phase === 'fight');
  assert.deepEqual(e.sb.state.config.cpu, [null, null]);
  return game;
}

test('two pads of the same model move and attack independently, in the order they joined', async () => {
  const { e, one, two } = await fight(), [a, b] = e.sb.state.fighters, x = a.x, y = b.x;
  one.axes[0] = 1; push(two, 14); e.ticks(5);
  assert.ok(a.x > x && b.x < y, 'the stick and the other D-pad both move their fighter');
  one.axes[0] = 0; push(two, 14, false); e.ticks(2);
  push(one, 2); push(two, 3); e.ticks(2);
  assert.deepEqual([a.moveId, b.moveId], ['L1', 'H']);
});

test('either player can pause, and losing a pad stops the match', async () => {
  const { e, one, two, list, tap } = await fight();
  tap(two, 9); assert.equal(e.sb.game.page, 'pause');
  tap(one, 9); assert.equal(e.sb.paused, false);
  list[two.index] = null; e.frame(3);
  assert.equal(e.sb.game.page, 'pause');
  const tick = e.sb.state.tick; e.frame(10); assert.equal(e.sb.state.tick, tick);
});

test('a rematch keeps the seats; leaving it restores the solo challenge', async () => {
  const { e, two, tap } = await fight();
  Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 1 } });
  e.until(() => e.sb.screen === 'result');
  e.button(T.rematch).click(); e.button(T.go).click();
  e.until(() => e.sb.state.phase === 'fight');
  tap(two, 2); assert.deepEqual(e.sb.state.fighters.map((f) => f.moveId), [null, 'L1']);
  tap(two, 9); e.button(T.quit).click();
  e.button(T.duel).click(); e.button(T.go).click(); e.button(T.go).click();
  e.until(() => e.sb.state.phase === 'fight');
  assert.deepEqual(e.sb.state.config.cpu, [null, 'parroco']);
  tap(two, 2); assert.equal(e.sb.state.fighters[0].moveId, 'L1', 'the same pad can play solo');
});

test('when a pad is lost, the other can quit with Start, not with an attack', async () => {
  const { e, one, two, list, tap } = await fight();
  list[two.index] = null; e.frame(3);
  for (const b of [0, 1, 2, 3]) {
    tap(one, b); assert.equal(e.sb.game.page, 'pause');
    assert.ok(e.ui.all().some((el) => el.textContent === T.padJoin[1]), 'one pad cannot claim two seats');
  }
  tap(one, 9);
  assert.equal(e.sb.game.page, 'select');
});

test('only the player who paused drives the menu, but either can resume with Start', async () => {
  const { e, one, two, tap } = await fight();
  for (const [owner, other] of [[one, two], [two, one]]) {
    tap(owner, 9);
    for (const b of [0, 1, 2, 3, 13]) {
      tap(other, b); assert.equal(e.sb.game.page, 'pause');
      assert.equal(e.doc.activeElement.textContent, T.resume);
    }
    tap(owner, 13); assert.equal(e.doc.activeElement.textContent, T.card);
    tap(other, 9); assert.equal(e.sb.game.page, 'fight');
    tap(owner, 9); tap(owner, 9); assert.equal(e.sb.game.page, 'fight');
  }
});

for (const page of ['guide', 'result']) test(`one pad can leave the ${page} with Start after the other disconnects`, async () => {
  const { e, one, two, list, tap } = await fight();
  Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 1 } });
  e.until(() => e.sb.screen === 'result');
  if (page === 'guide') tap(two, 0);
  assert.equal(e.sb.game.page, page);
  list[one.index] = null; e.frame(3);
  tap(two, 9); assert.equal(e.sb.game.page, 'select');
  assert.deepEqual(e.sb.game.config.cpu, [null, 'parroco']);
});

test('a solo match after P2 quit shows the first fighter’s moves when the page comes back', async () => {
  const { e, two, tap } = await fight();
  tap(two, 9); e.button(T.quit).click();
  e.button(T.duel).click(); e.button(T.go).click(); e.button(T.go).click();
  e.until(() => e.sb.state.phase === 'fight');
  for (const state of ['hidden', 'visible']) { e.doc.visibilityState = state; e.doc.fire('visibilitychange'); }
  e.button(T.card).click();
  const id = e.sb.state.fighters[0].charId;
  assert.ok(e.ui.all().some((el) => el.textContent === T.chars[id].name));
});

test('a replacement pad takes only the vacant seat and its join does not resume or attack', async () => {
  const { e, one, two, list, tap } = await fight();
  list[one.index] = null; e.frame(3);
  const next = pad(3); list[next.index] = next;
  tap(next, 9);
  assert.equal(e.sb.game.page, 'pause');
  tap(two, 9); e.frame(3);
  assert.equal(e.sb.game.page, 'fight');
  assert.deepEqual(e.sb.state.fighters.map((f) => f.moveId), [null, null]);
  tap(next, 2);
  assert.deepEqual(e.sb.state.fighters.map((f) => f.moveId), ['L1', null]);
});

test('from the title to a match with the pads alone; a third pad cannot take over', async () => {
  const one = pad(0), two = pad(1), other = pad(2);
  const e = await boot({ hash: 'seed=7', coarse: false, pads: () => [one, two, other] });
  const tap = (p, i) => { push(p, i); e.frame(2); push(p, i, false); e.frame(2); };
  e.frame(2); tap(one, 0); tap(one, 15);
  assert.equal(e.doc.activeElement.textContent, '2 GIOCATORI');
  tap(one, 0); tap(two, 9);
  assert.equal(e.sb.game.page, 'pair', 'opening the pairing screen is not joining');
  tap(one, 0); tap(one, 0); tap(one, 0);
  await e.settle(); e.until(() => e.sb.state.phase === 'fight');
  tap(other, 9); tap(other, 2);
  assert.equal(e.sb.game.page, 'fight');
  assert.deepEqual(e.sb.state.fighters.map((f) => f.moveId), [null, null]);
  tap(two, 2); assert.deepEqual(e.sb.state.fighters.map((f) => f.moveId), ['L1', null]);
});

test('the second pad reads forward relative to its own fighter, independently of P1', async () => {
  const first = await fight();
  first.tap(first.two, 4);
  const neutral = first.e.sb.state.fighters[1].moveId;
  assert.ok(neutral && neutral !== 'L1');
  const { e, one, two } = await fight();
  two.axes[1] = 1; e.ticks(3);
  two.axes[0] = -1; e.ticks(2);
  two.axes[1] = 0; e.ticks(2);
  push(one, 2); push(two, 2); e.ticks(2);
  assert.deepEqual(e.sb.state.fighters.map((f) => f.moveId), ['L1', neutral]);
});

test('an unassigned pad cannot quit while a player is disconnected', async () => {
  const { e, two, list, tap } = await fight(), other = pad(1);
  list[other.index] = other; list[two.index] = null; e.frame(3);
  assert.equal(e.sb.game.page, 'pause');
  tap(other, 1);
  assert.equal(e.sb.game.page, 'pause');
});

test('the moves in pause belong to the player who paused the match', async () => {
  const { e, two, tap } = await fight();
  tap(two, 9); e.button(T.card).click();
  const id = e.sb.state.fighters[1].charId;
  assert.ok(e.ui.all().some((el) => el.textContent === T.chars[id].name));
});
