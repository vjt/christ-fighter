import { getChar } from '../data/roster.js';
import { createCut } from './cut.js';
import { noise, soft } from './effects.js';
import { drawFish, picture } from './props.js';
import { worldToScreen } from './view.js';

// La Moltiplicazione, but for the bodies: a flash where he was one, and what a double goes away in, loaves and fishes. They fly up, fall on the floor and are gone.
const LIGHT = '#ffe9a8', FLASH = 10, PIECES = 7, LIFE = 54, FADES = 12, FALL = 0.55, W = 46; // ticks, but for the pieces, units a tick each tick, and units
const loaf = () => picture('loaf', () => {
  const cv = document.createElement('canvas'); cv.width = 120; cv.height = 76; const g = cv.getContext('2d'), crust = g.createLinearGradient(0, 6, 0, 70);
  crust.addColorStop(0, '#f0bf74'); crust.addColorStop(0.55, '#c27f35'); crust.addColorStop(1, '#6e3f16'); g.fillStyle = crust; g.beginPath(); g.ellipse(60, 40, 56, 31, 0, 0, 2 * Math.PI); g.fill();
  g.strokeStyle = '#f9e3b4'; g.lineWidth = 6; g.lineCap = 'round'; for (const x of [34, 58, 82]) { g.beginPath(); g.moveTo(x - 7, 26); g.quadraticCurveTo(x + 6, 32, x + 8, 48); g.stroke(); }
  return cv;
});

export function createLoaves({ calm = () => false } = {}) {
  const cut = createCut(); let flashes = [], burst = [];
  return {
    note(e, state) {
      if (cut(state)) { flashes = []; burst = []; }
      if (e.type === 'doubles') flashes.push({ born: state.tick, x: state.fighters[e.idx].x, h: getChar(state.fighters[e.idx].charId).stats.h });
      if (e.type === 'undouble' && !calm()) for (let j = 0; j < PIECES; j++) { const r = noise(state.tick + 7.3 * j), up = noise(state.tick + 3.1 * j); burst.push({ born: state.tick, x: e.x, y: state.fighters[e.idx].y + 50 + 100 * up, vx: 5 * (r - 0.5), vy: 5 + 5 * up, fish: j % 2 === 1, turn: 6 * r }); }
    },
    draw(ctx, view, tick) {
      const k = view.scale; flashes = flashes.filter((p) => tick - p.born < FLASH); burst = burst.filter((p) => tick - p.born < LIFE);
      for (const { born, x, h } of flashes) {
        const t = (tick - born) / FLASH, { sx, sy } = worldToScreen(view, x, h / 2), r = h * (0.7 + 0.9 * t) * k;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - t; ctx.drawImage(soft(LIGHT), sx - r, sy - r, 2 * r, 2 * r); ctx.restore();
      }
      for (const { born, x, y, vx, vy, fish, turn } of burst) {
        const t = tick - born, lands = (vy + Math.sqrt(vy * vy + 2 * FALL * y)) / FALL, n = Math.min(t, lands), at = { x: x + vx * n, y: Math.max(0, y + vy * n - (FALL * n * n) / 2) };
        ctx.save(); ctx.globalAlpha = Math.min(1, (LIFE - t) / FADES);
        if (fish) drawFish(ctx, view, { ...at, w: W, h: 24, dir: Math.sign(vx) || 1, tick }); // out of the water it goes on wriggling
        else { const p = worldToScreen(view, at.x, at.y + 11); ctx.translate(p.sx, p.sy); ctx.rotate(t < lands ? turn + 0.16 * vx * t : 0); ctx.drawImage(loaf(), (-W / 2) * k, -W * 0.317 * k, W * k, W * 0.633 * k); }
        ctx.restore();
      }
    },
    get count() { return burst.length; },
  };
}
