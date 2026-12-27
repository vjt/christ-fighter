import { sb } from './helpers.js';

// The page is not left to its own clock: the frames come when they are asked for, so the game goes on as many ticks as it is told and stands still to be looked at.
export const MOST = 12; // ticks in one step: the game takes no more than a quarter of a second at a time

function install() { // in the page, before anything else
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false, ahead = 0;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t + ahead; f(now); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); ahead = now - performance.now(); return window.__sb.state.tick; }, leave() { const f = next; next = null; held = false; if (f) window.requestAnimationFrame(f); } };
}
// Before the page is opened; and once it is, from when its own clock stands still.
export const withClock = (page) => page.addInitScript(install);
export const hold = (page) => sb(page, () => window.__clock.hold());
export const leave = (page) => sb(page, () => window.__clock.leave()); // and to its own clock again, which goes on from there
export async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
export const keys = async (page, ...all) => { for (const k of all) await page.keyboard.down(k); for (const k of all) await page.keyboard.up(k); };
