import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IN } from '../../src/sim/constants.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { SCREENS } from '../../src/app/screens.js';
import { boot } from '../helpers/dom.js';

// The real main.js on a fake browser: nothing is drawn, every canvas call is written down in `log`.
const newPad = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const push = (pad, i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
const inFight = async (hash, opts) => { const e = await boot({ hash: `seed=1,cpu=off,autostart${hash}`, ...opts }); await e.settle(); e.until(() => e.sb.state.phase === 'fight'); return e; };
const calls = (e, frames, ms) => { e.log.length = 0; e.frame(frames, ms); return e.log.length; };
const focus = (e) => e.doc.activeElement?.textContent;

test('a browser that keeps nothing still plays, and does not reload for ever for a new build', async () => {
  const page = { build: 'aaa', fetch: async () => ({ ok: true, text: async () => '<meta name="sb-build" content="bbb">' }) };
  const closed = () => { throw new Error('SecurityError'); };
  const full = () => ({ getItem: () => null, setItem() { throw new Error('QuotaExceededError'); } });
  for (const storage of [closed, full]) {
    const e = await boot({ ...page, storage });
    await e.settle(); e.frame(2);
    assert.equal(e.reloads, 0); assert.equal(e.sb.screen, 'title');
    e.key('Enter'); assert.equal(e.sb.screen, 'select');
  }
  const e = await boot(page);
  await e.settle(); assert.equal(e.reloads, 1); // and the others do get it
});

test('what a match waits for does not come: asked for twice, a newer build is loaded in place of this one, and not before, nor for a build that is the same', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let served = 'aaa';
  const e = await boot({ build: 'aaa', hash: 'seed=1,cpu=off,p1=babbo,p2=gesu', image: (file) => (/gesu(-light|-alt)?\.webp/.test(file) ? 'error' : 'load'), fetch: async () => ({ ok: true, text: async () => `<meta name="sb-build" content="${served}">` }) });
  const again = async () => { e.button(T.notComing).click(); await e.settle(); e.frame(3); await e.settle(); return [e.sb.screen, e.reloads]; };
  for (const button of ['TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!']) e.button(button).click(); e.frame(3); assert.equal(e.sb.screen, 'loading');
  for (let i = 0; i < 3; i++) assert.deepEqual(await again(), ['loading', 0], 'the same build'); e.button(T.notComing);
  served = 'bbb'; assert.deepEqual(await again(), ['loading', 1]); assert.deepEqual(await again(), ['loading', 1], 'once: the page is still the old one');
  assert.deepEqual(Object.keys(SCREENS).filter((page) => SCREENS[page].renews), ['title', 'select'], 'unasked, only where nothing is lost: not at the top of the ladder, nor in the film there');
});
test('a picture that never comes, nor fails: the page that waits has a way back from its beginning, for the glass, the keys and the pad; who only goes on pressing does not take it; the picture is given up, and the next match asks for it anew', async () => {
  const his = /\/gesu(-light)?\.webp/, pad = newPad(), push1 = (e, i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); };
  for (const leave of [(e) => e.button(T.back).click(), (e) => e.key('Escape'), (e) => { e.key('ArrowDown'); e.key('Enter'); }, (e) => push1(e, 1), (e) => { push1(e, 13); push1(e, 0); }]) {
    let never = true; const e = await boot({ hash: 'seed=1,p1=babbo,p2=gesu', coarse: false, pads: () => [pad], image: (file) => (never && his.test(file) ? 'never' : 'load') }), asked = () => e.images.filter((i) => his.test(i.src)), toFight = () => { for (const b of ['SFIDA', 'BOTTE!', 'BOTTE!']) e.button(b).click(); };
    e.key('Enter'); toFight(); assert.equal(e.sb.screen, 'loading'); assert.ok(e.buttons().includes(T.back), 'at once'); assert.equal(asked().length, 2);
    for (let i = 0; i < 5; i++) { e.key('Enter'); e.key('Space'); push1(e, 0); } assert.equal(e.sb.screen, 'loading');
    leave(e); e.frame(3); assert.equal(e.sb.screen, 'select'); assert.deepEqual(asked().map((i) => i.emptied), [true, true], 'and nobody asks for it here');
    never = false; toFight(); e.until(() => e.sb.state.phase === 'fight'); assert.equal(new Set(asked().map((i) => i.src)).size, 4, 'at addresses of their own: WebKit would give them the requests that are not answered'); assert.ok(e.images.every((i) => his.test(i.src) || !i.src.includes('?')), 'and nobody else');
  }
});
test('painted, what their clothes are made with never comes: the page that waits lets him go on without after a second, and the match begins; while a picture of who fights is missing too it does not', async () => {
  for (const [never, goes] of [[/clothes.*painted/, true], [/clothes.*painted|babbo-light/, false]]) {
    const e = await boot({ hash: 'seed=1,p1=babbo,p2=babbo,clothes=2-3', coarse: false, image: (file) => (never.test(file) ? 'never' : 'load') }), way = () => e.button(T.playNow);
    e.key('Enter'); for (const b of ['SFIDA', 'BOTTE!', 'BOTTE!']) e.button(b).click(); for (let i = 0; i < 50; i++) await e.settle(); e.frame(30); assert.equal(e.sb.screen, 'loading'); assert.equal(way().disabled, true, 'not at once');
    e.frame(60); assert.equal(way().disabled, !goes); if (!goes) continue;
    way().click(); e.until(() => e.sb.state.phase === 'fight'); assert.equal(e.sb.artReady, true);
  }
});
test('who goes back from the wait for their clothes: the picture of the parts is given up like the others, and the next match asks for it at an address of its own', async () => {
  const parts = /clothes.*painted/; let never = true; const e = await boot({ hash: 'seed=1,p1=babbo,p2=babbo,clothes=2-3', coarse: false, image: (file) => (never && parts.test(file) ? 'never' : 'load') }), asked = () => e.images.filter((i) => parts.test(i.src)), toFight = () => { for (const b of ['SFIDA', 'BOTTE!', 'BOTTE!']) e.button(b).click(); };
  e.key('Enter'); toFight(); assert.equal(e.sb.screen, 'loading'); e.button(T.back).click(); e.frame(3); assert.equal(e.sb.screen, 'select'); assert.deepEqual(asked().map((i) => i.emptied), [true]);
  never = false; toFight(); await e.dressed(); e.until(() => e.sb.state.phase === 'fight'); assert.equal(new Set(asked().map((i) => i.src)).size, 2);
});
test('a thumb left on the stick through the result screen walks in the rematch', async () => {
  const e = await inFight(',touch'), { center: c, radius: R } = e.sb.layout.stick;
  e.down(1, c.cx + 0.6 * R, c.cy); e.frame(2);
  Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner: 0 } });
  e.until(() => e.sb.screen === 'result');
  e.button('RIVINCITA').click(); e.button('BOTTE!').click();
  e.until(() => e.sb.state.phase === 'fight');
  const [f] = e.sb.state.fighters, x = f.x;
  e.ticks(5);
  assert.equal(e.sb.held, IN.RIGHT); assert.ok(f.x > x);
});

test('START opens a fight that runs; a button held while the phone turns is no new blow', async () => {
  const pad = newPad(), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [pad] });
  const start = () => { push(pad, 9, true); e.frame(3); push(pad, 9, false); e.frame(2); };
  e.frame(); start(); assert.equal(e.sb.screen, 'select');
  e.button('SFIDA').click(); assert.equal(e.sb.screen, 'opponent');
  start(); assert.equal(e.sb.screen, 'guide'); start(); assert.equal(e.sb.screen, 'fight'); assert.equal(e.sb.paused, false);
  start(); assert.equal(e.sb.paused, true); start(); assert.equal(e.sb.paused, false);

  const other = newPad(), g = await inFight('', { coarse: false, pads: () => [other] }), [f] = g.sb.state.fighters;
  push(other, 2, true); g.frame(3); assert.equal(f.moveId, 'L1');
  g.until(() => f.action === 'idle');
  g.win.fire('orientationchange'); g.frame(5); assert.equal(f.action, 'idle');
});

test('a new size of the window lets go of nothing: the bars of a browser come and go under a thumb, or while a key is down; a phone that is turned, or a page that is hidden, does', async () => {
  const bars = (e) => { for (const h of [340, 390]) { e.h = h; e.win.fire('resize'); e.win.visualViewport.fire('resize'); e.frame(3); assert.equal(e.sb.held, IN.RIGHT, `${h}`); assert.equal(e.sb.paused, false); } };
  const k = await inFight('', { coarse: false }); k.key('KeyD'); k.frame(2); bars(k); k.win.fire('keyup', { code: 'KeyD' }); k.frame(2); assert.equal(k.sb.held, 0);
  const e = await inFight(',touch'), { center: c, radius: R } = e.sb.layout.stick, thumb = () => { e.down(1, c.cx + 0.6 * R, c.cy); e.frame(2); assert.equal(e.sb.held, IN.RIGHT); };
  thumb(); bars(e); e.move(1, c.cx - 0.6 * R, c.cy); e.frame(2); assert.equal(e.sb.held, IN.LEFT, 'and it goes on to be read'); e.up(1); e.frame(2); assert.equal(e.sb.held, 0);
  for (const goes of ['orientationchange', 'blur']) { thumb(); e.win.fire(goes); e.frame(2); assert.equal(e.sb.held, 0, goes); e.win.fire('focus'); if (e.sb.paused) e.button(T.resume).click(); e.frame(2); assert.equal(e.sb.held, 0, goes); e.up(1); }
});

test('the title: any letter and any button go on, not only Enter; not what the browser is asked for', async () => {
  const at = async (opts = {}) => { const e = await boot({ hash: 'seed=1', coarse: false, ...opts }); e.frame(2); return e; };
  for (const code of ['KeyQ', 'KeyP', 'KeyJ', 'Enter']) { const e = await at(); e.key(code); assert.equal(e.sb.screen, 'select', code); }
  const e = await at(); for (const code of ['Tab', 'ShiftLeft', 'F5', 'Escape', 'ArrowDown']) { e.key(code); assert.equal(e.sb.screen, 'title', code); }
  e.win.fire('keydown', { code: 'KeyR', key: 'r', ctrlKey: true }); assert.equal(e.sb.screen, 'title');
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 16]) { const pad = newPad(), g = await at({ pads: () => [pad] }); push(pad, i, true); g.frame(2); assert.equal(g.sb.screen, 'select', `button ${i}`); }
  const pad = newPad(), g = await at({ pads: () => [pad] }); g.key('Enter'); push(pad, 8, true); g.frame(2); assert.equal(g.sb.screen, 'select', 'on the others only the buttons of the fight');
});

test('the whole screen is asked for once he plays, but not by a page that has it', async () => {
  for (const full of [false, true]) { const e = await boot({ hash: 'seed=1', coarse: false, full }); e.key('Enter'); await e.settle(); assert.equal(e.wholes, full ? 0 : 1); }
});

test('a pad that falls asleep in a fight stops it, and one of its buttons goes on; not if he has a key under his fingers', async () => {
  const pad = newPad(); let list = [pad]; const e = await inFight('', { coarse: false, pads: () => list }), tap = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); };
  list = []; e.frame(5); assert.equal(e.sb.paused, false, 'nobody plays with it'); list = [pad]; tap(2); assert.equal(e.sb.paused, false);
  list = [null]; e.frame(3); assert.equal(e.sb.paused, true); assert.ok(e.ui.children[0].all().some((x) => x.textContent === 'Il pad si è scollegato'));
  list = [null, pad]; e.frame(5); assert.equal(e.sb.paused, true); tap(0); assert.equal(e.sb.paused, false); e.frame(5); assert.equal(e.sb.paused, false);
  list = []; e.frame(3); assert.equal(e.sb.paused, true); e.key('Escape'); e.frame(5); assert.equal(e.sb.paused, false, 'he goes on with the keys');
});

test('the right button of the pad goes back where a page has a back, once however long it is held; in the pause it goes on with the fight, and is no kick there', async () => {
  const pad = newPad(), e = await boot({ hash: 'seed=1,cpu=off', coarse: false, pads: () => [pad] }), hold = (i) => { push(pad, i, true); e.frame(30); }, free = (i) => { push(pad, i, false); e.frame(2); }, tap = (i) => { hold(i); free(i); };
  e.frame(2); tap(0); assert.equal(e.sb.screen, 'select'); tap(1); assert.equal(e.sb.screen, 'title'); tap(1); assert.equal(e.sb.screen, 'select', 'on the title it goes on as every button does'); tap(0); assert.equal(e.sb.screen, 'opponent');
  e.button('MOSSE').click(); assert.ok(e.buttons().includes('INDIETRO')); hold(1); assert.ok(!e.buttons().includes('INDIETRO') || e.sb.screen === 'opponent'); assert.equal(e.sb.screen, 'opponent', 'the card only, and not the page under it'); free(1);
  tap(1); assert.equal(e.sb.screen, 'select'); tap(0); tap(0); assert.equal(e.sb.screen, 'guide'); tap(0); e.until(() => e.sb.state.phase === 'fight'); const [f] = e.sb.state.fighters;
  tap(1); assert.equal(e.sb.paused, false); assert.ok(e.sb.state.tick > 0); e.until(() => f.action === 'idle');
  tap(9); assert.equal(e.sb.paused, true); hold(1); assert.equal(e.sb.paused, false); assert.equal(f.action, 'idle', 'the button that closed the pause is no blow'); free(1); hold(1); assert.equal(e.sb.paused, false);
});

test('from the choice of the saint one goes back to the title, by the button, the keys and the pad; who comes in again finds what he had chosen', async () => {
  const leaves = { button: (e) => e.button(T.back).click(), Esc: (e) => e.key('Escape'), P: (e) => e.key('KeyP'), pad(e, pad) { push(pad, 1, true); e.frame(30); push(pad, 1, false); e.frame(2); } };
  for (const [how, leave] of Object.entries(leaves)) {
    const pad = newPad(), e = await boot({ hash: 'seed=1,clothes=2-1', coarse: false, pads: () => [pad] }); e.frame(2); e.key('Enter'); e.button('GESÙ').click(); e.button('INQUISITORE').click(); const had = structuredClone(e.sb.game.config);
    leave(e, pad); assert.equal(e.sb.screen, 'title', how); assert.equal(focus(e), T.pressAny, 'at its main button'); for (const name of [T.lessons, T.radio, T.commands]) assert.ok(e.buttons().includes(name), name);
    e.key('Enter'); assert.equal(e.sb.screen, 'select'); assert.deepEqual(e.sb.game.config, had, how); assert.deepEqual(had.chars, ['gesu', 'babbo']); for (const name of ['GESÙ', 'INQUISITORE']) assert.equal(e.button(name).getAttribute('aria-pressed'), 'true', name);
  }
});
test('Esc and P are one page back at each press, however long they are held', async () => {
  const e = await boot({ hash: 'seed=1', coarse: false }), hold = (code) => { e.key(code); for (let i = 0; i < 5; i++) e.key(code, true); return e.sb.screen; }; e.frame(2);
  assert.equal(hold('KeyP'), 'select', 'on the title a letter goes on'); e.button('SFIDA').click(); assert.equal(hold('Escape'), 'select'); assert.equal(hold('Escape'), 'title'); e.key('Enter'); assert.equal(hold('KeyP'), 'title');
});

test('another window, and back: a page knows that he is there again by the focus, by a finger, by a key and by the pad, a fight waits for RIPRENDI', async () => {
  const pad = newPad(), e = await boot({ hash: 'seed=1,cpu=off', coarse: false, pads: () => [pad] }), gone = () => e.sb.game.reasons.has('hidden'), see = (v) => { e.doc.visibilityState = v; e.doc.fire('visibilitychange'); }; e.frame(2);
  for (const back of [() => e.win.fire('focus'), () => e.win.fire('pointerdown', { pointerType: 'mouse' }), () => e.key('ShiftLeft'), () => see('visible'), () => { push(pad, 0, true); e.frame(2); push(pad, 0, false); e.frame(2); }]) { e.win.fire('blur'); assert.equal(gone(), true); e.frame(3); assert.equal(gone(), true); back(); assert.equal(gone(), false); }
  const f = await inFight(''), { game } = f.sb; for (const away of [() => f.win.fire('blur'), () => { f.doc.visibilityState = 'hidden'; f.doc.fire('visibilitychange'); }]) {
    away(); const { tick } = f.sb.state; f.frame(5); f.doc.visibilityState = 'visible'; f.doc.fire('visibilitychange'); f.win.fire('focus'); f.frame(5); assert.deepEqual([game.page, f.sb.state.tick], ['pause', tick]); f.button('RIPRENDI').click(); f.frame(5); assert.ok(f.sb.state.tick > tick);
  }
});
test('Enter presses what has the focus, once however long it is held', async () => {
  const e = await boot({ hash: 'seed=1', coarse: false });
  e.key('Enter'); for (let i = 0; i < 5; i++) e.key('Enter', true);
  assert.equal(e.sb.screen, 'select');
  while (focus(e) !== 'PARROCO') e.key('ArrowLeft');
  e.key('ArrowRight'); assert.equal(focus(e), 'INQUISITORE'); e.key('Enter');
  assert.equal(e.sb.screen, 'select'); assert.equal(e.sb.game.config.cpu[1], 'inquisitore');
  assert.equal(focus(e), 'SFIDA'); e.key('Enter'); assert.equal(e.sb.screen, 'opponent'); // the main button again
});

test('who chooses with a key where Tab has brought him stays on what he has chosen, and goes on when he presses it again; a finger and a mouse go on at once', async () => {
  const e = await boot({ hash: 'seed=1', coarse: false }), { game } = e.sb, on = () => e.doc.activeElement.getAttribute('aria-label') ?? focus(e); e.key('Enter');
  for (const [name, chosen, id] of [['SAN GIUSEPPE', () => game.config.chars[0], 'giuseppe'], ['INQUISITORE', () => game.config.cpu[1], 'inquisitore']]) {
    e.button(name).focus(); e.key('Enter'); assert.deepEqual([on(), chosen()], [name, id]); assert.equal(e.doc.activeElement.getAttribute('aria-pressed'), 'true'); e.key('Space'); assert.deepEqual([on(), chosen(), e.sb.screen], ['SFIDA', id, 'select']);
  }
  const saint = e.button('GESÙ'); saint.focus(); e.ui.fire('click', { target: saint, detail: 1 }, true); saint.fire('click', { target: saint }); assert.deepEqual([on(), game.config.chars[0]], ['SFIDA', 'gesu']);
  e.button('GESÙ').focus(); e.key('Enter'); assert.equal(on(), 'SFIDA'); e.key('Enter'); assert.equal(e.sb.screen, 'opponent'); assert.equal(on(), 'BOTTE!', 'a new page begins at its main button');
});
test('the page under the poster of a phone held upright is not there for who hears it, and the picture of the fight has a name', async () => {
  const e = await boot({ hash: 'seed=1', w: 390, h: 844 }); assert.equal(e.ui.inert, true); Object.assign(e, { w: 844, h: 390 }); e.win.fire('resize'); assert.equal(e.ui.inert, false);
  assert.match(fs.readFileSync('index.html', 'utf8'), /<canvas id="game" role="img" aria-label="[^"]+">/);
});

test('in the row of the faces who has the focus is chosen, with the keys and with the pad; up and down leave the row, and one comes back on him', () => crowded(8, async () => { // more stand in two rows
  const pad = newPad(), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [pad] }), who = () => e.doc.activeElement.getAttribute('aria-label'), chosen = () => e.sb.game.config.chars[0];
  const push1 = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); };
  e.frame(2); e.key('Enter'); while (focus(e) !== 'MOSSE') e.key('ArrowUp');
  e.key('ArrowUp'); assert.deepEqual([who(), chosen()], ['BABBO NATALE', 'babbo'], 'on who is chosen, not on the last of the row');
  e.key('ArrowRight'); assert.deepEqual([who(), chosen()], ['GESÙ', 'gesu']); push1(15); assert.deepEqual([who(), chosen()], ['SAN GIUSEPPE', 'giuseppe']); push1(14); assert.deepEqual([who(), chosen()], ['GESÙ', 'gesu']);
  push1(13); assert.deepEqual([focus(e), chosen()], ['MOSSE', 'gesu']); push1(12); assert.equal(who(), 'GESÙ'); e.key('ArrowUp'); assert.deepEqual([focus(e), chosen()], ['SFIDA', 'gesu']);
  e.key('ArrowDown'); assert.equal(who(), 'GESÙ'); e.key('Enter'); assert.deepEqual([focus(e), chosen()], ['SFIDA', 'gesu'], 'and he goes on');
}));

// So many saints are on the page, those who can be met over and over.
async function crowded(n, does) { const all = [...ROSTER_ORDER], put = (list) => ROSTER_ORDER.splice(0, Infinity, ...list); put(Array.from({ length: n }, (_, i) => all[i % all.length])); try { await does(); } finally { put(all); } }
test('up to eight saints stand in one row, more in two, and the odd one is in the upper', async () => {
  const cut = {}; for (const n of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) await crowded(n, async () => { const e = await boot({ hash: 'seed=1' }); e.frame(2); e.key('Enter'); cut[n] = e.ui.querySelectorAll('.tiles').map((r) => r.children.length); assert.equal(e.ui.querySelectorAll('.rows').length, n > 8 ? 1 : 0); });
  assert.deepEqual(cut, { 6: [6], 7: [7], 8: [8], 9: [5, 4], 10: [5, 5], 11: [6, 5], 12: [6, 6], 13: [7, 6], 14: [7, 7], 15: [8, 7] });
});
test('with two rows of saints up and down go to the nearest of the other row, then out of them; left and right go through all of them; on every page where one is chosen, with the keys and with the pad', async () => {
  for (const [name, on] of [['select', []], ['opponent', ['SFIDA']], ['lessons', []]]) for (const how of ['keys', 'pad']) await crowded(11, async () => {
    const pad = newPad(), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [pad] }), push1 = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); };
    e.frame(2); if (name === 'lessons') { e.button('CATECHISMO').click(); for (let i = 0; e.sb.screen !== 'lessons' && i < 200; i++) { e.frame(); await e.settle(); } } else e.key('Enter'); for (const b of on) e.button(b).click(); assert.equal(e.sb.screen, name);
    const go = (way) => (how === 'keys' ? e.key(`Arrow${way}`) : push1({ Up: 12, Down: 13, Left: 14, Right: 15 }[way])), tiles = () => e.ui.querySelectorAll('.tile'), at = () => tiles().indexOf(e.doc.activeElement), walk = (...ways) => ways.map((w) => { go(w); return at(); });
    const chosen = () => e.sb.game.config.chars[name === 'opponent' ? 1 : 0], from = (i) => { tiles()[i].focus(); };
    from(2); assert.deepEqual(walk('Down', 'Up'), [8, 2], `${name}, ${how}: the one under him, and back`); from(2); go('Down'); assert.equal(chosen(), ROSTER_ORDER[8], 'who has the focus is chosen');
    from(5); assert.deepEqual(walk('Down', 'Up'), [10, 4], 'under the last of the longer row there is the last of the other'); from(0); assert.deepEqual(walk('Down', 'Up'), [6, 0]);
    from(4); assert.deepEqual(walk('Right', 'Right', 'Right', 'Left', 'Left'), [5, 6, 7, 6, 5], 'in their order, from one row to the other'); from(9); assert.deepEqual(walk('Right', 'Right'), [10, -1]);
    from(8); assert.deepEqual(walk('Down'), [-1], 'out of them'); from(3); assert.deepEqual(walk('Up'), [-1]);
    from(8); tiles()[2].disabled = true; go('Up'); assert.ok([1, 3].includes(at()), 'over who cannot be pressed');
  });
});

test('the difficulty is chosen as the saints are: one comes in on the chosen one, and moving chooses', async () => {
  const pad = newPad(), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [pad] }), level = () => e.sb.game.config.cpu[1], push1 = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); };
  e.frame(2); e.key('Enter'); while (focus(e) !== 'MOSSE') e.key('ArrowUp'); assert.equal(level(), 'parroco');
  push1(13); assert.deepEqual([focus(e), level()], ['PARROCO', 'parroco'], 'on the chosen one, not on the first of the row'); push1(15); assert.deepEqual([focus(e), level()], ['INQUISITORE', 'inquisitore']); e.key('ArrowLeft'); e.key('ArrowLeft'); assert.deepEqual([focus(e), level()], ['CHIERICHETTO', 'chierichetto']);
  push1(13); assert.deepEqual([focus(e), level()], ['INDIETRO', 'chierichetto']); push1(12); assert.deepEqual([focus(e), level()], ['CHIERICHETTO', 'chierichetto']); push1(12); assert.equal(focus(e), 'MOSSE');
});

test('the pad chooses too: one step each time it is pushed', async () => {
  const pad = newPad(), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [pad] });
  e.frame(2); e.key('Enter'); e.frame(2); assert.equal(focus(e), 'SFIDA');
  for (const name of ['SCALA SANTA', 'INDIETRO']) { push(pad, 14, true); e.frame(5); assert.equal(focus(e), name); push(pad, 14, false); e.frame(); }
  pad.axes[0] = -1; e.frame(5); assert.equal(focus(e), 'PARROCO'); pad.axes[0] = 1; e.frame(5); assert.equal(focus(e), 'INQUISITORE');
  pad.axes[0] = 0; e.frame();
  push(pad, 0, true); e.frame(2);
  assert.equal(e.sb.game.config.cpu[1], 'inquisitore');
});

test('a picture that breaks half way, for a few frames, leaves no blow behind: the next one has the sparks that it would have had', async () => {
  const after = async (breaks) => {
    const e = await inFight(''), { state: s, log } = e.sb, { ctx } = e.game; Object.assign(s.fighters[0], { x: 400 }); Object.assign(s.fighters[1], { x: 480 }); let broken = 0;
    e.key('KeyJ'); e.until(() => log.some((x) => x.type === 'swing')); if (breaks) ctx.save = () => { broken += 1; throw new Error('broken'); };
    const { tick } = s; while (s.tick < tick + 10) { try { e.frame(); } catch (err) { assert.equal(err.message, 'broken'); } } delete ctx.save;
    assert.ok(log.some((x) => x.type === 'hit')); assert.equal(broken > 5, breaks); return calls(e, 1);
  };
  const whole = await after(false), n = await after(true); assert.ok(n <= whole, `${n} calls against ${whole}`);
});
test('a screen that stands still is drawn once, and again when something changes', async () => {
  const e = await boot({ hash: 'seed=1,touch' });
  await e.settle(); e.frame(3); assert.equal(calls(e, 60), 0, 'title');
  e.w = 800; e.h = 360; e.win.fire('resize'); assert.ok(calls(e, 1) > 0, 'another size'); assert.equal(calls(e, 60), 0);
  e.doc.fire('visibilitychange'); assert.ok(calls(e, 1) > 0, 'back from the background'); assert.equal(calls(e, 60), 0);
  e.game.fire('contextrestored'); assert.ok(calls(e, 1) > 0, 'the canvas was lost'); assert.equal(calls(e, 60), 0);

  const g = await inFight(',touch'), { center: c } = g.sb.layout.stick; let drawn = 0, ticks = 0, idle = 0; calls(g, 1);
  for (let i = 0; i < 120; i++) { const { tick } = g.sb.state, n = calls(g, 1, 1000 / 120), went = g.sb.state.tick > tick; ticks += went; drawn += n > 0; assert.equal(n > 0, went, 'a fight is drawn once for every tick'); if (!went && !idle++) { g.down(1, c.cx, c.cy); assert.ok(calls(g, 1, 0) > 0, 'but a thumb is seen at once'); g.up(1, c.cx, c.cy); calls(g, 1, 0); } }
  assert.ok(ticks >= 55 && ticks <= 65 && drawn === ticks, `${ticks} ticks, ${drawn} pictures in a second at 120 Hz`);
  g.key('KeyP'); g.frame(2); assert.equal(calls(g, 60), 0, 'pause');
  g.key('KeyP'); g.frame(1); assert.ok(calls(g, 1) > 0);
});

test('who has lost to the computer goes on with a press once its finisher is done; not in its three beats, not when a person has won, and not without a press', async () => {
  const after = async (cpu, winner, phase, press = true) => {
    const e = await inFight(cpu), s = e.sb.state; Object.assign(s, { phase, phaseTicks: 10, finish: { fatality: 'pacco_regalo', winner, beat: phase === 'finish' ? 0 : 3, results: [] } }); const n = e.sb.log.length;
    if (press) e.key('KeyJ'); e.ticks(3); return [s.phase, e.sb.log.slice(n).filter((x) => x.type === 'matchEnd').length, s.result?.fatality ?? null];
  };
  assert.deepEqual(await after(',cpu=parroco', 1, 'fatality'), ['matchEnd', 1, 'pacco_regalo']);
  for (const [why, ...how] of [['no press', ',cpu=parroco', 1, 'fatality', false], ['the three beats', ',cpu=parroco', 1, 'finish'], ['he has won', ',cpu=parroco', 0, 'fatality'], ['two people', '', 1, 'fatality'], ['two computers', ',cpu=parroco,cpu1=parroco', 1, 'fatality']]) assert.deepEqual(await after(...how), [how[2], 0, null], why);
});

test('on the glass the buttons go in the last picture of a finisher, and any finger skips it for who has lost to the computer: where a button was, on the stick, on the wall', async () => {
  const words = (e) => { e.log.length = 0; e.ticks(1); return e.log.filter(([k, text]) => k === 'fillText' && [T.btnPunch, T.btnKick].includes(text)).length; };
  for (const where of [(L) => [L.buttons.heavy.cx, L.buttons.heavy.cy], (L) => [L.stick.center.cx, L.stick.center.cy], (L) => [L.swipeZone.x + 2, L.swipeZone.y + 2]]) {
    const e = await inFight(',cpu=parroco,touch'), s = e.sb.state; assert.equal(words(e), 4);
    Object.assign(s, { phase: 'fatality', phaseTicks: 20, finish: { fatality: 'pacco_regalo', winner: 1, beat: 3, results: [] } });
    assert.equal(words(e), 0); assert.equal(s.phase, 'fatality', 'nobody has pressed');
    const [x, y] = where(e.sb.layout); e.down(1, x, y); e.ticks(2); assert.equal(s.phase, 'matchEnd'); e.up(1, x, y); assert.equal(words(e), 0, 'nor are they back before the next match');
  }
});

// What P9 cannot say, because it depends on the machine: how much the game asks of the canvas. The fight of P9, a
// frame every 5 ticks, calls and settings together. It goes up only in a commit that says why. Another fight (new
// numbers, another computer) moves it a little either way: look at the same fight before and after the drawing.
// 611.6 on the narrow stage. More: 23 for the wider sky, which has more stars that twinkle, 4 for the spot of the throw, 21 for the effects of
// another fight, with 24 hits in place of 19 (three calls for a drop of blood in the air, one for a stain).
// It was 661.6 until the rules of 2026-12: with them the same seed gives another fight, and what they draw is drawn only while it happens.
// 627.2 with them; less since a quick blow and a blow of a combo have no number of their own: 625.8. 2.9 more for the words of a blow that closes and of a body that comes down: 628.7.
// 23.2 more with a computer that goes on with its string: the drawing is the same, the fight has 21 hits in place of 13; the quietest frames and the fullest ask for as much as before.
// 1.8 more since the stable is a place as the others are (arenas/stable.js): each of its two lanterns is a picture of its own, which a blow can swing, and no longer
// paint on the wall. One call for each while it is on the screen, and nothing else.
// 3.5 more since its lanterns answer a blow that shakes the stage, as those of every place do (lights.js): while one swings it is turned about its hook, four calls,
// and while its flame is low a shade lies on it, two. Nothing at rest, nothing with less motion.
// 2.6 more since the strong blows are struck with something: four calls, one of them the picture, for the sack or the fish in a hand, for the present that comes out of the sack
// and for each fish on the ground, while they are there. The fight is the same; the fullest frame asks for 900, and it was 891.
// It moves with the computer (656.4 before it saw a throw from the wind-up): the drawing is the same, the same seed gives another fight.
const CALLS = 637.7;
test('the drawing of a fight does not grow', async () => {
  const e = await boot({ hash: 'autostart,cpu=parroco,cpu1=parroco,seed=3,touch' });
  await e.settle(); await e.sb.look; // the look of a fight is here from its first frame: the page asks for it later, and without it a fight is fewer calls
  let n = 0, frames = 0;
  while (e.sb.stats.ticks < 960) { n += calls(e, 1, 1000 / 12); frames += 1; }
  const each = Math.round((10 * n) / frames) / 10;
  assert.equal(each, CALLS, `${each} calls a frame`);
});

// From the title to the fight, by Enter, as a player goes: the code of the 3D has the time to come before it.
async function byThePages(e) { for (let i = 0; i < 5; i++) await e.settle(); while (e.sb.screen !== 'fight') { e.key('Enter'); e.frame(2); await e.settle(); } e.until(() => e.sb.state.phase === 'fight'); }
const choices = (e) => { e.key('Escape'); return e.buttons().filter((b) => b.startsWith('GRAFICA')); };

test('a browser that has no WebGL 2: the match is painted, as ever, and there is nothing to choose', async () => {
  await import('../../src/render/figures/solid.js'); const said = console.error; console.error = () => {}; // Three.js says it too
  try {
    const e = await boot({ hash: 'seed=1,cpu=off,p1=babbo,p2=babbo,figures=3d' }); await byThePages(e);
    assert.equal(e.sb.solid, null); assert.ok(calls(e, 5) > 500); assert.deepEqual(choices(e), []); assert.ok(e.buttons().includes('COMANDI'));
  } finally { console.error = said; }
  const painted = await inFight(''); assert.equal(painted.sb.solid, null); assert.deepEqual(choices(painted), [], 'nor where the page says painted');
});

test('who pays for what comes (Save-Data) is painted until he says otherwise; what he has chosen counts more, and nothing of the 3D is asked for before', async () => {
  await import('../../src/render/figures/solid.js'); const said = console.error, tried = []; console.error = (...a) => tried.push(a);
  try {
    const local = new Map(), open = async (more) => { const e = await boot({ hash: 'seed=1,cpu=off,p1=babbo,p2=babbo,figures=3d', local, ...more }); await byThePages(e); return e; };
    const e = await open({ connection: { saveData: true } }); assert.deepEqual(choices(e), ['GRAFICA: DIPINTA']); assert.equal(tried.length, 0); assert.equal(local.get('sb-detail'), undefined, 'he has chosen nothing');
    e.button('GRAFICA: DIPINTA').click(); assert.equal(local.get('sb-detail'), 'yes'); assert.ok(e.buttons().includes('GRAFICA: ALTA (DAL PROSSIMO)')); for (let i = 0; i < 5; i++) await e.settle(); assert.equal(tried.length, 0, 'this match stays as it began');
    e.button('ESCI').click(); await byThePages(e); assert.ok(tried.length > 0, 'the next one asks for it'); assert.deepEqual(choices(e), [], 'and here there is none');
    tried.length = 0; await open({ connection: { saveData: true } }); assert.ok(tried.length > 0, 'he had chosen it');
    tried.length = 0; local.set('sb-detail', 'painted'); assert.deepEqual(choices(await open({})), ['GRAFICA: DIPINTA']); assert.equal(tried.length, 0);
  } finally { console.error = said; }
});

test('GRAFICA: three values, in the pause and after a match, where there is any 3D; who saw a match in 3D go by fits and starts is told of the next one down', async () => {
  const e = await inFight(''), { buildPage, SCREENS } = await import('../../src/app/screens.js'), { createOptions } = await import('../../src/app/options.js'), kept = new Map(), changed = []; assert.ok(e);
  const options = createOptions({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, (name) => changed.push(name), { detail: ['yes', 'no', 'painted'] });
  const texts = (screen, { able = true, ...more } = {}) => { const all = [], walk = (x) => { all.push(x); for (const c of x.children ?? []) walk(c); }; walk(buildPage(SCREENS[screen], { game: { page: screen, config: { chars: ['babbo', 'babbo'], cpu: [null, null] }, result: { winner: 0 } }, act() {}, fine: true, open() {}, options, renderer: { able }, ...more })); return all; };
  const said = (screen, more) => texts(screen, more).map((x) => x.textContent), told = () => said('result', { solid: true, slow: true }).filter((t) => t?.startsWith('Va a scatti'));
  for (const screen of ['pause', 'result']) { assert.ok(!said(screen, { able: false, slow: true }).some((t) => /GRAFICA/.test(t)), screen); for (const [solid, says] of [[true, 'GRAFICA: ALTA'], [false, 'GRAFICA: ALTA (DAL PROSSIMO)']]) assert.ok(said(screen, { solid }).includes(says), `${screen}: ${says}`); }
  assert.ok(!said('result', { slow: true }).some((t) => /scatti/.test(t)), 'a painted match has nothing under it'); assert.ok(!said('result', { solid: true }).some((t) => /scatti/.test(t)));
  assert.deepEqual(told(), ['Va a scatti? Prova GRAFICA: LEGGERA']);
  const at = (solid, says) => { const b = texts('pause', { solid }).find((x) => x.textContent === says); assert.ok(b, says); return b; }, b = at(true, 'GRAFICA: ALTA'); b.click(); assert.equal(b.textContent, 'GRAFICA: LEGGERA'); assert.deepEqual([kept.get('sb-detail'), changed], ['no', ['detail']]);
  assert.deepEqual(told(), ['Va a scatti? Prova GRAFICA: DIPINTA']); b.click(); assert.equal(b.textContent, 'GRAFICA: DIPINTA (DAL PROSSIMO)', 'this match is in 3D'); assert.equal(kept.get('sb-detail'), 'painted'); assert.deepEqual(told(), [], 'he has chosen it already');
  const p = at(false, 'GRAFICA: DIPINTA'); b.click(); assert.equal(b.textContent, 'GRAFICA: ALTA'); p.click(); assert.equal(p.textContent, 'GRAFICA: LEGGERA (DAL PROSSIMO)', 'this one is painted'); p.click(); assert.equal(p.textContent, 'GRAFICA: DIPINTA');
});

test('one name of the credits is a link, the only one there is: in a page of its own, which is told nothing of this one; the arrows and the pad go past it, and who gets to it with Tab opens it as in any page', async () => {
  const pad = newPad(), e = await boot({ hash: 'seed=1', coarse: false, pads: () => [pad] }), push1 = (i) => { push(pad, i, true); e.frame(2); push(pad, i, false); e.frame(2); }, links = () => e.ui.querySelectorAll('a');
  e.frame(2); assert.equal(links().length, 0); e.button(T.credits_btn).click(); const [a] = links(); assert.equal(links().length, 1);
  assert.deepEqual([a.textContent, a.href, a.target, a.rel], ['IvoErMejo', 'https://allmylinks.com/ivo-grimaldi', '_blank', 'noopener noreferrer']);
  assert.deepEqual(e.ui.querySelectorAll('li').map((li) => li.textContent || li.children.map((x) => x.textContent).join('')), T.credits, 'and every line says what it said');
  for (const go of [() => e.key('ArrowUp'), () => e.key('ArrowDown'), () => push1(12), () => push1(13)]) { go(); assert.equal(focus(e), T.back); }
  a.focus(); for (const code of ['Enter', 'NumpadEnter']) assert.equal(e.key(code).defaultPrevented, false, `${code} is for the browser`); e.key('Space'); assert.equal(links()[0], a, 'none of them goes back');
  e.key('ArrowDown'); assert.equal(focus(e), T.back); assert.equal(e.key('Enter').defaultPrevented, true); assert.equal(links().length, 0);
});

test('every screen of the flow has an entry in the table, with a page or a reason not to; who has MOSSE says whose card it is', async () => {
  const e = await boot({ hash: 'seed=1,cpu=off', coarse: false }), { SCREENS, SHEETS } = await import('../../src/app/screens.js');
  assert.deepEqual(Object.keys(SCREENS).sort(), [...e.sb.game.screens, 'pause'].sort());
  for (const [name, one] of Object.entries({ ...SCREENS, ...SHEETS })) assert.ok(one.page || one.whole || one.plays, name);
  for (const one of Object.values(SHEETS)) assert.ok(one.back);
  for (const name of ['select', 'opponent', 'pause']) { const [who, first] = SCREENS[name].card({ config: { chars: ['gesu', 'bue'] } }); assert.deepEqual([who, first], name === 'opponent' ? ['bue', 'who'] : ['gesu', name === 'pause' ? 'moves' : 'who']); }
});
test('the climb is over: the page of his name opens, and stays, also if a frame lasts as long as many ticks', async () => {
  for (const ms of [1000 / 60, 100]) {
    let asked = 0; const e = await boot({ hash: 'seed=1', coarse: false, canonical: 'http://x/', fetch: async (url) => { if (url === '/scores') asked += 1; return { ok: true, status: 200, text: async () => '', json: async () => ({ ladder: {}, duel: {} }) }; } }), s = () => e.sb.state;
    await e.map(); e.key('Enter'); for (const b of ['SCALA SANTA', 'AVANTI', 'BOTTE!']) e.button(b).click(); e.until(() => s().phase === 'fight');
    for (let i = 0; !asked; i++) { if (i > 500) throw new Error('nobody asks for the board'); await e.settle(); } await e.settle();
    s().fighters[1].hp = 0; e.until(() => e.sb.log.some((x) => x.type === 'roundEnd')); assert.equal(e.sb.screen, 'fight');
    Object.assign(s(), { phase: 'matchEnd', phaseTicks: 119, result: { winner: 1, fatality: null, forgiven: false } }); e.frame(3, ms);
    assert.equal(e.sb.screen, 'result'); assert.ok(e.sb.done.points > 0); assert.equal(e.ui.querySelectorAll('input').length, 1, `frames of ${Math.round(ms)} ms`);
  }
});
