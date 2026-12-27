import fs from 'node:fs';
import path from 'node:path';
import { expect, test as plain } from '@playwright/test';
import { createServer } from '../../server/scores.mjs';
import { WORDS } from '../../src/app/board.js';
import { WORDS as OFFLINE } from '../../src/app/offline.js';
import { climb, first, fought } from '../helpers/climb.js';
import { hold, leave, withClock } from './clock.shared.js';
import { press, sb, shot } from './helpers.js';
import { open, serve, versions, visit } from './offline.shared.js';

// What is played without a network, in a real browser and before the server that there is (server/scores.mjs), here: nothing of this goes to the real one.
const FLAGS = 'touch,seed=1,figures=painted', button = (page, name) => page.getByRole('button', { name, exact: true }), under = (page) => page.locator('.board .list');
const waits = (page) => sb(page, () => Object.keys(localStorage).filter((k) => k.startsWith('sb-wait ')).sort().map((k) => JSON.parse(localStorage.getItem(k))));
// The board of the site: all the builds that were ever out are in the folder of the second version. `lines()`: what is on it.
function realScores() {
  const dir = fs.mkdtempSync(path.join(plain.info().outputPath(), '..', 'scores-')), file = path.join(dir, 'scores.json'), server = createServer({ file, builds: path.join(versions().two, 'b') });
  return { take: (req, res) => server.emit('request', req, res), lines: () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).lines.map((l) => [l.mode, l.name, l.points]).sort() : []) };
}
// In the page, whose clock is held: a match to its end, with the keys that the computer would press at the level `as`; null: he stands there.
function plays(as) {
  return (async () => {
    const at = new URL(`b/${window.__sb.version}/src/`, document.baseURI).href, { cpuInput } = await import(`${at}ai/cpu.js`), { IN } = await import(`${at}sim/constants.js`), HELD = [[IN.LEFT, 'KeyA'], [IN.RIGHT, 'KeyD'], [IN.UP, 'KeyW'], [IN.DOWN, 'KeyS']], PRESSED = [[IN.LIGHT, 'KeyJ'], [IN.HEAVY, 'KeyK'], [IN.LOW_LIGHT, 'KeyN'], [IN.LOW_HEAVY, 'KeyM'], [IN.SPECIAL, 'KeyL'], [IN.SUPER, 'KeyB']];
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code })), down = new Set(), hold = (code, on) => { if (down.has(code) !== on) { key(on ? 'keydown' : 'keyup', code); if (on) down.add(code); else down.delete(code); } }; let rng = 3, ai = null, round = 0;
    for (let n = 1; window.__sb.screen === 'fight'; n++) {
      const { state } = window.__sb; let word = 0; if (state.round !== round) { ({ round } = state); ai = null; }
      if (as) { const [me, him] = state.fighters, mine = { ...me, ai }, seen = { ...state, rng, fighters: [mine, him], config: { ...state.config, cpu: [as, state.config.cpu[1]] } }; word = cpuInput(seen, 0); ({ rng } = seen); ({ ai } = mine); }
      for (const [bit, code] of HELD) hold(code, !!(word & bit)); for (const [bit, code] of PRESSED) if (word & bit) { key('keydown', code); key('keyup', code); }
      window.__clock.go(as ? 1 : 12); if (n % 300 === 0) await new Promise((r) => { setTimeout(r, 0); });
    }
    for (const [, code] of HELD) hold(code, false);
  })();
}
async function match(page, as) { await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 }); await hold(page); await sb(page, plays, as); await leave(page); }

// `test`: with a context of its own, for a browser that needs one (disk.shared.js).
export function waitsTests(name, test = plain) {
  let s = null; test.beforeEach(async ({ context }) => { await withClock(context); await context.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); }); test.afterEach(() => { s?.end(); s = null; }); test.describe.configure({ timeout: 240_000 });

  test(`a duel and a climb without a network: they wait, also when the game is closed, the board is broken, a new version is out and SENZA RETE is thrown away; then both are on the board: ${name}`, async ({ context }) => {
    s = await serve(versions().one); const scores = realScores(); s.scores = scores.take; let page = await visit(context, s, null, FLAGS); await open(page); await button(page, new RegExp(OFFLINE.take)).click(); await expect(page.getByText(OFFLINE.ready)).toBeVisible({ timeout: 90_000 });
    await s.cut(); page = await visit(context, s, page, FLAGS); await page.waitForFunction(() => window.__sb.map === 'here'); await press(page, 'TOCCA PER INIZIARE', 'CHIERICHETTO', 'SFIDA', 'BOTTE!', 'BOTTE!'); await match(page, 'inquisitore'); const points = () => sb(page, () => window.__sb.done.points), all = [];
    await expect(page.locator('#ui input')).toBeVisible(); all.push(['duel', 'Gino', await points()]); await page.locator('#ui input').fill('Gino'); await button(page, WORDS.send).click(); await expect(under(page)).toContainText(`${WORDS.noNet} ${WORDS.one}`); await shot(page, `waits-one-${name}`); expect(await waits(page)).toHaveLength(1);
    await button(page, 'INDIETRO').click(); await press(page, 'CAMBIA SANTO', 'SCALA SANTA', 'AVANTI', 'BOTTE!'); await match(page, 'inquisitore'); await press(page, 'AVANTI', 'BOTTE!'); await match(page, null); await expect(under(page)).toContainText(`${WORDS.noNet} 2 ${WORDS.many}`); all.unshift(['ladder', 'Gino', await points()]); all.sort();
    const kept = await waits(page); expect(kept.map(({ said }) => [said.build, said.name, said.mode, said.matches.length])).toEqual([['111111111111', 'Gino', 'duel', 1], ['111111111111', 'Gino', 'ladder', 2]]);
    page = await visit(context, s, page, FLAGS); await button(page, 'TABELLONE').click(); await expect(under(page)).toContainText(`${WORDS.noNet} 2 ${WORDS.many}`); await shot(page, `waits-again-${name}`); expect(page.errors).toEqual([]);
    s.scores = (req, res) => { req.resume(); res.writeHead(503); res.end(); }; await s.back(); page = await visit(context, s, page, FLAGS); await button(page, 'TABELLONE').click(); await expect(under(page)).toContainText(`${WORDS.silent} 2 ${WORDS.many}`); await button(page, 'INDIETRO').click();
    await open(page); await button(page, OFFLINE.away).click(); await expect(page.getByText(OFFLINE.none)).toBeVisible({ timeout: 30_000 }); expect(await waits(page)).toEqual(kept);
    s.scores = scores.take; s.root = versions().two; page = await visit(context, s, page, FLAGS); expect(await sb(page, () => window.__sb.version)).toBe('222222222222'); await expect.poll(() => waits(page), { timeout: 30_000 }).toEqual([]); expect(scores.lines()).toEqual(all);
    await button(page, 'TABELLONE').click(); await expect(page.locator('.board li.mine')).toContainText('Gino'); await expect(under(page)).toContainText(`${WORDS.came} 2.`); await shot(page, `waits-came-${name}`); expect(page.errors).toEqual([]);
  });

  test(`the answer does not come, and the page is closed; then two pages are open at once: one line of each, and nothing more is asked for: ${name}`, async ({ context }) => {
    s = await serve(versions().one); const scores = realScores(), won = first((seed) => fought({ saint: 'bue', rival: 'asinello', seed }), (one) => one.state.result.winner === 0), stairs = first((seed) => climb({ saint: 'bue', as: 'parroco', seed }), ({ all, top }) => !top && all.length >= 2);
    let taken = 0; s.scores = (req, res) => { if (req.method === 'POST') { res.writeHead = () => res; res.end = () => { taken += 1; req.socket.destroy(); }; } scores.take(req, res); }; let page = await visit(context, s, null, FLAGS);
    await sb(page, (both) => { for (const [i, { points, ...played }] of both.entries()) localStorage.setItem(`sb-wait ${i}`, JSON.stringify({ points, said: { build: '111111111111', name: 'Gino', ...played } })); }, [{ points: won.worth, ...won.duel }, { points: stairs.points, ...stairs.run }]);
    page = await visit(context, s, page, FLAGS); await expect.poll(() => taken, { timeout: 30_000 }).toBeGreaterThan(0); expect(scores.lines()).toEqual([['duel', 'Gino', won.worth]]); expect(await waits(page)).toHaveLength(2);
    s.scores = scores.take; await page.close(); const two = await Promise.all([visit(context, s, null, FLAGS), visit(context, s, null, FLAGS)]); await expect.poll(() => waits(two[0]), { timeout: 30_000 }).toEqual([]);
    for (const one of two) { await button(one, 'TABELLONE').click(); await expect(one.locator('.board li').first()).toContainText('Gino'); expect(one.errors).toEqual([]); } expect(scores.lines()).toEqual([['duel', 'Gino', won.worth], ['ladder', 'Gino', stairs.points]].sort());
    s.asked.length = 0; page = await visit(context, s, two[0], FLAGS); await page.waitForFunction(() => window.__sb.map === 'here'); await page.waitForTimeout(1000); expect(s.asked.filter((f) => /app\/board|scores/.test(f)), 'nothing waits, and nothing is asked for').toEqual([]);
  });
}
