import { expect } from '@playwright/test';
import { boot, endMatch, mapHere, press, sb, shot, touchDriver } from './helpers.js';
import { go, hold, withClock } from './clock.shared.js';
import { readable } from './commands.shared.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { WORDS } from '../../src/app/board.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { hashState } from '../../src/sim/hash.js';
import { judge, TICKS } from '../../src/sim/judge.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { wordsOf } from '../../src/sim/words.js';

// Names as people write them: the widest letters, a long one, an emoji, another writing, one that would be a tag.
const NAMES = ['WWWWWWWWWWWWWWWW', 'Don Giuseppe', 'Zoë 🐑', 'Il Gran Fariseo', '<b>Gino</b>', 'مريم', 'Re Magio 77', '聖ニコラウス', 'ggggjjjjppppqqqq', 'Pina'], LEVELS = ['chierichetto', 'parroco', 'inquisitore'];
const ten = (most, step) => ({ lines: NAMES.map((name, i) => [name, ROSTER_ORDER[i % 6], most - step * i]), from: 0 }), each = (make) => Object.fromEntries(LEVELS.map((l) => [l, make(l)]));
export const full = () => ({ ladder: each((l) => (l === 'parroco' ? ten(9_876_500, 91_300) : l === 'inquisitore' ? { lines: [], from: 0 } : ten(1_136_000, 7_100))), duel: each((l) => (l === 'inquisitore' ? {} : Object.fromEntries(ROSTER_ORDER.map((id, i) => [id, ten(499_000 - 1300 * i, 9_700)])))) });
// A server of the board, `box.status`, `box.of(what was sent)` if it is not the same for all, and `box.board`: nothing of these tests goes to the real one.
export async function fakeScores(page, more) {
  const box = { status: 200, board: full(), place: 3, sent: [], ...more };
  await page.route('**/scores', async (route) => {
    const r = route.request(); if (box.status === 0) { await route.abort(); return; }
    if (r.method() === 'GET') { await route.fulfill({ status: 200, json: box.board }); return; }
    const said = r.postDataJSON(), status = box.of?.(said) ?? box.status; box.sent.push(said); await route.fulfill(status === 200 ? { status: 200, json: { name: said.name, place: box.place, points: box.points, board: box.board } } : { status });
  });
  return box;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
// The board with something said under its lines: they give their place in the next frame, and then all of it is on the screen.
async function whole(page, name) { await expect.poll(() => page.locator('.board .list').evaluate((l) => l.scrollHeight - l.clientHeight), name).toBeLessThanOrEqual(1); await readable(page, name); }
// The title, and both pages of the board, each size: all of it is on the screen, no word is small or on another.
export async function thePages(page, sizes, touch = '') {
  await fakeScores(page); await page.setViewportSize(sizes[0]); const { errors } = await boot(page, `${touch}seed=1`); await page.waitForFunction(() => window.__sb.artReady);
  for (const size of sizes) { // each picture of its own size
    const tag = `board-${size.width}`; await page.setViewportSize(size); await page.waitForTimeout(300); await readable(page, `${tag}-title`);
    await button(page, 'TABELLONE').click(); await expect(page.locator('.board li')).toHaveCount(10); await readable(page, `${tag}-ladder`);
    await button(page, 'SFIDE').click(); await expect(page.locator('.board li')).toHaveCount(10); await readable(page, `${tag}-duels`); await button(page, 'Chi ha battuto L’Asinello').click(); await readable(page, `${tag}-duels-asinello`);
    await button(page, 'INQUISITORE').click(); await expect(page.getByText('Ancora nessuno. Il primo posto è libero.')).toBeVisible(); await readable(page, `${tag}-nobody`);
    await button(page, 'PARROCO').click(); await button(page, 'TUTTI').click(); await button(page, 'SCALA SANTA').click(); await button(page, 'INDIETRO').click(); await expect(button(page, 'TOCCA PER INIZIARE').or(button(page, 'PREMI UN TASTO'))).toBeVisible();
  }
  expect(errors).toEqual([]);
}
// As many saints as there may be one day, `n`: those that there are, and copies of them, made here alone. Their faces are as large as a finger, none is lost, and the last one is found by finger and by keys.
export async function theFaces(page, n, size, touch = '') {
  const change = async (file, was, now) => page.route(`**/src/${file}.js`, async (route) => { const r = await route.fetch(), text = await r.text(); expect(text).toMatch(was); await route.fulfill({ response: r, body: text.replace(was, now) }); });
  const many = [...ROSTER_ORDER, ...ROSTER_ORDER.map((id) => `${id}-copy`)].slice(0, n); expect(many.length).toBe(n);
  await change('data/roster', /export const ROSTER_ORDER = \[[^\]]*\]/, `export const ROSTER_ORDER = ${JSON.stringify(many)}`); await change('render/face', 'export function paintFace(cv, id) {', "export function paintFace(cv, id) { id = id.replace('-copy', '');");
  await fakeScores(page); await page.setViewportSize(size); const { errors } = await boot(page, `${touch}seed=1`); await page.waitForFunction(() => window.__sb.artReady); const tag = `board-${size.width}-of-${n}`;
  const faces = page.locator('.board .faces button'), last = faces.last(), top = () => page.locator('.board .faces').evaluate((f) => f.scrollTop);
  // By how much who is chosen is out of sight, up or down; and where the faces stand. The page is made again at a press, and they stand where they have to from the next frame on.
  const out = () => page.evaluate(() => { const f = document.querySelector('.board .faces'), on = f.querySelector('[aria-pressed="true"]'), a = f.getBoundingClientRect(), b = on?.getBoundingClientRect(); return { over: on ? Math.max(a.top - b.top, b.bottom - a.bottom) : null, scroll: [f.scrollTop, f.scrollHeight, f.clientHeight] }; });
  const inSight = async (when) => { await expect.poll(async () => (await out()).over, `${tag}, ${when}`).toBeLessThanOrEqual(0); console.log('FACES', tag, when, JSON.stringify(await out())); };
  await button(page, 'TABELLONE').click(); await button(page, 'SFIDE').click(); await expect(faces).toHaveCount(n); await readable(page, tag);
  const seen = await page.evaluate(() => { const box = (e) => { const { left, top, right, bottom, width, height } = e.getBoundingClientRect(); return { left, top, right, bottom, width, height }; }; return { strip: box(document.querySelector('.board .faces')), list: box(document.querySelector('.board .list')), faces: [...document.querySelectorAll('.board .faces button')].map(box), page: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight] }; });
  console.log('FACES', tag, JSON.stringify({ strip: seen.strip, one: seen.faces[0] })); expect(seen.page).toEqual([size.width, size.height]); expect(seen.strip.left).toBeGreaterThanOrEqual(seen.list.right); expect(seen.strip.bottom).toBeLessThanOrEqual(size.height); expect(seen.strip.right).toBeLessThanOrEqual(size.width);
  for (const [i, f] of seen.faces.entries()) { expect(f.width).toBeGreaterThanOrEqual(44); expect(f.height).toBeGreaterThanOrEqual(44); if (i) expect(f.top).toBeGreaterThanOrEqual(seen.faces[i - 1].bottom); }
  await button(page, 'TUTTI').focus(); for (let i = 0; i < n; i++) await page.keyboard.press('ArrowDown'); await expect(last).toHaveAttribute('aria-pressed', 'true'); await readable(page, `${tag}-last`); await inSight('by keys');
  const stood = await top(); await button(page, 'CHIERICHETTO').click(); await expect(button(page, 'CHIERICHETTO')).toHaveAttribute('aria-pressed', 'true'); await expect.poll(top).toBe(stood); await inSight('another page'); // the page is another one, the faces have not moved
  await button(page, 'TUTTI').click(); await expect(button(page, 'TUTTI')).toHaveAttribute('aria-pressed', 'true');
  if (touch && seen.faces.at(-1).bottom > seen.strip.bottom) { // and by finger, from the first one
    await page.locator('.board .faces').evaluate((f) => { f.scrollTop = 0; }); const x = (seen.strip.left + seen.strip.right) / 2;
    for (let i = 0; i < 8 && !(await last.evaluate((b) => b.getBoundingClientRect().bottom <= document.querySelector('.board .faces').getBoundingClientRect().bottom + 0.5)); i++) await touchDriver(page).swipe(x, seen.strip.bottom - 20, x, seen.strip.top + 20);
    await expect(button(page, 'TUTTI')).toHaveAttribute('aria-pressed', 'true'); await last.tap(); await expect(last).toHaveAttribute('aria-pressed', 'true'); await inSight('by finger');
  }
  expect(errors).toEqual([]);
}
// A climb that ends at its first rung: the points over the clock in the match, his name, over the keyboard too, the page without a net, his line, and the result with its button.
export async function theName(page, size, touch = '') {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a window that is full screen cannot be made smaller
  const box = await fakeScores(page, { place: 37 }), tag = `board-${size.width}`; await page.setViewportSize(size); const { errors } = await boot(page, `${touch}seed=1`); await page.waitForFunction(() => window.__sb.artReady);
  await press(page, touch ? 'TOCCA PER INIZIARE' : 'PREMI UN TASTO'); await mapHere(page); await press(page, 'SCALA SANTA', 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  const falls = async (i) => { await sb(page, (n) => { window.__sb.state.fighters[n].hp = 0; }, i); await page.waitForFunction((n) => window.__sb.log.some((e) => e.type === 'roundEnd' && e.winner === 1 - n), i); }; // the points of a round come with its end
  await falls(1); await page.waitForFunction(() => window.__sb.state.round === 2 && window.__sb.state.phase === 'fight' && window.__sb.state.phaseTicks > 40); await shot(page, `${tag}-hud`);
  await falls(0);
  await endMatch(page, 1); await page.waitForFunction(() => window.__sb.screen === 'result'); const field = page.locator('#ui input'); expect(errors).toEqual([]); await expect(field).toBeVisible(); expect(await sb(page, () => window.__sb.done.points)).toBeGreaterThan(0); await readable(page, `${tag}-name`);
  await field.fill('Don Giuseppe'); await page.setViewportSize({ width: size.width, height: 150 }); await page.waitForTimeout(300);
  for (const el of [field, button(page, 'INVIA'), button(page, 'INDIETRO')]) { const r = await el.boundingBox(); expect(r.y >= 0 && r.y + r.height <= 150, JSON.stringify(r)).toBe(true); }
  await page.screenshot({ path: `test-results/screens/${touch ? 'phone' : 'desktop'}-${tag}-name-keyboard.png` }); await page.setViewportSize(size);
  box.points = await sb(page, () => window.__sb.done.points); box.status = 0; await button(page, 'INVIA').click(); await expect(page.getByText('Non c’è rete')).toBeVisible(); await whole(page, `${tag}-name-waits`); box.status = 200;
  await expect(page.locator('.board li.mine')).toBeVisible({ timeout: 15_000 }); await expect(page.locator('.board li')).toHaveCount(11); await readable(page, `${tag}-his-line`); expect(box.sent.at(-1)).toMatchObject({ name: 'Don Giuseppe', mode: 'ladder', saint: 'babbo', level: 'parroco', from: 0 });
  const again = async () => { await sb(page, () => { window.__sb.done.sent = false; }); await button(page, 'INDIETRO').click(); await button(page, 'SUL TABELLONE').click(); await expect(field).toHaveValue('Don Giuseppe'); await button(page, 'INVIA').click(); };
  await sb(page, () => { Storage.prototype.setItem = () => { throw new Error('no room'); }; }); box.status = 0; await again(); await expect(page.getByText(WORDS.loose)).toBeVisible(); await whole(page, `${tag}-no-room`); box.status = 200; await expect(page.getByText(WORDS.loose)).toHaveCount(0, { timeout: 15_000 });
  box.points += 1000; await again();
  await expect(page.getByText('Il tuo meglio resta quello di prima.')).toBeVisible(); await expect(page.locator('.board li')).toHaveCount(10); await whole(page, `${tag}-his-best`);
  await button(page, 'INDIETRO').click(); await expect(button(page, 'RIPROVA')).toBeVisible(); await readable(page, `${tag}-result`); expect(errors.filter((e) => !/ERR_FAILED|Load failed|network|Failed to load/i.test(e))).toEqual([]);
}

// What is said of what waits, on the smallest pages too: all of it is on the screen, and the lines give it the place. `n` results wait, `last`: the board that was seen last is here.
export async function theWaits(page, sizes, touch = '') {
  const box = await fakeScores(page), list = page.locator('.board .list'), wait = (i) => ({ points: 1000, said: { build: '0123456789ab', name: 'Don Giuseppe', mode: i % 2 ? 'duel' : 'ladder', saint: 'babbo', level: 'parroco', ...(i % 2 ? { rival: 'bue' } : { from: 0 }), matches: [[i, '0*5']] } });
  const visit = async (n, last, how) => { delete box.of; Object.assign(box, how); await page.evaluate(([waits, board]) => { localStorage.clear(); localStorage.setItem('sb-notice', 'yes'); localStorage.setItem('sb-name', 'Don Giuseppe'); if (board) localStorage.setItem('sb-board', board); for (const [i, one] of waits.entries()) localStorage.setItem(`sb-wait ${10 + i}`, JSON.stringify(one)); }, [Array.from({ length: n }, (_, i) => wait(i)), last ? JSON.stringify(full()) : null]); await page.reload(); await page.waitForFunction(() => window.__sb?.artReady && window.__sb.map === 'here'); };
  await page.setViewportSize(sizes[0]); await boot(page, `${touch}seed=1`);
  for (const size of sizes) {
    const tag = `waits-${size.width}`, says = async (what, ...words) => { for (const w of words) await expect(list).toContainText(w); await whole(page, `${tag}-${what}`); return page.locator('.board li').count(); }; await page.setViewportSize(size);
    await visit(0, false, { status: 0 }); await button(page, 'TABELLONE').click(); await expect(button(page, 'RIPROVA')).toBeVisible(); await says('blind', WORDS.noNet);
    await visit(12, true, { status: 0 }); await button(page, 'TABELLONE').click(); expect(await says('many', WORDS.noNet, WORDS.before, `12 ${WORDS.many}`)).toBeGreaterThanOrEqual(6); await button(page, 'SFIDE').click(); await says('many-duels', WORDS.noNet, WORDS.before, `12 ${WORDS.many}`);
    await visit(1, true, { status: 503 }); await button(page, 'TABELLONE').click(); await says('silent', WORDS.silent, WORDS.one);
    await visit(2, true, { status: 403 }); await button(page, 'TABELLONE').click(); await expect(button(page, 'CAMBIA NOME')).toBeVisible(); await says('name', WORDS.badName); await button(page, 'CAMBIA NOME').click(); await expect(page.locator('#ui input')).toHaveValue('Don Giuseppe'); await readable(page, `${tag}-name-again`);
    await visit(6, true, { status: 200, place: 37, points: 1000, of: ({ matches: [[i]] }) => [410, 422, 410][i] }); await expect.poll(() => sb(page, () => Object.keys(localStorage).filter((k) => k.startsWith('sb-wait ')).length)).toBe(0); await button(page, 'TABELLONE').click(); await expect(page.locator('.board li.mine')).toHaveCount(1); await says('went', `${WORDS.came} 3.`, `${WORDS.tooOld} 2.`, `${WORDS.unbelieved} 1.`);
  }
}

// What the page plays is what Node plays: a climb with a pause, frames that last too long, the phone upright and a look that comes late, and what is kept of it gives in Node the same match, tick by tick, and the points that were shown.
export async function theSameMatch(page, { upright = true } = {}) {
  await withClock(page); await fakeScores(page); let late = true; await page.route('**/src/app/tape.js', async (r) => { if (late) { late = false; await new Promise((done) => { setTimeout(done, 1500); }); } await r.continue(); });
  await boot(page, 'cpu=chierichetto,seed=1'); const toRung = async (...first) => { await mapHere(page); await press(page, ...first, 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight'); };
  const start = async () => { await page.keyboard.press('Enter'); await toRung('SCALA SANTA'); };
  await start(); await hold(page); await page.keyboard.down('KeyJ'); await go(page, 240); await page.keyboard.up('KeyJ'); await page.reload(); await page.waitForFunction(() => window.__sb); // what was begun is gone with its page
  await start(); await hold(page);
  let dice = 5; const roll = (n) => { dice = (Math.imul(dice, 1103515245) + 12345) >>> 0; return (dice >>> 16) % n; }, KEYS = ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'KeyJ', 'KeyJ', 'KeyK', 'KeyL'], seen = [], at = () => sb(page, () => window.__sb.screen);
  // `n`: ticks that the page is late, all in one frame. It plays no more than it can of them.
  const tick = async (n) => { const now = await sb(page, async (k) => { const { hashState: hash } = await import(new URL('src/sim/hash.js', document.baseURI).href), b = window.__sb, { state } = b; window.__clock.go(k); return b.screen === 'fight' && b.state === state ? { seed: state.config.seed, tick: state.tick, hash: hash(state) } : null; }, n); if (now) seen.push(now); };
  for (let i = 0; i < 3000 && (await at()) === 'fight'; i++) {
    const key = i < 150 ? KEYS[roll(KEYS.length)] : null; if (key) await page.keyboard.down(key); await tick([1, 3, 7, 12, 40][roll(5)]); if (key && roll(3)) await page.keyboard.up(key); if (i === 150) for (const k of new Set(KEYS)) await page.keyboard.up(k);
    if (i === 20) { await page.keyboard.press('Escape'); await tick(12); await tick(12); expect(await sb(page, () => window.__sb.paused)).toBe(true); await page.keyboard.press('Escape'); await tick(1); }
    if (i === 60 && upright) { const size = page.viewportSize(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await tick(12); await tick(12); await page.setViewportSize(size); await page.waitForTimeout(300); if (await sb(page, () => window.__sb.paused)) { await page.keyboard.press('Escape'); await tick(1); } }
  }
  if ((await at()) === 'rung') { await toRung(); for (let i = 0; i < 3000 && (await at()) === 'fight'; i++) await tick(12); } // he stands there, and has lost
  expect(await at()).toBe('result'); const done = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.done))); expect(done.from).toBe(0); expect(judge(done)).toBe(done.points);
  const known = new Map(); for (const [i, [seed, text]] of done.matches.entries()) {
    const state = createMatch({ chars: [done.saint, done.ladder.rungs[i]], cpu: [null, done.level], seed }), words = wordsOf(text, TICKS); let still = 0;
    for (let k = 0; k < words.length || still < 130; k++) { if (k >= words.length) still += 1; step(state, [words[k] ?? 0, cpuInput(state, 1)]); known.set(`${seed} ${state.tick}`, hashState(state)); }
  }
  expect(seen.length).toBeGreaterThan(150); expect(seen.filter((s) => known.get(`${s.seed} ${s.tick}`) !== s.hash)).toEqual([]);
}
