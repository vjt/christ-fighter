import { expect } from '@playwright/test';
import { boot, endMatch, mapHere, press, sb, shot } from './helpers.js';
import { go, hold, withClock } from './clock.shared.js';
import { readable } from './commands.shared.js';
import { cpuInput } from '../../src/ai/cpu.js';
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
// A server of the board, `box.status` and `box.board`: nothing of these tests goes to the real one.
export async function fakeScores(page, more) {
  const box = { status: 200, board: full(), place: 3, sent: [], ...more };
  await page.route('**/scores', async (route) => {
    const r = route.request(); if (box.status === 0) { await route.abort(); return; }
    if (r.method() === 'GET') { await route.fulfill({ status: 200, json: box.board }); return; }
    const said = r.postDataJSON(); box.sent.push(said); await route.fulfill(box.status === 200 ? { status: 200, json: { name: said.name, place: box.place, points: box.points, board: box.board } } : { status: box.status });
  });
  return box;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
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
  box.points = await sb(page, () => window.__sb.done.points); box.status = 0; await button(page, 'INVIA').click(); await expect(page.getByText('Non c’è rete')).toBeVisible(); await readable(page, `${tag}-name-waits`); box.status = 200;
  await expect(page.locator('.board li.mine')).toBeVisible({ timeout: 15_000 }); await expect(page.locator('.board li')).toHaveCount(11); await readable(page, `${tag}-his-line`); expect(box.sent.at(-1)).toMatchObject({ name: 'Don Giuseppe', mode: 'ladder', saint: 'babbo', level: 'parroco', from: 0 });
  box.points += 1000; await sb(page, () => { window.__sb.done.sent = false; }); await button(page, 'INDIETRO').click(); await button(page, 'SUL TABELLONE').click(); await expect(field).toHaveValue('Don Giuseppe'); await button(page, 'INVIA').click();
  await expect(page.getByText('Il tuo meglio resta quello di prima.')).toBeVisible(); await expect(page.locator('.board li')).toHaveCount(10); await readable(page, `${tag}-his-best`);
  await button(page, 'INDIETRO').click(); await expect(button(page, 'RIPROVA')).toBeVisible(); await readable(page, `${tag}-result`); expect(errors.filter((e) => !/ERR_FAILED|Load failed|network|Failed to load/i.test(e))).toEqual([]);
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
