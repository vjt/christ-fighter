import { expect } from '@playwright/test';
import { T } from '../../src/data/strings.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { readable } from './commands.shared.js';
import { boot, endMatch, sb, shot } from './helpers.js';

const [A, START, LEFT, RIGHT] = [0, 9, 14, 15], FAR = 36; // px on 1080 lines: under this nobody reads it from the sofa (tv.desktop.spec.js)
// Two people, a pad each, and nothing else in their hands: from the title to the end of a match, each page looked at in all the `sizes`. The two with the longest names.
export async function twoPads(page, sizes) {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = undefined; // a full screen window cannot be made smaller
    window.__pads = [0, 1].map(() => ({ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) })); navigator.getGamepads = () => window.__pads;
  });
  const [one, two] = [...ROSTER_ORDER].sort((a, b) => T.chars[b].name.length - T.chars[a].name.length), { errors } = await boot(page, `seed=3,p1=${one},p2=${two}`);
  const on = (name) => page.waitForFunction((x) => window.__sb.game.page === x, name), chars = () => sb(page, () => window.__sb.game.config.chars), fights = () => page.waitForFunction(() => window.__sb.state.phase === 'fight' && !window.__sb.paused);
  // One button of each pad that is named, all of them at once.
  const tap = (...those) => sb(page, async (all) => {
    for (const pressed of [true, false]) { for (const [pad, b] of all) window.__pads[pad].buttons[b] = { pressed, value: +pressed }; for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame); }
  }, those);
  const each = async (what) => { for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.waitForTimeout(300); await what(`${width}x${height}`, height); } };
  const look = (name) => each(async (size, height) => {
    await readable(page, `versus-${name}-${size}`);
    if (['pair', 'pair-one', 'picker'].includes(name)) { // the light on a button is on nothing that is written
      const under = await page.evaluate(() => {
        const b = document.activeElement, cs = getComputedStyle(b), far = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset), r = b.getBoundingClientRect();
        return { far, on: [...document.querySelectorAll('#ui .panel p')].filter((p) => { const q = p.getBoundingClientRect(); return q.right > r.left - far && q.left < r.right + far && q.bottom > r.top - far && q.top < r.bottom + far; }).map((p) => p.textContent) };
      });
      expect(under.far, `${name}: a button has the light`).toBeGreaterThan(4); expect(under.on, `${name} ${size}`).toEqual([]);
    }
    if (height < 1080) return;
    const small = await page.evaluate((far) => [...document.querySelectorAll('#ui .panel *')].filter((e) => e.offsetParent !== null && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < far).map((e) => `${e.textContent} ${getComputedStyle(e).fontSize}`), FAR); expect(small, `${name}: read from the sofa`).toEqual([]);
  });
  await page.waitForFunction(() => window.__sb.artReady && window.__sb.clothes); await tap([0, A]); await on('select'); await look('select');
  await tap([0, RIGHT]); await expect(page.getByRole('button', { name: T.twoPlayers })).toBeFocused(); await tap([0, A]); await on('pair'); await look('pair');
  await tap([1, A]); await on('pair'); await look('pair-one'); await tap([0, START]); await on('opponent'); await look('picker'); // who presses first is P1, whatever his place in the list
  const next = (id, d) => ROSTER_ORDER.at((ROSTER_ORDER.indexOf(id) + d) % ROSTER_ORDER.length);
  await tap([1, RIGHT], [0, LEFT]); expect(await chars()).toEqual([next(one, 1), next(two, -1)]); await tap([1, LEFT], [0, RIGHT]); expect(await chars()).toEqual([one, two]);
  await tap([0, START]); await on('guide'); await look('guide'); await tap([1, A]); await fights(); await each((size) => shot(page, `versus-fight-${size}`));
  await tap([0, START]); await on('pause'); await look('pause'); await sb(page, () => { window.__asleep = window.__pads[1]; window.__pads[1] = null; }); await expect(page.getByText(T.padGone)).toBeVisible(); await look('lost');
  await sb(page, () => { window.__pads[1] = window.__asleep; }); await tap([1, START]); await expect(page.getByText(T.padGone)).toBeHidden(); await on('pause'); await tap([0, START]); await fights();
  await endMatch(page, 1); await on('result'); await expect(page.getByRole('heading', { name: T.playerWins[1] })).toBeVisible(); await expect(page.getByRole('button', { name: T.toBoard })).toHaveCount(0); await look('result');
  expect(errors).toEqual([]);
}
