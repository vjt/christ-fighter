import { everyPage } from './letters.shared.js';
import { sb } from './helpers.js';
// Trial only: how large the small words can be on each page.
export async function sizes(page, tag, how) {
  await everyPage(page, async (name) => {
    const out = [];
    for (const n of [1.125, 1.1875, 1.25, 1.3125, 1.375, 1.4375, 1.5]) {
      const bad = await sb(page, async (v) => {
        document.documentElement.style.setProperty('--n', v); await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
        const w = innerWidth, h = innerHeight, all = [...document.querySelectorAll('#ui .panel *')].filter((e) => e.tagName !== 'CANVAS' && e.offsetParent !== null), bad = [];
        let least = 999; for (const e of all) { const r = e.getBoundingClientRect(); least = Math.min(least, r.x, r.y, w - r.right, h - r.bottom); }
        if (least < -0.5) bad.push(`out ${Math.round(-least)}`);
        const glass = document.querySelector('.guide.touch'), main = document.querySelector('#ui [data-main]'); if (main && !glass) { const air = h - main.getBoundingClientRect().bottom; if (air < 14) bad.push(`air ${Math.round(air)}`); }
        const rows = all.filter((e) => ['DT', 'DD'].includes(e.tagName) && Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) > 1).length; if (rows) bad.push(`broken ${rows}`);
        if (glass) {
          const words = all.flatMap((e) => [...e.childNodes].filter((q) => q.nodeType === 3 && q.data.trim()).flatMap((q) => { const g = document.createRange(); g.selectNodeContents(q); return [...g.getClientRects()].map((r) => ({ t: e.closest('.at')?.className, x: r.x, y: r.y + 2, r: r.right, b: r.bottom - 2 })); }));
          for (const [k, b] of Object.entries(window.__sb.layout.buttons)) for (const t of words) { const [x, y, r] = k === 'super' ? [Math.max(b.x + b.h / 2, Math.min(b.x + b.w - b.h / 2, (t.x + t.r) / 2)), b.y + b.h / 2, b.h / 2] : [b.cx, b.cy, b.r]; if (Math.hypot(Math.max(t.x - x, 0, x - t.r), Math.max(t.y - y, 0, y - t.b)) < r - 1) bad.push(`${t.t} on ${k}`); }
          for (const [i, a] of words.entries()) for (const b of words.slice(i + 1)) if (a.t !== b.t && a.r > b.x + 1 && b.r > a.x + 1 && a.b > b.y + 2 && b.b > a.y + 2) bad.push(`${a.t} on ${b.t}`);
        }
        return [...new Set(bad)].join(', ') || 'ok';
      }, n); out.push(`${n}:${bad}`);
    }
    await sb(page, () => document.documentElement.style.removeProperty('--n')); console.log(`SIZES ${tag} ${name} | ${out.join(' | ')}`);
  }, how);
}
