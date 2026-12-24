import { test, expect } from '@playwright/test';
import { FONT } from '../../src/data/font.js';
import { T } from '../../src/data/strings.js';
import '../../src/render/finishers.js'; // the words of some come with their scene
import { BANNER } from '../../src/render/hud.js';
import { boot, sb, shot, touchDriver } from './helpers.js';

// From tick `from` on the clock of the phase stands still: a picture takes as long as the machine wants, and the window of a
// tap is 1.35 s. It goes again with `run`, or by itself when the phase changes. Everything else goes on.
const hold = (page, from = 0) => page.waitForFunction((from) => {
  const s = window.__sb.state, at = s.phaseTicks;
  if (at < from) return false;
  const run = (value) => Object.defineProperty(s, 'phaseTicks', { value, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(s, 'phaseTicks', { get: () => at, set: (n) => { if (n !== at + 1) run(n); }, configurable: true, enumerable: true });
  return true;
}, from);
const run = (page) => sb(page, () => { const s = window.__sb.state; s.phaseTicks = s.phaseTicks; });

// The thumb goes where the eye is: on the ring. The smallest phone and the largest.
for (const [width, height] of [[568, 320], [932, 430]]) {
  test(`the finisher on touch, ${width}x${height}: three taps on the ring and the loser is a gift`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await boot(page, 'autostart,cpu=off,seed=1,touch');
    await page.waitForFunction(() => window.__sb.artReady);
    await sb(page, () => {
      const s = window.__sb.state; const [a, b] = s.fighters;
      a.x = 400; b.x = 480; b.hp = 5; b.carisma.used = true; s.wins = [1, 0];
    });
    const L = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
    const ring = await sb(page, () => window.__sb.ring);
    const early = () => sb(page, () => window.__sb.log.filter((e) => e.type === 'finishEarly').length);
    const td = touchDriver(page);
    await td.tap(L.buttons.light.cx, L.buttons.light.cy);
    await page.waitForFunction(() => window.__sb.state.phase === 'finish', null, { timeout: 10_000 });
    expect(await early()).toBe(0);
    await td.tap(ring.x, ring.y); // before the first ring: it does nothing, and says so
    await page.waitForFunction(() => window.__sb.log.some((e) => e.type === 'finishEarly'));
    await hold(page);
    await shot(page, `finish-early-${width}`);
    await run(page);
    expect(await sb(page, () => window.__sb.state.finish.results)).toEqual([]);
    const spots = [[ring.x, ring.y], [ring.x - ring.r, ring.y], [ring.x + ring.r, ring.y]];
    for (const [i, beat] of [90, 180, 270].entries()) {
      await page.waitForFunction((p) => window.__sb.state.phaseTicks >= p - 2, beat);
      await td.tap(...spots[i]);
      await page.waitForFunction((n) => window.__sb.state.finish.results.length === n, i + 1);
      expect(await sb(page, () => window.__sb.state.finish.results.every(Boolean))).toBe(true);
    }
    await page.waitForFunction(() => window.__sb.state.phase === 'matchEnd' || window.__sb.state.phaseTicks >= 90);
    await shot(page, `pacco-${width}`);
    expect(await early()).toBe(1);
  });
}

test('In Croce on touch: a nail for each tap', async ({ page }) => {
  const { errors } = await boot(page, 'autostart,cpu=off,seed=1,touch,p1=giuseppe,p2=gesu');
  await page.waitForFunction(() => window.__sb.artReady);
  await sb(page, () => {
    const s = window.__sb.state; const [a, b] = s.fighters;
    a.x = 440; b.x = 520; b.hp = 5; b.carisma.used = true; s.wins = [1, 0];
  });
  const L = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
  const td = touchDriver(page);
  await td.tap(L.buttons.light.cx, L.buttons.light.cy);
  await page.waitForFunction(() => window.__sb.state.phase === 'finish', null, { timeout: 10_000 });
  for (const [i, beat] of [90, 180, 270].entries()) {
    await hold(page, beat - 2);
    if (i === 0) await shot(page, 'croce-0');
    await td.tap(L.swipeZone.x + 80, L.swipeZone.y + 120);
    await page.waitForFunction((n) => window.__sb.state.finish.results.length === n, i + 1);
    expect(await sb(page, () => window.__sb.state.finish.results.every(Boolean))).toBe(true);
    await shot(page, `croce-${i + 1}`);
    await page.waitForTimeout(400);
    await shot(page, `croce-${i + 1}-in`);
    if (i < 2) await run(page); // after the last nail the phase is another one, and its clock goes
  }
  await page.waitForFunction(() => window.__sb.state.phase === 'matchEnd' || window.__sb.state.phaseTicks >= 90);
  expect(await sb(page, () => window.__sb.state.fighters[1].action)).toBe('crucified');
  await shot(page, 'croce');
  await page.waitForFunction(() => window.__sb.screen === 'result', null, { timeout: 10_000 });
  await expect(page.getByText('IN CROCE!')).toBeVisible();
  await shot(page, 'croce-result');
  expect(errors).toEqual([]);
});

test('the name of every finisher and the words of its beats are inside the picture', async ({ page }) => {
  await boot(page, 'seed=1'); const all = Object.values(T.fatalities).flatMap(({ beats, name }) => [[name, BANNER.px], ...beats.map((b) => [b, 28])]);
  const wide = await sb(page, async ([all, font]) => {
    await document.fonts.load('900 16px Game'); const ctx = document.createElement('canvas').getContext('2d');
    return all.map(([text, px]) => { ctx.font = `900 ${px}px ${font}`; return [text, Math.round(ctx.measureText(text).width)]; });
  }, [all, FONT]);
  console.log('WORDS of the finishers', JSON.stringify(wide)); for (const [text, w] of wide) expect(w, text).toBeLessThan(900); // of 960
});
