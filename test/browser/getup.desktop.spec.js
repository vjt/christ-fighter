import { test, expect } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { boot, shot } from './helpers.js';

// Not a check, that is in test/unit/motion.test.js: the getting up of everyone, one picture a tick, from the back to the stance. A fight
// of their own is played and drawn here, tick by tick: the one of the page does not wait for a picture.
const CELL = { w: 220, h: 230, cols: 8, rows: 2 };

for (const id of ROSTER_ORDER) {
  test(`the getting up of ${id}, tick by tick`, async ({ page }) => {
    await page.setViewportSize({ width: CELL.w * CELL.cols, height: 720 });
    const { errors } = await boot(page, 'seed=1');
    await page.waitForFunction(() => window.__sb.artReady);
    await page.evaluate(async (id) => {
      const at = (p) => import(new URL(p, document.baseURI).href), stage = document.createElement('canvas');
      stage.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:720px;visibility:hidden'; document.body.append(stage);
      const renderer = (await at('src/render/renderer.js')).createRenderer(stage); renderer.resize();
      if (!(await renderer.things([id, id === 'babbo' ? 'gesu' : 'babbo']))) throw new Error('the things of a fight did not come'); // no fight is drawn without them: the dust of the fall is one
      window.film = { stage, renderer, ...(await at('src/sim/match.js')), ...(await at('src/sim/step.js')), ...(await at('src/sim/constants.js')) };
    }, id);
    await page.waitForFunction(() => window.film.renderer.artReady()); // it has asked for the pictures of the two
    const drawn = await page.evaluate(([id, CELL]) => {
      const { stage, renderer, createMatch, step, STAGE } = window.film, sheet = document.createElement('canvas');
      sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.append(sheet);
      sheet.width = CELL.w * CELL.cols; sheet.height = CELL.h * CELL.rows; const g = sheet.getContext('2d'); g.font = '13px monospace';
      const s = createMatch({ chars: [id, id === 'babbo' ? 'gesu' : 'babbo'], cpu: [null, null], seed: 1 }); while (s.phase !== 'fight') step(s, [0, 0]);
      const [f, o] = s.fighters; f.x = 420; o.x = 860; renderer.draw(s);
      Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4, y: 1 });
      const dpr = stage.width / 1280, said = [];
      for (let i = 0; i < 200 && said.length < CELL.cols * CELL.rows; i++) {
        step(s, [0, 0]); renderer.draw(s);
        if (!(f.action === 'down' && f.actionTick === 20) && f.action !== 'getup' && !(said.length && f.action === 'idle')) continue;
        const { scale, offX, offY } = renderer.sight, n = said.length, x = (n % CELL.cols) * CELL.w, y = Math.floor(n / CELL.cols) * CELL.h, k = (CELL.w / 260) / scale; // a cell is 260 units of the game wide
        const left = offX + (f.x - 150) * scale, top = offY + STAGE.FLOOR_Y * scale - (CELL.h - 34) / k;
        g.drawImage(stage, left * dpr, top * dpr, (CELL.w / k) * dpr, (CELL.h / k) * dpr, x, y, CELL.w, CELL.h);
        g.fillStyle = '#7f7'; g.fillRect(x, y + CELL.h - 34, CELL.w, 1); g.fillStyle = '#fff'; g.fillText(`${f.action} ${f.actionTick}`, x + 6, y + 16);
        said.push(f.action);
      }
      return said;
    }, [id, CELL]);
    expect(drawn.filter((a) => a === 'getup')).toHaveLength(14);
    await shot(page, `getup-${id}`, { x: 0, y: 0, width: CELL.w * CELL.cols, height: CELL.h * CELL.rows });
    expect(errors).toEqual([]);
  });
}
