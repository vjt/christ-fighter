import { test, expect } from '@playwright/test';
import { boot, shot } from './helpers.js';

// Not a check: it draws the picture that a link to the game shows (share.jpg), with the game's own renderer: Babbo and Gesù, a kick each over the
// manger, nearly twice as large as in the game, and the title. tools/art/share.py makes the file from it.
test.use({ deviceScaleFactor: 2 }); // made at twice its size, then reduced

const CARD = { w: 1200, h: 630, k: 1.85, top: 120 }; // the card in px, how many of them a unit of the game takes, and the height of the stage where it begins
const HELD = [{ x: 678, moveId: 'K2', actionTick: 12 }, { x: 922, moveId: 'K2', actionTick: 11 }];

test('the card of a link', async ({ page }) => {
  const { errors } = await boot(page, 'seed=1');
  await page.evaluate(async ({ w, h, k }) => {
    const at = (p) => import(new URL(p, document.baseURI).href), stage = document.createElement('canvas'), card = document.createElement('canvas');
    stage.style.cssText = `position:fixed;left:0;top:0;width:${960 * k}px;height:${540 * k}px;visibility:hidden`;
    card.style.cssText = `position:fixed;left:0;top:0;z-index:99999;width:${w}px;height:${h}px`; card.width = 2 * w; card.height = 2 * h; document.body.append(stage, card);
    const renderer = (await at('src/render/renderer.js')).createRenderer(stage); renderer.resize();
    if (!(await renderer.things(['babbo', 'gesu']))) throw new Error('the things of a fight did not come'); // no fight is drawn without them
    await document.fonts.ready;
    window.card = { stage, card, renderer, ...(await at('src/data/strings.js')), ...(await at('src/data/font.js')), ...(await at('src/sim/match.js')) };
  }, CARD);
  await page.waitForFunction(() => window.card.renderer.artReady());
  await page.evaluate(([{ w, h, k, top }, held]) => {
    const { stage, card, renderer, T, FONT, createMatch } = window.card, s = createMatch({ chars: ['babbo', 'gesu'], cpu: [null, null], seed: 1 });
    Object.assign(s, { phase: 'fight', phaseTicks: 40 }); s.fighters.forEach((f, i) => Object.assign(f, { action: 'attack' }, held[i]));
    for (let i = 0; i < 40; i++) { s.tick++; renderer.draw(s); } // what hangs comes to rest
    const g = card.getContext('2d'), left = 960 / 2 - w / k / 2; g.setTransform(2, 0, 0, 2, 0, 0);
    g.drawImage(stage, left * k * 2, top * k * 2, w * 2, h * 2, 0, 0, w, h);
    g.font = `900 124px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 17; g.strokeStyle = '#000'; g.strokeText(T.title, w / 2, 62); g.fillStyle = '#f2e6c0'; g.fillText(T.title, w / 2, 62);
  }, [CARD, HELD]);
  await shot(page, 'card', { x: 0, y: 0, width: CARD.w, height: CARD.h });
  expect(errors).toEqual([]);
});
