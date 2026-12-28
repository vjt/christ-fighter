import { expect } from '@playwright/test';
import { sb, shot } from './helpers.js';

// A page of the commands is open: all of it is on the screen, its words are not small, no line of the lists is broken in two unless it may, and no word is on another.
// It is measured in a frame, after what the page itself does in it, as it is about to be painted: a page that has just been made again has its last touch only there.
export async function readable(page, name, { broken = 0 } = {}) {
  const { width: w, height: h } = page.viewportSize();
  const seen = await page.evaluate(() => new Promise((r) => { requestAnimationFrame(r); }).then(() => [...document.querySelectorAll('#ui .panel *')].filter((e) => e.tagName !== 'CANVAS' && e.offsetParent !== null && !e.closest('.faces')).map((e) => {
    const own = [...e.childNodes].filter((n) => n.nodeType === 3), text = own.map((n) => n.data).join('').trim(); // its own words, without those of what is in it
    const cs = getComputedStyle(e), rects = own.flatMap((n) => { const range = document.createRange(); range.selectNodeContents(n); return [...range.getClientRects()]; }).map((r) => { const h = Math.min(r.height, parseFloat(cs.lineHeight) || r.height); return { x: r.x, y: r.y + (r.height - h) / 2, w: cs.overflowX === 'hidden' ? Math.min(r.width, e.getBoundingClientRect().right - r.x) : r.width, h }; }), { x, y, width, height } = e.getBoundingClientRect();
    return { tag: e.tagName, text, all: e.textContent, box: { x, y, w: width, h: height }, rects, px: parseFloat(cs.fontSize), rows: Math.round(height / parseFloat(cs.lineHeight)), at: e.closest('.at')?.className ?? null };
  })));
  for (const e of seen) {
    expect(e.box.x >= 0 && e.box.y >= 0 && e.box.x + e.box.w <= w + 0.5 && e.box.y + e.box.h <= h + 0.5, `${name}: ${e.tag} ${e.all}: ${JSON.stringify(e.box)}`).toBe(true);
    if (e.text) expect(e.px, e.text).toBeGreaterThanOrEqual(18);
  }
  expect(seen.filter((e) => ['DT', 'DD'].includes(e.tag) && e.rows > 1).length, `${name}: ${seen.filter((e) => e.rows > 1 && /D[TD]/.test(e.tag)).map((e) => e.all)}`).toBeLessThanOrEqual(broken);
  // the words, each with its own rectangles, no higher than their line: a browser counts more than that, for letters that nobody writes here
  const words = seen.filter((e) => e.text).flatMap((e) => e.rects.map((r) => ({ t: e.text, at: e.at, ...r })));
  for (const [i, a] of words.entries()) for (const b of words.slice(i + 1)) if (a.t !== b.t) expect(a.x + a.w > b.x + 1 && b.x + b.w > a.x + 1 && a.y + a.h > b.y + 4 && b.y + b.h > a.y + 4, `${name}: «${a.t}» on «${b.t}»`).toBe(false);
  if (await page.locator('.guide.touch').count()) { // and none on a button of the glass
    const L = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
    for (const [k, b] of Object.entries(L.buttons)) for (const t of words) {
      const [x, y, r] = k === 'super' ? [Math.max(b.x + b.h / 2, Math.min(b.x + b.w - b.h / 2, t.x + t.w / 2)), b.y + b.h / 2, b.h / 2] : [b.cx, b.cy, b.r], dx = Math.max(t.x - x, 0, x - t.x - t.w), dy = Math.max(t.y - y, 0, y - t.y - t.h);
      expect(Math.hypot(dx, dy), `${name}: «${t.t}» on ${k}`).toBeGreaterThanOrEqual(r - 1);
    }
  }
  await shot(page, name);
}
