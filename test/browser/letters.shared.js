import { expect } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { endMatch, press, sb } from './helpers.js';

// Every page of the game, one after the other, each when it stands still: `see(name)`. `touch`: on a phone, where the card has two pages.
export async function everyPage(page, see, { touch = false } = {}) {
  const by = (name) => page.getByRole('button', { name, exact: true }).click(), at = async (name) => { await page.waitForTimeout(150); await see(name); }, screen = (s) => page.waitForFunction((x) => window.__sb.screen === x, s);
  await page.waitForFunction(() => window.__sb.artReady); await at('title');
  await by('RICONOSCIMENTI'); await at('credits'); await by('INDIETRO'); await by('RADIO'); await page.locator('.radio').waitFor(); await at('radio'); await by('INDIETRO'); await by('COMANDI'); await at('commands'); await by('INDIETRO');
  await page.locator('[data-main]').click(); await screen('select'); await at('select');
  for (const { name } of ROSTER_ORDER.map((id) => T.chars[id])) {
    await by(name); await by('MOSSE'); await at(`card of ${name}`); if (touch) { await page.locator('.about').getByRole('button', { name: 'MOSSE', exact: true }).click(); await at(`moves of ${name}`); } await by('INDIETRO');
  }
  await press(page, 'SFIDA'); await screen('opponent'); await at('opponent'); await press(page, 'BOTTE!'); await screen('guide'); await at('guide'); await press(page, 'BOTTE!'); await screen('fight');
  await page.waitForFunction(() => window.__sb.state.phase === 'fight' && !window.__sb.paused); await page.keyboard.press('KeyP'); await page.waitForFunction(() => window.__sb.paused); await at('pause');
  await press(page, 'RIPRENDI'); await endMatch(page, 0); await screen('result'); await at('result');
}
// Where each word is: its element, its box, on how many lines it is.
export const laid = (page) => sb(page, () => [...document.querySelectorAll('#ui .panel *')].filter((e) => e.tagName !== 'CANVAS' && e.offsetParent !== null).map((e) => {
  const r = e.getBoundingClientRect(), own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()), tops = new Set();
  for (const n of own) { const range = document.createRange(); range.selectNodeContents(n); for (const q of range.getClientRects()) tops.add(Math.round(q.bottom / 6)); }
  return { what: `${e.tagName} ${e.textContent.slice(0, 40)}`, x: r.x, y: r.y, w: r.width, h: r.height, lines: tops.size };
}));
// The pages in the letters of the device, or in ours.
export const letters = (page, ours) => sb(page, async (yes) => {
  const root = document.documentElement; root.style.removeProperty('--font'); const list = getComputedStyle(root).getPropertyValue('--font').replace(/Game,\s*/, ''); root.style.setProperty('--font', yes ? `Game, ${list}` : list);
  await document.fonts.load('600 16px Game'); await document.fonts.load('900 16px Game'); await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
}, ours);
// The page that is open, in both: the same lines, and each thing where it was, up and down. Across, a word may be a little wider or narrower.
export async function still(page, name) {
  await letters(page, false); const before = await laid(page); await letters(page, true); const after = await laid(page); expect(after.length).toBe(before.length); expect(after.length, name).toBeGreaterThan(2);
  const moved = after.map((a, i) => [before[i], a]).filter(([b, a]) => a.lines !== b.lines || Math.abs(a.y - b.y) > 2 || Math.abs(a.h - b.h) > 2).map(([b, a]) => `${a.what}: ${b.lines} lines, now ${a.lines}; at ${Math.round(b.y)}, now ${Math.round(a.y)}`);
  expect.soft(moved, name).toEqual([]);
}
export const same = (page, how) => everyPage(page, (name) => still(page, name), how);
