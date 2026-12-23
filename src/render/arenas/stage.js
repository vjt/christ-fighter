import { STAGE } from '../../sim/constants.js';
import { floorShift } from '../camera.js';
import { dice } from '../dice.js';
import { loadPicture } from '../picture.js';
import { gustOf, sinceOf, swingOf } from '../lights.js';
import { glow } from './brushes.js';

// Where a fight is: one place at a time, drawn from its data (arenas/<id>.js); none of them is named here. Coordinates are view
// units with y down; the picture is 960x540 of them at its full size, more at the sides or above and below.
//
// A place:
//   id, music   its name in assets/arenas/ and in the data; its piece of data/music.js, or null: then the piece of the stable plays
//   planes      from the farthest to the nearest, each painted once and then moved by its distance:
//     far       how much of the camera's way it goes: 1 is as far as the sky, BACK is what stands where the floor begins, 0 is where they fight, less than 0 is nearer
//               than they are; null is the floor, which lies from BACK to under our feet
//     clear     whether what is behind it is seen through it
//     paint(g, b, rnd)   paints it in view units: `b` is what of it must be there, { l, t, r, b }, `rnd` its dice (`seed`); or
//     picture   a file of the place, `<picture>.webp`, which is at `box`
//     box       [l, t, r, b]: no more than this of it exists; where a side is null, it goes as far as is seen
//     parts     [[l, t, r, b], ...]: where in it there is something: the rest is empty, and is neither kept nor drawn. Without it, all of it. No two of them touch: the edge
//               of a part is not made of the same pixels as its middle, and where two met on a thing a line could show
//     through   [from, to]: it is seen through an opening of the plane at BACK, so no more of it is made than the camera can ever show there.
//     sealed    and through nothing else, not a gap between two planks: then no more of it is drawn in a frame than the opening shows now
//     front     it is before the bodies, not behind them
//     alive(ctx, t, glow, gust)   what moves on it, drawn over it every frame, with it: a few calls. `glow` is the picture of the light of a lamp, for a small flame;
//               `gust(x)`: how much of its strength a flame at x has now, 1 if no blow shook the stage
//   lamps       the two that light the bodies, at BACK. One that stands is in the picture of its plane, and is here only for its light: `x`, `y`. One that hangs: `hook` [x, y] and
//               `cord`, how far under the hook its light is; it swings, so it is in no plane: it is drawn every frame, turned round its hook. `late`: how many ticks its flame is behind the other's
//   lamp        what they are: `color` on the bodies; on the picture `glow` (from the middle out), `reach` units wide, as strong as `steady` and the `waves` [how much, how slowly] added to it;
//               and of those that hang, the picture: `paint(g)` or `picture`, and its `box`, both in units from the hook. What a blow that shakes the stage does to them
//               (lights.js): `sway`, to those that hang, and `gutter`, to the flame of each, with a third number: how wide the flame is, in units, for the shade that
//               lies on it while it is low; without them, nothing
//   night       the light that is everywhere, on the bodies: `sky` from above, and `bounce`, how much of the lamps the floor sends back
export const FAR = 396;                    // where the floor begins; the fighters stand at STAGE.FLOOR_Y, nearer to us
export const BACK = floorShift(1, FAR);    // what stands there goes this much of the camera's way
export const WALL = STAGE.FLOOR_Y - FAR;   // and is so many units behind the line of the fighters
const MARGIN = 12;    // units painted beyond the screen, for the shake
const SHARP = 2;      // pixels to a unit, at most, of what is painted: it is all behind the fighters, soft and dark, and a large sharp screen would ask for four, 154 MB of them
const EDGE = 4;       // units drawn beyond the edge of an opening: a pixel at the edge of what is drawn is made of less than its neighbours
const TRIES = 3;      // a picture that fails so many times does not come
const NONE = [];      // no blow
const SHADE = [[0, 'rgba(4, 3, 10, 1)'], [0.45, 'rgba(4, 3, 10, 0.72)'], [1, 'rgba(4, 3, 10, 0)']]; // the dark that lies on a flame a blow blew at, from its middle out

// The corners go dark, so the eye stays on the fight.
function paintDark(g, b) {
  const f = g.createRadialGradient(480, 330, 190, 480, 330, 720);
  f.addColorStop(0, 'rgba(4, 3, 10, 0)'); f.addColorStop(1, 'rgba(4, 3, 10, 0.72)');
  g.fillStyle = f; g.fillRect(b.l, b.t, b.r - b.l, b.b - b.t);
}
// A picture that is all here, and read: drawing it does not wait. Or that failed `TRIES` times, seen from here or not (picture.js counts them): then it says false.
const arrived = (img) => new Promise((done) => {
  const read = () => img.decode().then(() => done(true), () => done(true)), lost = () => { if (img.fails >= TRIES) done(false); };
  if (img.complete && img.naturalWidth) read(); else { img.addEventListener('load', read, { once: true }); img.addEventListener('error', lost); lost(); }
});

// `camera`: `look()` is how far it is from the middle of the stage, `sights()` the views at the ends of its way. `get(file)`: a picture. `blows(state)`: the blows that shake
// the stage now (impact.js): the lights of the place answer them. With less motion they answer none.
export function createStage({ calm = () => false, camera, get = loadPicture, blows = () => NONE }) {
  const canvas = () => document.createElement('canvas');
  const light = canvas(), dark = canvas(), shade = canvas();
  let place = null, planes = [], hung = [], pictures = {}, asked = null, ready = false, screen = null, nearer = false; // `asked`: the place whose pictures were asked for before one goes there; `hung`: the picture of each lamp that hangs; `screen`: what resize() was last asked; `nearer`: something is before the bodies
  const held = () => [...planes.flatMap((p) => p.bits), ...hung.filter(Boolean)].map((x) => x.cv); // the canvases of the place
  const picturesOf = (p) => Object.fromEntries([...p.planes, p.lamp].filter((x) => x.picture).map((x) => [x.picture, get(`assets/arenas/${p.id}/${x.picture}.webp`)]));
  const quit = (all) => { for (const img of all) img.onerror = null; }; // one that has not come is not asked for again
  let key = null, all = null, still = null, at = 0, tick = 0, struck = NONE; // `all`: what the screen shows at the full size, `still`: that view; `struck`: the blows of the frame that is drawn
  const range = ({ offX, offY, scale }, cssW, cssH) => {
    const l = -offX / scale - MARGIN, t = -offY / scale - MARGIN;
    return { l, t, r: l + cssW / scale + 2 * MARGIN, b: t + cssH / scale + 2 * MARGIN };
  };
  const strength = ({ steady, waves }, t) => waves.reduce((sum, [much, slow]) => sum + much * Math.sin(t / slow), steady);
  // What the blows do to the lights (lights.js). How far from straight down a lamp that hangs at `x` is now, in radians, to our right if more than 0: each blow adds its
  // swing, as it does to a thing that hangs. And how much of its strength a flame at `x` has: the blow that takes most of it.
  const angle = (x) => { const { sway } = place.lamp; let a = 0; if (sway) for (const b of struck) a += swingOf(sinceOf(tick, b, x), b, sway); return a; };
  const gust = (x) => { const { gutter } = place.lamp; let left = 1; if (gutter) for (const b of struck) left = Math.min(left, gustOf(sinceOf(tick, b, x), b, gutter)); return left; };
  const xOf = (lamp) => (lamp.hook ? lamp.hook[0] : lamp.x);
  const flame = (lamp) => strength(place.lamp, tick - (lamp.late ?? 0)) * gust(xOf(lamp));
  // Where the light of a lamp is now, on its plane: one that hangs is at the end of its cord.
  const lightOf = (lamp) => { if (!lamp.hook) return lamp; const [x, y] = lamp.hook, a = angle(x); return { x: x + lamp.cord * Math.sin(a), y: y + lamp.cord * Math.cos(a) }; };
  // The planes on one side of the bodies, each moved by its distance. From here on, view units.
  function show(ctx, scene, t, front) {
    const k = scene.scale;
    ctx.save();
    ctx.translate(scene.offX, scene.offY); ctx.scale(k, k);
    for (const p of planes) {
      if (!p.cut || !!p.front !== front) continue;
      ctx.save();
      if (p.far === null) ctx.transform(1, 0, -floorShift(at, STAGE.FLOOR_Y - 1), 1, floorShift(at, 0), 0);
      else ctx.translate(at * p.far, 0);
      for (const { cv, x, y, w, h } of p.bits) {
        if (!p.sealed) { ctx.drawImage(cv, x, y, w, h); continue; }
        // behind a sealed opening: the whole columns of it that the opening shows now
        const px = w / cv.width, from = at * (BACK - p.far) - x, c0 = Math.max(0, Math.floor((p.through[0] + from - EDGE) / px)), c1 = Math.min(cv.width, Math.ceil((p.through[1] + from + EDGE) / px));
        if (c1 > c0) ctx.drawImage(cv, c0, 0, c1 - c0, cv.height, x + c0 * px, y, (c1 - c0) * px, h);
      }
      p.alive?.(ctx, t, light, gust);
      ctx.restore();
    }
  }

  return {
    // The pictures of a place, asked for before one goes there: it says, later, whether they all came. Not if one of them failed, nor if another place was asked
    // for meanwhile, or none (null). What is drawn does not change: `enter` does that.
    ask(next) {
      if (asked?.place === next) return asked.came;
      if (asked) { quit(asked.all); asked.done(false); asked = null; }
      if (!next) return Promise.resolve(false);
      const got = picturesOf(next), all = Object.values(got), mine = { place: next, got, all, here: 0 };
      mine.came = new Promise((done) => { mine.done = done; });
      asked = mine;
      for (const img of all) arrived(img).then((came) => { if (asked !== mine) return; if (!came) this.ask(null); else if (++mine.here === all.length) mine.done(true); });
      if (!all.length) mine.done(true);
      return mine.came;
    },
    // The place of the next fight, or none (null): what the one before held is let go. If its pictures are here (`ask`) it is painted now; else they are asked for,
    // and nothing is drawn until they have all come.
    enter(next) {
      for (const cv of held()) cv.width = cv.height = 0;
      if (!ready) quit(Object.values(pictures));
      const mine = asked?.place === next ? asked : null;
      if (mine) { asked = null; mine.done(false); }
      place = next; key = null; ready = false; planes = []; hung = []; pictures = {};
      if (!next) return;
      planes = place.planes.map((p) => ({ ...p, bits: [], cut: null }));
      hung = place.lamps.map(({ hook }) => (hook ? { cv: canvas() } : null));
      light.width = light.height = 256; shade.width = shade.height = 64;
      glow(shade.getContext('2d'), 32, 32, 32, SHADE);
      glow(light.getContext('2d'), 128, 128, 128, place.lamp.glow);
      pictures = mine?.got ?? picturesOf(next);
      const all = Object.values(pictures), here = () => { if (place !== next) return; ready = true; if (screen) this.resize(...screen); };
      if (!all.length || mine?.here === all.length) here(); else Promise.all(all.map(arrived)).then((came) => { if (came.every(Boolean)) here(); });
    },
    get ready() { return ready; },
    get place() { return place; },
    // what the planes take, once painted: counted, as wide and high as they are
    get memory() { return [light, dark, shade, ...held()].reduce((sum, cv) => sum + cv.width * cv.height * 4, 0); },
    // paints everything that stands still, for this size of the screen
    resize(cssW, cssH, dpr, view) {
      screen = [cssW, cssH, dpr, view];
      const sights = camera.sights(), now = JSON.stringify([cssW, cssH, dpr, sights, place?.id]);
      if (key === now || !view.scale || !ready) return; // a rotation reports its new size three times
      key = now;
      all = range(view, cssW, cssH); still = view;
      const seen = sights.map((s) => ({ ...range(s.view, cssW, cssH), at: s.at }));
      const top = Math.min(...seen.map((s) => s.t)), low = Math.max(...seen.map((s) => s.b)), most = Math.max(...seen.map((s) => Math.abs(s.at)));
      const sharp = (img, wide) => Math.min(img ? img.naturalWidth / wide : SHARP, view.scale * dpr); // pixels to a unit: a picture has those it has
      for (const p of planes) {
        const floor = p.far === null, goes = floor ? [BACK, floorShift(1, low)] : [p.far]; // of the way of the camera
        let l = Math.min(...seen.flatMap((s) => goes.map((go) => s.l - s.at * go))), r = Math.max(...seen.flatMap((s) => goes.map((go) => s.r - s.at * go)));
        if (p.through) { l = Math.max(l, p.through[0] - most * p.far) - MARGIN; r = Math.min(r, p.through[1] + most * p.far) + MARGIN; }
        const [L, T, R, B] = p.box ?? [], img = pictures[p.picture];
        const b = { l: Math.max(l, L ?? -Infinity), r: Math.min(r, R ?? Infinity), t: Math.max(floor ? FAR : top, T ?? -Infinity), b: Math.min(Math.max(low, FAR + 1), B ?? Infinity) };
        for (const { cv } of p.bits) cv.width = cv.height = 0;
        p.bits = []; p.cut = null;
        if (!(b.r > b.l && b.b > b.t)) continue; // none of it is ever seen on this screen
        const k = p.k = sharp(img, R - L), W = Math.ceil((b.r - b.l) * k), H = Math.ceil((b.b - b.t) * k);
        p.cut = b; p.px = (b.r - b.l) / W; p.py = (b.b - b.t) / H; // a pixel of it on the screen: a little smaller than it was painted
        // one canvas of `w` x `h` pixels, which begins `col` and `row` pixels into the plane, and all of the plane painted on it; and where it is drawn
        const sheet = (col, row, w, h) => {
          const cv = canvas(); cv.width = w; cv.height = h;
          const g = cv.getContext('2d', { alpha: p.clear });
          g.setTransform(k, 0, 0, k, -b.l * k - col, -b.t * k - row);
          if (img) g.drawImage(img, L, T, R - L, B - T); else p.paint(g, b, dice(p.seed));
          return { cv, x: b.l + col * p.px, y: b.t + row * p.py, w: w * p.px, h: h * p.py };
        };
        if (!p.parts) { p.bits = [{ ...sheet(0, 0, W, H), x: b.l, y: b.t, w: b.r - b.l, h: b.b - b.t }]; continue; }
        const whole = img ? null : sheet(0, 0, W, H).cv; // what is painted is painted once, and its parts taken from it
        for (const [l0, t0, r0, b0] of p.parts) {
          const col = Math.max(0, Math.floor(((l0 ?? b.l) - b.l) * k)), row = Math.max(0, Math.floor(((t0 ?? b.t) - b.t) * k));
          const w = Math.min(W, Math.ceil(((r0 ?? b.r) - b.l) * k)) - col, h = Math.min(H, Math.ceil(((b0 ?? b.b) - b.t) * k)) - row;
          if (!(w > 0 && h > 0)) continue;
          if (img) { p.bits.push(sheet(col, row, w, h)); continue; }
          const cv = canvas(); cv.width = w; cv.height = h;
          cv.getContext('2d', { alpha: p.clear }).drawImage(whole, -col, -row);
          p.bits.push({ cv, x: b.l + col * p.px, y: b.t + row * p.py, w: w * p.px, h: h * p.py });
        }
        if (whole) whole.width = whole.height = 0;
      }
      nearer = planes.some((p) => p.front && p.cut);
      // The lamps that hang, each a small picture of its own. At rest it is as if it were painted on what it hangs before: so it is made of the pixels of that plane, which begin
      // where the plane does and are as large as the plane is drawn, a little less than they were painted.
      const { box: [L, T, R, B] = [], paint } = place.lamp, img = pictures[place.lamp.picture], k = sharp(img, R - L), wall = planes.findLast((p) => p.cut && p.far === BACK && p.k === k);
      place.lamps.forEach(({ hook }, i) => {
        if (!hook) return;
        const s = hung[i], [x, y] = hook, [l, t] = wall ? [wall.cut.l, wall.cut.t] : [x + L, y + T], [px, py] = wall ? [wall.px, wall.py] : [1 / k, 1 / k];
        const col = Math.floor((x + L - l) * k), row = Math.floor((y + T - t) * k);
        s.cv.width = Math.ceil((x + R - l) * k) - col; s.cv.height = Math.ceil((y + B - t) * k) - row;
        s.x = l + col * px - x; s.y = t + row * py - y; s.w = s.cv.width * px; s.h = s.cv.height * py; s.far = Math.hypot(Math.max(-L, R), B); // no part of it is farther from the hook
        const g = s.cv.getContext('2d');
        g.setTransform(k, 0, 0, k, (x - l) * k - col, (y - t) * k - row);
        if (img) g.drawImage(img, L, T, R - L, B - T); else paint(g);
      });
      dark.width = 192; dark.height = 108; // smooth: it can be small
      const g = dark.getContext('2d');
      g.setTransform(dark.width / (all.r - all.l), 0, 0, dark.height / (all.b - all.t), (-all.l * dark.width) / (all.r - all.l), (-all.t * dark.height) / (all.b - all.t));
      paintDark(g, all);
    },
    // where the lamps hang now, in view units, and how strong each is against its usual
    lamps: () => place.lamps.map((lamp) => { const { x, y } = lightOf(lamp); return { x: x + floorShift(at, FAR), y, power: flame(lamp) / place.lamp.steady }; }),
    // What is behind the bodies. `scene` is the view with the shake in it.
    draw(ctx, scene, state) {
      if (!key) return;
      at = camera.look(); tick = calm() ? 0 : state.tick; struck = calm() ? NONE : blows(state);
      const k = scene.scale, l = -scene.offX / k, r = (screen[0] - scene.offX) / k, shift = at * BACK; // the screen from side to side; where the plane at BACK is
      show(ctx, scene, tick, false);
      place.lamps.forEach(({ hook }, i) => {
        if (!hook) return;
        const { cv, x, y, w, h, far } = hung[i], a = angle(hook[0]);
        if (hook[0] + shift + far < l || hook[0] + shift - far > r) return;
        if (!a) { ctx.drawImage(cv, hook[0] + shift + x, hook[1] + y, w, h); return; } // at rest it is one more picture
        ctx.save();
        ctx.translate(hook[0] + shift, hook[1]); ctx.rotate(-a);
        ctx.drawImage(cv, x, y, w, h);
        ctx.restore();
      });
      const of = still.scale / k; // the dark is of the screen: it neither pans nor gets smaller
      ctx.drawImage(dark, (still.offX - scene.offX) / k + all.l * of, (still.offY - scene.offY) / k + all.t * of, (all.r - all.l) * of, (all.b - all.t) * of);
      // A flame that a blow blew at is dark by as much as it has lost: a shade on it, as wide as the place says that it burns.
      const wide = place.lamp.gutter?.[2];
      if (wide) place.lamps.forEach((lamp) => {
        const lost = 1 - gust(xOf(lamp));
        if (!(lost > 0)) return;
        const spot = lightOf(lamp), x = spot.x + floorShift(at, FAR);
        if (x + wide < l || x - wide > r) return;
        ctx.globalAlpha = lost; ctx.drawImage(shade, x - wide / 2, spot.y - wide / 2, wide, wide);
      });
      // The pool of each lamp, added, if any of it is on the screen.
      const reach = place.lamp.reach;
      ctx.globalCompositeOperation = 'lighter';
      let lit = null;
      place.lamps.forEach((lamp) => {
        const spot = lightOf(lamp), x = spot.x + floorShift(at, FAR), now = flame(lamp);
        if (x + reach < l || x - reach > r) return;
        if (now !== lit) ctx.globalAlpha = lit = now;
        ctx.drawImage(light, x - reach, spot.y - reach, 2 * reach, 2 * reach);
      });
      ctx.restore();
    },
    // What is before them: after the bodies and all that flies, under the bars.
    front(ctx, scene) {
      if (!key || !nearer) return;
      show(ctx, scene, tick, true); ctx.restore();
    },
  };
}
