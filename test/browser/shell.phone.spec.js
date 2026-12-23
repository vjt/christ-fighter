import { test, expect } from '@playwright/test';
import { boot, sb, shot, touchDriver } from './helpers.js';

const HASH = 'autostart,cpu=off,seed=1,touch';
const tick = (page) => sb(page, () => window.__sb.state.tick);
const frames = (page, n) => page.evaluate((n) => new Promise((res) => {
  let i = 0;
  const f = () => (++i >= n ? res() : requestAnimationFrame(f));
  requestAnimationFrame(f);
}), n);
const cdpOf = (page) => page.context().newCDPSession(page);

test('P5 no scroll', async ({ page }) => {
  await boot(page, HASH);
  const cdp = await cdpOf(page);
  await cdp.send('Input.synthesizeScrollGesture', { x: 422, y: 200, yDistance: -250, gestureSourceType: 'touch' });
  await cdp.send('Input.synthesizeScrollGesture', { x: 422, y: 200, xDistance: -250, gestureSourceType: 'touch' });
  expect(await sb(page, () => [scrollX, scrollY])).toEqual([0, 0]);
});

test('P5 no pinch zoom', async ({ page }) => {
  await boot(page, HASH);
  const cdp = await cdpOf(page);
  await cdp.send('Input.synthesizePinchGesture', { x: 422, y: 195, scaleFactor: 2, relativeSpeed: 300, gestureSourceType: 'touch' });
  expect(await sb(page, () => visualViewport.scale)).toBe(1);
});

test('P5 no double-tap zoom', async ({ page }) => {
  await boot(page, HASH);
  const td = touchDriver(page);
  await td.tap(422, 195);
  await td.tap(422, 195);
  await frames(page, 5);
  expect(await sb(page, () => visualViewport.scale)).toBe(1);
});

test('P5 long press: no context menu, no selection', async ({ page }) => {
  await boot(page, HASH);
  await sb(page, () => {
    window.__ctx = [];
    document.addEventListener('contextmenu', (e) => window.__ctx.push(e.defaultPrevented));
  });
  const td = touchDriver(page);
  await td.down(1, 422, 195);
  await page.waitForTimeout(800);
  await td.up(1);
  const r = await sb(page, () => {
    // our handler is there even if this browser fires no contextmenu on a long press
    const notPrevented = document.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true, bubbles: true }));
    return { seen: window.__ctx, synthPrevented: !notPrevented, sel: getSelection().toString() };
  });
  expect(r.seen.every(Boolean)).toBe(true);
  expect(r.synthPrevented).toBe(true);
  expect(r.sel).toBe('');
});

test('P6 portrait pauses, landscape resumes without a time jump', async ({ page }) => {
  await boot(page, HASH);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#rotate')).toBeVisible();
  await expect(page.locator('#rotate p')).toHaveText('GIRA IL TELEFONO PORCO DIO!');
  await page.waitForFunction(() => window.__sb.paused);
  await shot(page, 'rotate');
  await page.setViewportSize({ width: 320, height: 568 }); // the narrowest: no word goes out at the sides
  const words = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('rotate')); return [...r.getClientRects()].map(({ left, right }) => [left, right]); });
  console.log('rotate at 320', JSON.stringify(words));
  for (const [left, right] of words) { expect(left).toBeGreaterThanOrEqual(8); expect(right).toBeLessThanOrEqual(312); }
  await shot(page, 'rotate-320');
  const t0 = await tick(page);
  await frames(page, 10);
  expect(await tick(page)).toBe(t0);
  // the tick at the first frame that is not paused, seen from inside the page: the match runs on while we ask
  await sb(page, () => {
    const look = () => { if (window.__sb.paused) requestAnimationFrame(look); else window.__resumedAt = window.__sb.state.tick; };
    requestAnimationFrame(look);
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rotate')).toBeHidden();
  await page.waitForFunction(() => window.__resumedAt !== undefined);
  expect(await sb(page, () => window.__resumedAt) - t0).toBeLessThanOrEqual(1);
});

test('P4 the stick is released by a rotation', async ({ page }) => {
  await boot(page, HASH);
  const td = touchDriver(page);
  await td.down(1, 121, 277);
  await td.move(1, 181, 277);
  await page.waitForFunction(() => window.__sb.held === 2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => !window.__sb.paused);
  expect(await sb(page, () => window.__sb.held)).toBe(0);
});

test('P4 P7 a hidden page pauses, releases, and waits for RIPRENDI', async ({ page }) => {
  await boot(page, HASH);
  const td = touchDriver(page);
  await td.down(1, 121, 277);
  await td.move(1, 181, 277);
  await page.waitForFunction(() => window.__sb.held === 2);
  const setVis = (v) => sb(page, (v) => {
    Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, v);
  await setVis('hidden');
  expect(await sb(page, () => window.__sb.paused)).toBe(true);
  expect(await sb(page, () => window.__sb.held)).toBe(0);
  await setVis('visible');
  expect(await sb(page, () => window.__sb.paused)).toBe(true);
  const btn = page.getByRole('button', { name: 'RIPRENDI' });
  await expect(btn).toBeVisible();
  await btn.click();
  await page.waitForFunction(() => !window.__sb.paused);
});

test('title: a button opens the character select', async ({ page }) => {
  const { errors } = await boot(page, '');
  await expect(page.getByText('CHRIST FIGHTER')).toBeVisible();
  const btn = page.getByRole('button', { name: 'TOCCA PER INIZIARE' });
  await expect(btn).toBeVisible();
  await shot(page, 'title');
  await btn.click();
  await page.waitForFunction(() => window.__sb.screen === 'select');
  expect(errors).toEqual([]);
});

// A browser that kept the document: that is its own old copy, whatever goes past the copy is new.
for (const [what, kept, reloads] of [['a page kept from an older build loads the new one', false, 1], ['a page that stays old is not loaded forever', true, 1]]) {
  test(what, async ({ page, baseURL }) => {
    let documents = 0, asked = 0;
    await page.route((u) => u.pathname === new URL(baseURL).pathname, async (route) => {
      const own = route.request().resourceType() === 'document' && (++documents === 1 || kept);
      if (route.request().resourceType() !== 'document') asked += 1;
      const r = await route.fetch(), html = await r.text();
      await route.fulfill({ response: r, body: html.replace(/(name="sb-build" content=")[^"]+/, `$1${own ? 'old' : 'new'}`) });
    });
    const { errors } = await boot(page, 'fps', { asIs: true });
    await expect.poll(() => [documents, asked]).toEqual([1 + reloads, 1 + reloads]);
    await frames(page, 30);
    expect([documents, asked]).toEqual([1 + reloads, 1 + reloads]);
    expect(await sb(page, () => [window.__sb.version, window.__sb.screen, location.hash])).toEqual([kept ? 'old' : 'new', 'title', '#fps']);
    expect(errors).toEqual([]);
  });
}
