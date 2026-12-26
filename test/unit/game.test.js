import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../src/app/game.js';
import { ladderOf, LADDER_ORDER, ROSTER_ORDER } from '../../src/data/roster.js';

const ask = (g, type, extra = {}) => g.dispatch({ type, map: true, ...extra }); // the map of the places is here
const d = (g, type, extra) => { ask(g, type, extra); if (g.screen === 'guide') ask(g, 'guided'); return g; }; // past the commands, that come before every fight

test('the whole flow', () => {
  const g = createGame({});
  assert.equal(g.screen, 'title');
  d(g, 'start'); assert.equal(g.screen, 'select');
  d(g, 'pick', { char: 'gesu' }); assert.deepEqual(g.config.chars, ['gesu', 'babbo']);
  d(g, 'level', { level: 'inquisitore' }); assert.equal(g.config.cpu[1], 'inquisitore');
  d(g, 'next'); assert.equal(g.screen, 'opponent');
  d(g, 'fight'); assert.equal(g.screen, 'fight');
  d(g, 'matchEnd', { result: { winner: 0, fatality: null, forgiven: false } });
  assert.equal(g.screen, 'result'); assert.equal(g.result.winner, 0);
  d(g, 'rematch'); assert.equal(g.screen, 'fight');
  assert.deepEqual(g.config.chars, ['gesu', 'babbo']); assert.equal(g.config.cpu[1], 'inquisitore');
  d(g, 'matchEnd', { result: { winner: 1 } });
  d(g, 'change'); assert.equal(g.screen, 'select');
  d(g, 'next'); d(g, 'fight'); d(g, 'pause', { reason: 'user' }); d(g, 'quit'); assert.equal(g.screen, 'select');
  assert.equal(g.paused, false);
});
test('the commands stand before every fight, and only there: a duel, its rematch, each rung of the ladder', () => {
  const g = createGame({}), won = { result: { winner: 0 } }, goes = (...types) => types.map((t) => { ask(g, t, won); return g.screen; });
  assert.deepEqual(goes('guided', 'start', 'next', 'fight', 'matchEnd', 'wait', 'guided'), ['title', 'select', 'opponent', 'guide', 'guide', 'guide', 'fight']);
  assert.deepEqual(goes('wait', 'ready', 'matchEnd', 'rematch', 'guided', 'matchEnd', 'change'), ['loading', 'fight', 'result', 'guide', 'fight', 'result', 'select']);
  assert.deepEqual(goes('ladder', 'climb', 'guided', 'matchEnd', 'climb', 'guided'), ['rung', 'guide', 'fight', 'rung', 'guide', 'fight']);
});
test('the opponent is chosen, and may be your double', () => {
  const g = createGame({});
  assert.equal(g.mode, 'duel');
  d(g, 'start'); d(g, 'pick', { char: 'gesu' }); d(g, 'next'); d(g, 'pickOpponent', { char: 'gesu' }); d(g, 'fight');
  assert.equal(g.screen, 'fight'); assert.deepEqual(g.config.chars, ['gesu', 'gesu']);
});
test('back from the opponent keeps both choices', () => {
  const g = createGame({});
  d(g, 'start'); d(g, 'pick', { char: 'gesu' }); d(g, 'next'); d(g, 'back');
  assert.equal(g.screen, 'select'); assert.deepEqual(g.config.chars, ['gesu', 'babbo']);
  d(g, 'next'); d(g, 'pickOpponent', { char: 'gesu' }); d(g, 'back'); d(g, 'pick', { char: 'babbo' });
  assert.deepEqual(g.config.chars, ['babbo', 'gesu']);
  d(g, 'pick', { char: 'gesu' }); assert.deepEqual(g.config.chars, ['gesu', 'gesu'], 'a chosen opponent stays');
});
test('back from the choice of the saint is the title, and who comes in again finds all that he had chosen', () => {
  const g = createGame({ clothes: '2-1' });
  d(g, 'start'); d(g, 'pick', { char: 'gesu' }); d(g, 'level', { level: 'inquisitore' }); d(g, 'next'); d(g, 'pickOpponent', { char: 'bue' }); d(g, 'back'); const had = structuredClone(g.config);
  d(g, 'back'); assert.equal(g.screen, 'title'); d(g, 'start'); assert.equal(g.screen, 'select'); assert.deepEqual(g.config, had); assert.deepEqual([had.chars, had.cpu, had.clothes], [['gesu', 'bue'], [null, 'inquisitore'], [2, 1]]);
});
test('defaults: Babbo against Parroco', () => {
  const g = createGame({});
  assert.deepEqual(g.config.chars, ['babbo', 'gesu']); assert.deepEqual(g.config.cpu, [null, 'parroco']);
});
test('autostart begins in the fight with the flags', () => {
  const g = createGame({ autostart: true, cpu: 'off', p1: 'gesu', seed: '4' });
  assert.equal(g.screen, 'fight'); assert.deepEqual(g.config.cpu, [null, null]);
  assert.deepEqual(g.config.chars, ['gesu', 'babbo']); assert.equal(g.config.seed, 4);
  assert.deepEqual(createGame({ autostart: true, p2: 'babbo' }).config.chars, ['babbo', 'babbo']);
  assert.deepEqual(createGame({ autostart: true, p2: 'nobody' }).config.chars, ['babbo', 'gesu']);
});
test('actions out of order do nothing', () => {
  const g = createGame({});
  for (const type of ['next', 'back', 'fight', 'rematch', 'quit', 'matchEnd', 'ladder', 'climb', 'change']) d(g, type, { result: {} });
  for (const type of ['pick', 'pickOpponent']) d(g, type, { char: 'gesu' });
  assert.equal(g.screen, 'title'); assert.deepEqual(g.config.chars, ['babbo', 'gesu']);
  d(g, 'start'); d(g, 'fight'); d(g, 'pickOpponent', { char: 'babbo' });
  assert.equal(g.screen, 'select'); assert.deepEqual(g.config.chars, ['babbo', 'gesu']);
});
test('pause only in the fight; reasons are a set', () => {
  const g = createGame({});
  d(g, 'pause', { reason: 'user' }); assert.equal(g.paused, false);
  d(g, 'start'); d(g, 'next'); d(g, 'fight');
  d(g, 'pause', { reason: 'rotate' }); d(g, 'pause', { reason: 'hidden' });
  d(g, 'resume', { reason: 'rotate' }); assert.equal(g.paused, true);
  d(g, 'resume', { reason: 'user' }); assert.equal(g.paused, true); d(g, 'resume', { reason: 'hidden' }); assert.equal(g.paused, false);
});
test('the environment can pause any screen', () => {
  const g = createGame({});
  d(g, 'pause', { reason: 'rotate' }); assert.equal(g.paused, true);
  d(g, 'resume', { reason: 'rotate' }); assert.equal(g.paused, false);
});
test('rematch keeps the setup', () => {
  const g = createGame({ autostart: true, cpu: 'chierichetto' });
  d(g, 'matchEnd', { result: {} }); d(g, 'rematch');
  assert.equal(g.config.cpu[1], 'chierichetto');
});

test('the app switched away on a menu, and back: the fight does not open paused', () => {
  const g = createGame({ autostart: true });
  d(g, 'matchEnd', { result: {} }); d(g, 'pause', { reason: 'hidden' }); d(g, 'resume', { reason: 'hidden' }); d(g, 'rematch');
  assert.equal(g.screen, 'fight'); assert.equal(g.paused, false);
});
test('nobody is there when the fight begins, or he goes away from it: it is paused, and still is when he is back, until he goes on', () => {
  const g = createGame({}), back = () => { d(g, 'resume', { reason: 'hidden' }); assert.deepEqual([g.page, g.paused], ['pause', true]); d(g, 'resume'); assert.deepEqual([g.page, g.paused], ['fight', false]); };
  d(g, 'start'); d(g, 'next'); d(g, 'fight'); d(g, 'wait'); assert.equal(g.screen, 'loading'); d(g, 'pause', { reason: 'hidden' }); assert.equal(g.page, 'loading'); d(g, 'ready'); back();
  d(g, 'pause', { reason: 'hidden' }); back(); d(g, 'pause', { reason: 'hidden' }); d(g, 'resume'); assert.equal(g.paused, false, 'he goes on: he is there');
});
test('no change of screen ends the pause of an upright phone', () => {
  const g = createGame({ autostart: true });
  d(g, 'pause', { reason: 'rotate' });
  for (const [type, screen] of [['matchEnd', 'result'], ['rematch', 'fight'], ['quit', 'select'], ['next', 'opponent'], ['fight', 'fight']]) {
    d(g, type, { result: {} });
    assert.equal(g.screen, screen); assert.equal(g.paused, true, `after ${type}`);
  }
  d(g, 'resume', { reason: 'rotate' }); assert.equal(g.paused, false);
});

const won = { winner: 0, fatality: null, forgiven: false }, lost = { ...won, winner: 1 }, drawn = { ...won, winner: null };
test('Scala Santa: one rung after the other, to the top', () => {
  const g = createGame({}), rungs = ladderOf('giuseppe');
  d(g, 'start'); d(g, 'pick', { char: 'giuseppe' }); d(g, 'level', { level: 'inquisitore' }); d(g, 'ladder'); assert.equal(g.screen, 'rung', 'the road before the first match too'); d(g, 'climb');
  assert.equal(g.mode, 'ladder'); assert.equal(g.screen, 'fight');
  assert.deepEqual(g.ladder, { rungs, at: 0 }); assert.deepEqual(rungs, ['asinello', 'gesu', 'babbo', 'mario', 'bue', 'madonna', 'germano', 'margherita', 'padrepio'], 'from the easiest to the hardest, without oneself');
  assert.deepEqual(ladderOf('asinello'), ['gesu', 'babbo', 'giuseppe', 'mario', 'bue', 'madonna', 'germano', 'margherita', 'padrepio'], 'San Giuseppe after Babbo Natale');
  for (let i = 0; i < rungs.length; i++) {
    assert.deepEqual(g.config.chars, ['giuseppe', rungs[i]]); assert.equal(g.config.cpu[1], 'inquisitore');
    d(g, 'matchEnd', { result: won });
    assert.equal(g.ladder.at, i + 1); assert.equal(g.screen, i + 1 < rungs.length ? 'rung' : 'summit');
    d(g, 'climb');
  }
  assert.equal(g.screen, 'summit');
  d(g, 'change'); assert.deepEqual([g.screen, g.mode, g.ladder, g.result], ['select', 'duel', null, null]);
});
test('Scala Santa: the film of who has won it comes between the last rung and the top, if there is one to show; from the top he may see it, and comes back there', () => {
  const g = createGame({}), rungs = ladderOf('bue'); d(g, 'start'); d(g, 'pick', { char: 'bue' }); d(g, 'ladder');
  for (let i = 0; i < rungs.length; i++) { d(g, 'climb'); d(g, 'matchEnd', { result: won, ending: true }); assert.equal(g.screen, i + 1 < rungs.length ? 'rung' : 'ending', 'after the last rung, and no other'); }
  assert.ok(g.ladder, 'he is on it still'); d(g, 'change'); assert.equal(g.screen, 'ending', 'nothing but its end leads out of it');
  d(g, 'filmEnd'); assert.equal(g.screen, 'summit'); d(g, 'ending'); assert.equal(g.screen, 'ending'); d(g, 'filmEnd'); assert.equal(g.screen, 'summit');
  d(g, 'change'); assert.deepEqual([g.screen, g.ladder], ['select', null]);
  d(g, 'next'); d(g, 'fight'); d(g, 'matchEnd', { result: won, ending: true }); assert.equal(g.screen, 'result', 'a duel has none');
});
test('a rung that is lost, or drawn, is played again', () => {
  const g = createGame({}), foe = ladderOf('babbo')[1];
  d(g, 'start'); d(g, 'ladder'); d(g, 'climb'); d(g, 'matchEnd', { result: won }); d(g, 'climb');
  for (const result of [lost, drawn]) {
    d(g, 'matchEnd', { result }); assert.equal(g.screen, 'result'); assert.equal(g.ladder.at, 1);
    d(g, 'climb'); assert.equal(g.screen, 'result', 'no way up from here');
    d(g, 'rematch'); assert.equal(g.screen, 'fight'); assert.deepEqual(g.config.chars, ['babbo', foe]);
  }
});
test('leaving the ladder drops it, and gives the duel its opponent back', () => {
  const g = createGame({});
  d(g, 'start'); d(g, 'next'); d(g, 'pickOpponent', { char: 'babbo' }); d(g, 'back'); d(g, 'ladder'); d(g, 'climb');
  assert.notEqual(g.config.chars[1], 'babbo');
  d(g, 'pause', { reason: 'user' }); d(g, 'quit');
  assert.deepEqual([g.screen, g.mode, g.ladder, g.paused], ['select', 'duel', null, false]); assert.deepEqual(g.config.chars, ['babbo', 'babbo']);
  d(g, 'ladder'); d(g, 'climb'); d(g, 'matchEnd', { result: lost }); d(g, 'change');
  assert.deepEqual(g.config.chars, ['babbo', 'babbo']); assert.equal(g.ladder, null);
});
test('on the ladder whom one meets is as he came; the duel has its two back, each in what he wore', () => {
  for (const leaves of ['quit', 'change']) {
    const g = createGame({ clothes: '2-3' }); d(g, 'start'); d(g, 'next'); d(g, 'pickOpponent', { char: 'bue' }); d(g, 'back'); d(g, 'ladder', { map: true }); assert.equal(g.screen, 'rung'); assert.deepEqual(g.config.clothes, [2, 0], 'before he is met: his clothes would be asked for'); d(g, 'climb'); assert.deepEqual(g.config.clothes, [2, 0]);
    if (leaves === 'quit') { d(g, 'pause', { reason: 'user' }); d(g, 'quit'); } else while (g.screen !== 'select') { d(g, g.screen === 'summit' ? 'change' : 'climb'); d(g, 'matchEnd', { result: won }); }
    assert.equal(g.screen, 'select'); assert.deepEqual([g.config.chars[1], g.config.clothes], ['bue', [2, 3]]);
  }
});
test('everybody has a ladder of all the others', () => {
  for (const id of ROSTER_ORDER) {
    const rungs = ladderOf(id);
    assert.deepEqual([...rungs, id].sort(), [...ROSTER_ORDER].sort(), id);
    assert.deepEqual(rungs, LADDER_ORDER.filter((c) => rungs.includes(c)), id);
  }
});
test('a match that waits for its models stands before the fight, and begins when they are here, or without them', () => {
  const g = createGame({}); d(g, 'wait'); assert.equal(g.screen, 'title', 'only from a match'); d(g, 'start'); d(g, 'next'); d(g, 'fight'); d(g, 'wait');
  assert.equal(g.screen, 'loading'); d(g, 'matchEnd', { result: won }); d(g, 'pause', { reason: 'user' }); assert.deepEqual([g.screen, g.paused], ['loading', false]);
  d(g, 'ready'); assert.equal(g.screen, 'fight'); d(g, 'ready'); assert.equal(g.screen, 'fight');
  d(g, 'matchEnd', { result: lost }); d(g, 'rematch'); d(g, 'wait'); d(g, 'back'); assert.equal(g.screen, 'select');
});
test('who goes back from the match that waits has all that he had chosen, and on the ladder he stands where he stood: his next match is a new one', () => {
  const g = createGame({}); d(g, 'start'); d(g, 'pick', { char: 'giuseppe' }); d(g, 'level', { level: 'inquisitore' }); d(g, 'next'); d(g, 'pickOpponent', { char: 'bue' }); d(g, 'fight'); d(g, 'wait'); const chosen = structuredClone(g.config);
  d(g, 'back'); assert.deepEqual([g.screen, g.mode, g.config], ['select', 'duel', chosen]);
  for (const map of [true, false]) {
    d(g, 'ladder'); d(g, 'climb'); d(g, 'matchEnd', { result: won }); d(g, 'climb'); d(g, 'wait'); const was = structuredClone([g.ladder, g.config]), { bout } = g; assert.equal(g.ladder.at, 1);
    ask(g, 'back', { map }); assert.deepEqual([g.screen, g.mode, g.ladder, g.config], [map ? 'rung' : 'guide', 'ladder', ...was]); if (map) ask(g, 'climb'); assert.deepEqual([g.screen, g.bout], ['guide', bout + 1]); ask(g, 'guided'); d(g, 'quit');
  }
});
test('a new match is asked for by who fights, climbs or tries again, and by nothing else', () => {
  const g = createGame({}), bouts = (...types) => types.map((t) => { ask(g, t, { result: won }); return g.bout; });
  assert.deepEqual(bouts('start', 'next', 'fight', 'guided', 'wait', 'ready', 'matchEnd', 'rematch', 'guided', 'quit'), [0, 0, 1, 1, 1, 1, 1, 2, 2, 2]);
  assert.deepEqual(bouts('ladder', 'climb', 'guided', 'matchEnd', 'climb'), [2, 3, 3, 3, 4]);
});
test('the page is the screen, but for the pause that the player can end; that one ends without a reason, the others do not', () => {
  const g = createGame({ autostart: true }); assert.equal(g.page, 'fight');
  d(g, 'pause', { reason: 'rotate' }); assert.equal(g.page, 'fight'); d(g, 'pause', { reason: 'user' }); d(g, 'pause', { reason: 'hidden' }); assert.equal(g.page, 'pause');
  d(g, 'resume'); assert.equal(g.page, 'fight'); assert.equal(g.paused, true); d(g, 'resume', { reason: 'rotate' }); assert.equal(g.paused, false);
});
test('without the map the ladder goes from one match to the next', () => {
  const g = createGame({}), no = (type, extra) => { ask(g, type, { map: false, ...extra }); return g.screen; };
  assert.deepEqual([no('start'), no('ladder'), no('guided'), no('matchEnd', { result: won }), no('guided')], ['select', 'guide', 'fight', 'guide', 'fight']); assert.equal(g.ladder.at, 1); assert.equal(g.config.chars[1], ladderOf('babbo')[1]);
});
test('where a duel is fought: at the home of who is fought, unless another place is chosen for this one', () => {
  const g = createGame({}), goes = (type, extra) => { ask(g, type, extra); return [g.screen, g.config.place]; };
  ask(g, 'start'); ask(g, 'next'); assert.deepEqual(goes('map'), ['map', null]);
  assert.deepEqual(goes('place', { place: 'grotto' }), ['map', 'grotto'], 'the arrows only choose'); assert.deepEqual(goes('place', { place: 'nowhere' }), ['map', 'grotto']);
  assert.deepEqual(goes('back'), ['opponent', 'grotto']); assert.deepEqual(goes('map'), ['map', null], 'it opens on his home');
  assert.deepEqual(goes('fight', { place: 'workshop' }), ['guide', 'workshop'], 'a touch chooses and goes on'); ask(g, 'guided'); ask(g, 'matchEnd', { result: lost });
  assert.deepEqual(goes('rematch'), ['guide', 'workshop'], 'the same again'); ask(g, 'guided'); ask(g, 'quit'); ask(g, 'next');
  assert.deepEqual(goes('fight'), ['guide', null], 'without the map, at his home'); ask(g, 'guided'); ask(g, 'quit'); ask(g, 'next'); ask(g, 'map'); ask(g, 'fight', { place: 'pole' }); ask(g, 'guided'); ask(g, 'quit'); ask(g, 'ladder');
  assert.deepEqual(goes('climb'), ['guide', null], 'the Scala Santa is at the home of each'); assert.deepEqual(goes('place', { place: 'pole' }), ['guide', null]);
});

test('who may be needed next, the likeliest first, on every page', () => {
  const g = createGame({}), next = () => [...new Set(g.likely)], [him, ...others] = ladderOf('giuseppe');
  assert.deepEqual(next(), ['babbo', ...ladderOf('babbo')], 'the title'); g.dispatch({ type: 'start' }); g.dispatch({ type: 'pick', char: 'giuseppe' }); assert.deepEqual(next(), ['giuseppe', him, ...others], 'who is lit, then his ladder');
  g.dispatch({ type: 'next' }); g.dispatch({ type: 'pickOpponent', char: 'madonna' }); assert.deepEqual(next().slice(0, 3), ['giuseppe', 'madonna', him], 'who is lit to be met'); g.dispatch({ type: 'back' });
  g.dispatch({ type: 'ladder', map: true }); assert.deepEqual(next(), ['giuseppe', him, ...others]); g.dispatch({ type: 'climb' }); g.dispatch({ type: 'guided' }); g.dispatch({ type: 'matchEnd', result: { winner: 0 }, map: true });
  assert.deepEqual(next(), ['giuseppe', ...others, him], 'the next rung; who is beaten comes last'); assert.equal(next().length, ROSTER_ORDER.length);
});
test('in the lessons he wears what he chose, and nobody sees what the dummy wears, nor asks for it; back from them all is as it was', () => {
  const g = createGame({ clothes: '2-3' }); d(g, 'lessons'); assert.deepEqual([g.screen, g.config.clothes], ['lessons', [2, null]]); d(g, 'back'); assert.deepEqual([g.screen, g.config.clothes], ['title', [2, 3]]);
});
