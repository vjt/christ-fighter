import { LATE } from '../../src/render/late.js';
import { expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { boot, press, sb, shot } from './helpers.js';

// The files that no match begins without (src/render/late.js), those that others need first.
const behind = (name) => [...LATE[name].flatMap(behind), name];
export const FILES = [...new Set(['fight', '../sim/step', '../ai/cpu'].flatMap(behind))]; // all that the table says
const address = (name) => `**/${path.posix.join('src/render', name)}.js`;
const WAITS = 'STANNO MONTANDO LA STALLA', AGAIN = 'NON ARRIVA. TOCCA PER RIPROVARE.', PAIR = 'seed=1,cpu=off,p1=babbo,p2=gesu';
const toTheMatch = async (page) => { for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); await expect(page.locator('.guide')).toBeVisible(); await page.keyboard.press('Enter'); };
const stands = (page) => sb(page, () => [window.__sb.screen, window.__sb.state.tick]);
const begun = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.tick > 0);

// `name` does not come: not while the title stands, where it is asked for once, nor at the presses that lead to the match. The match waits at its first tick, and the page
// says that it does not come: there is nothing to skip. The net is back, a touch asks once more, and the match begins.
export async function theNet(page, name) {
  let n = 0, away = true; await page.route(address(name), (r) => { n += 1; return away ? r.abort() : r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady);
  await expect.poll(() => n, name).toBe(1); // the game has asked, for all at once. `things` and `look` ask too, for theirs, if they are read before
  expect(await sb(page, () => window.__sb.things), name).toBe(false); await sb(page, () => window.__sb.look); expect(n, name).toBe(1);
  await toTheMatch(page);
  const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible(); await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible();
  await expect(page.getByRole('button', { name: 'GIOCA SUBITO, DIPINTI' })).toHaveCount(0); await expect(page.locator('#ui .hint')).toBeHidden();
  expect(await stands(page), name).toEqual(['loading', 0]);
  const asked = n; away = false; await again.click(); await begun(page); expect(n, name).toBe(asked + 1);
}

// On a line that answers late, all that a match waits for is on its way before any of it is here, and nothing of it is asked for twice: one waits for one answer, and not for as many as need each other.
export async function allAtOnce(page) {
  const asked = []; let come; const slow = new Promise((free) => { come = free; });
  for (const name of FILES) await page.route(address(name), async (r) => { asked.push(name); await slow; return r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady); await expect.poll(() => new Set(asked).size).toBe(FILES.length);
  come(); expect(await sb(page, () => window.__sb.things)).toBe(true); expect([...asked].sort()).toEqual([...FILES].sort());
}

// WebKit before it knew of `modulepreload`: there too all is on its way before any of it is here, and nothing of it is asked for twice; one that does not come is asked for once more at a touch, and the match begins.
export async function theOldWay(page, name) {
  await page.addInitScript(() => { DOMTokenList.prototype.supports = (word) => word === 'preload'; }); const asked = []; let come, away = true; const slow = new Promise((free) => { come = free; });
  for (const file of FILES) await page.route(address(file), async (r) => { asked.push(file); await slow; return away && file === name ? r.abort() : r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady); await expect.poll(() => new Set(asked).size).toBe(FILES.length); expect(await page.locator('link[rel=modulepreload]').count()).toBe(0);
  come(); expect(await sb(page, () => window.__sb.things)).toBe(false); await toTheMatch(page); const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible();
  const n = asked.length; away = false; await again.click(); await begun(page); expect(asked.length).toBe(n + 1); expect(asked.filter((file) => file !== name).sort()).toEqual(FILES.filter((file) => file !== name).sort());
}

// A file of the first page does not come: no line of the game runs. The page says so, and its button opens it again. `named`: it names all its modules, as the one that is published does: a file may then be asked for once more before it is given up.
export async function theFirstPage(page, name, named) {
  const all = execFileSync('node', ['tools/modules.mjs', 'src/main.js'], { encoding: 'utf8' }).trim().split('\n'), file = 'src/render/hud.js'; expect(all).toContain(file);
  if (named) await page.route((u) => u.pathname === '/', async (r) => { const got = await r.fetch(), html = await got.text(); await r.fulfill({ response: got, body: html.replace('</head>', `${all.map((m) => `<link rel="modulepreload" href="${m}">`).join('')}</head>`) }); });
  let away = true; await page.route(`**/${file}`, (r) => (away ? r.abort() : r.continue()));
  await page.addInitScript(() => localStorage.setItem('sb-film', 'seen')); await page.goto('./#seed=1');
  const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible(); await expect(page.getByText(WAITS)).toBeVisible(); expect(await page.evaluate(() => !!window.__sb)).toBe(false); await shot(page, `first-lost-${name}`);
  away = false; await again.click(); await expect(page.getByRole('button', { name: 'TOCCA PER INIZIARE' })).toBeVisible(); await expect(again).toHaveCount(0);
}

// A file of the 3D does not come, once, while the title stands. It is asked for again when a match is, with what waited for it, and that match is in 3D.
export async function theSolidNet(page, file) {
  let n = 0; await page.route(`**/src/${file}.js`, (r) => { n += 1; return n === 1 ? r.abort() : r.continue(); });
  await boot(page, `${PAIR},figures=3d`); await expect.poll(() => n).toBe(1); await page.waitForFunction(() => window.__sb.artReady); await page.waitForTimeout(500); expect(await sb(page, () => window.__sb.solid)).toBe(null);
  await toTheMatch(page); await begun(page); expect(await sb(page, () => window.__sb.solid.on), 'the match is in 3D').toBe(true); expect(n).toBe(2);
}

// `name` is slow: the match waits for it, the page says what for and has no way on, only the one back; it comes, and the match begins by itself.
export async function theSlowNet(page, name) {
  let come; const slow = new Promise((free) => { come = free; }); await page.route(address(name), async (r) => { await slow; return r.continue(); });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady); await toTheMatch(page);
  await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible(); await expect(page.locator('#ui button:visible')).toHaveText(['INDIETRO']);
  expect(await stands(page)).toEqual(['loading', 0]);
  come(); await begun(page);
}

// A picture of who fights is asked for, and there is no answer, ever. He goes back; the next match asks for it anew, is answered, and begins.
export async function theWayBack(page, name) {
  let n = 0, gone = 0; page.on('requestfailed', (r) => { if (r.url().includes('/assets/gesu.webp')) gone += 1; }); await page.route(/\/assets\/gesu\.webp/, (r) => { n += 1; return n > 1 ? r.continue() : null; });
  await boot(page, PAIR); await page.waitForFunction(() => window.__sb.artReady); await toTheMatch(page); const back = page.getByRole('button', { name: 'INDIETRO' });
  await expect(back).toBeVisible(); await expect(page.getByRole('progressbar', { name: WAITS })).toBeVisible(); await shot(page, `way-back-${name}`); expect(await stands(page)).toEqual(['loading', 0]); expect(n).toBe(1);
  await back.click(); await expect(page.getByRole('button', { name: 'SFIDA' })).toBeVisible(); await page.waitForTimeout(300); expect(n, 'not before the next match').toBe(1); console.log('WAY BACK', name, 'given up:', gone);
  await press(page, 'SFIDA', 'BOTTE!', 'BOTTE!'); await begun(page); expect(n).toBe(2);
}

// A page that begins with a fight waits for `name` too: it has not begun while the file is away, and it begins when a touch has brought it.
export async function theFightAtOnce(page, name) {
  let away = true; await page.route(address(name), (r) => (away ? r.abort() : r.continue()));
  await page.addInitScript(() => localStorage.setItem('sb-film', 'seen')); await page.goto('./#autostart,cpu=off,seed=1');
  const again = page.getByRole('button', { name: AGAIN }); await expect(again).toBeVisible(); expect(await stands(page)).toEqual(['loading', 0]);
  away = false; await again.click(); await begun(page);
}
