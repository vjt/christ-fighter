import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { boot } from './helpers.js';

// The stable as a place (src/render/arenas/) against the stable of src/render/stage.js: both drawn in the same page, on canvases of their own, and compared value by value.
// Two things are not as they were, and both are rounding:
// - the lanterns were painted into the plane of the stable, and now each is a small picture drawn after it, so that it can swing: its edges are laid on the plane after both
//   are made as small as the screen, not before;
// - of a plane, and of the pool of a lamp, only what the screen shows is asked of the canvas, and a browser does not read a part of a canvas with the same arithmetic as all
//   of it: where a colour changes slowly (the sky) a value is 1 of 255 off, and at a hard edge a few are off by more.
// Measured in CI on these four screens: on the lanterns 9 at most; elsewhere up to 1.8% of the values by 1, 2 in 10000 by more, 9 at most. No line anywhere: when two parts of
// a plane touched, there were lines.
// When stage.js is gone this test goes with it.
const EDGES = 12, MORE_THAN_ONE = 1 / 1000; // of 255, the most a value may be off; and how many of the values may be off by more than 1
const SCREENS = [[1280, 720, 1, false], [844, 390, 2, true], [1920, 1080, 2, false], [1024, 768, 2, true]];

test('the stable as a place is the stable of today, pixel by pixel', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors } = await boot(page, 'seed=1');
  const { seen, pictures } = await page.evaluate(async (SCREENS) => {
    const at = (p) => import(new URL(p, document.baseURI).href);
    const [{ createStage: old }, { createStage, BACK }, { default: stable }, { createCamera }, { computeView }, { computeLayout, coveredBy }] = await Promise.all(
      ['src/render/stage.js', 'src/render/arenas/stage.js', 'src/render/arenas/stable.js', 'src/render/camera.js', 'src/render/view.js', 'src/input/touch-layout.js'].map(at));
    const out = [], pictures = {};
    for (const [w, h, dpr, thumbs] of SCREENS) {
      const camera = createCamera(), a = old({ camera }), b = createStage({ camera }); b.enter(stable);
      camera.resize(w, h, thumbs ? coveredBy(computeLayout({ w, h })) : undefined);
      for (const stage of [a, b]) stage.resize(w, h, dpr, computeView(w, h));
      const sheets = [a, b].map(() => { const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; return c.getContext('2d', { willReadFrequently: true }); });
      for (const [x0, x1] of [[715, 885], [50, 190], [1410, 1550], [225, 1375]]) for (const tick of [0, 40]) {
        const state = { tick, fighters: [x0, x1].map((x) => ({ x, y: 0, charId: 'babbo' })) };
        camera.cut(); camera.tick(state);
        const view = camera.view(), [was, is] = [a, b].map((stage, i) => { const g = sheets[i]; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); stage.draw(g, view, state); return g.getImageData(0, 0, w * dpr, h * dpr).data; });
        // the lanterns on the screen, with a pixel of room
        const boxes = stable.lamps.map(({ hook: [x, y] }) => { const [l, t, r, bottom] = stable.lamp.box, px = (v, off) => (off + v * view.scale) * dpr; return [px(x + camera.look() * BACK + l, view.offX) - 1, px(y + t, view.offY) - 1, px(x + camera.look() * BACK + r, view.offX) + 1, px(y + bottom, view.offY) + 1]; });
        let outside = 0, inside = 0, most = 0, worst = 0; const where = [Infinity, Infinity, -Infinity, -Infinity], sizes = {};
        for (let i = 0; i < was.length; i++) {
          const d = Math.abs(was[i] - is[i]); if (!d) continue;
          const x = (i >> 2) % (w * dpr), y = Math.floor((i >> 2) / (w * dpr));
          if (boxes.some(([l, t, r, bottom]) => x >= l && x <= r && y >= t && y <= bottom)) { inside += 1; most = Math.max(most, d); } else { outside += 1; worst = Math.max(worst, d); sizes[d > 8 ? 9 : d] = (sizes[d > 8 ? 9 : d] ?? 0) + 1; where[0] = Math.min(where[0], x); where[1] = Math.min(where[1], y); where[2] = Math.max(where[2], x); where[3] = Math.max(where[3], y); }
        }
        // at the left end, to look at: as it was, as it is, and where they differ (the more, the whiter)
        if (x0 === 50 && !tick) {
          const marks = new ImageData(w * dpr, h * dpr), name = `${w}x${h}`;
          for (let i = 0; i < was.length; i += 4) { const d = Math.max(Math.abs(was[i] - is[i]), Math.abs(was[i + 1] - is[i + 1]), Math.abs(was[i + 2] - is[i + 2])); marks.data[i] = marks.data[i + 1] = marks.data[i + 2] = !d ? 0 : d === 1 ? 110 : d < 9 ? 180 : 255; marks.data[i + 3] = 255; }
          if (w === 1280) { pictures.was = sheets[0].canvas.toDataURL(); pictures.is = sheets[1].canvas.toDataURL(); }
          sheets[0].setTransform(1, 0, 0, 1, 0, 0); sheets[0].putImageData(marks, 0, 0); pictures[`differs-${name}`] = sheets[0].canvas.toDataURL();
        }
        out.push({ values: was.length, screen: `${w}x${h}@${dpr}${thumbs ? ' touch' : ''}`, at: [x0, x1], tick, zoom: view.zoom, outside, inside, most, worst, where, sizes, lit: was.some((v, i) => i % 4 < 3 && v > 200), same: a.lamps().every((was, i) => Math.abs(was.x - b.lamps()[i].x) < 1e-9 && was.y === b.lamps()[i].y) });
      }
    }
    return { seen: out, pictures };
  }, SCREENS);
  const dir = path.resolve('test-results/screens'); fs.mkdirSync(dir, { recursive: true });
  for (const [name, url] of Object.entries(pictures)) fs.writeFileSync(path.join(dir, `desktop-stable-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log(seen.map((s) => `LANTERNS ${s.screen} at ${s.at} tick ${s.tick} zoom ${s.zoom.toFixed(2)}: ${s.inside} values differ on the lanterns, by ${s.most} at most; ${s.outside} elsewhere, by ${s.worst} at most, in ${s.where}, by size ${JSON.stringify(s.sizes)}`).join('\n'));
  expect(seen.length).toBe(SCREENS.length * 8);
  for (const s of seen) { expect(s.lit, JSON.stringify(s)).toBe(true); expect(s.same, JSON.stringify(s)).toBe(true); expect(Math.max(s.most, s.worst), JSON.stringify(s)).toBeLessThanOrEqual(EDGES); expect((s.outside - (s.sizes[1] ?? 0)) / s.values, JSON.stringify(s)).toBeLessThanOrEqual(MORE_THAN_ONE); }
  expect(errors).toEqual([]);
});
