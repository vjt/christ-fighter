import { expect } from '@playwright/test';
import { boot, sb } from './helpers.js';

// The picture of the two of the title does not come the first time that it is asked for, and the net is back at once: it is asked for again, once, and it comes. Without it the pictures of the game are never all here, and nothing
// that waits for them comes. WebKit asked for nothing the second time, and said that it had failed.
export async function lostOnce(page) {
  let n = 0; await page.route('**/assets/title.webp', (r) => { n += 1; return n === 1 ? r.abort() : r.continue(); });
  await boot(page, 'seed=1'); await expect.poll(() => sb(page, () => window.__sb.artReady)).toBe(true); expect(n).toBe(2);
}

// One that does not come twice: each time is one `error`, and to empty the image before it is asked for again is none, or what is counted and what is waited for would double.
export async function lostTwice(page) {
  let n = 0; await page.route('**/assets/arenas/grotto/deep.webp', (r) => { n += 1; return n < 3 ? r.abort() : r.continue(); });
  await boot(page, 'seed=1');
  const seen = await sb(page, async () => {
    const { loadPicture } = await import(new URL('src/render/picture.js', location.href).href), img = loadPicture('assets/arenas/grotto/deep.webp'); let errors = 0;
    img.addEventListener('error', () => { errors += 1; });
    const came = await Promise.race([new Promise((done) => { img.addEventListener('load', () => done(true)); }), new Promise((done) => { setTimeout(() => done(false), 8000); })]); // three seconds, if all is well
    return { came, errors, fails: img.fails, wide: img.naturalWidth > 0 };
  });
  expect(seen).toEqual({ came: true, errors: 2, fails: 2, wide: true }); expect(n).toBe(3);
}
