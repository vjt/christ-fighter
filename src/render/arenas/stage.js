import { STAGE } from '../../sim/constants.js';
import { floorShift } from '../camera.js';
import { dice } from '../dice.js';
import { loadPicture } from '../picture.js';
import { glow } from './brushes.js';

// Where a fight is: one place at a time, drawn from its data (arenas/<id>.js); none of them is named here. Coordinates are view
// units with y down; the picture is 960x540 of them at its full size, more at the sides or above and below.
//
// A place:
//   id, music   its name in assets/arenas/ and in the data; the piece of data/music.js, or null for silence
//   planes      from the farthest to the nearest, each painted once and then moved by its distance:
//     far       how much of the camera's way it goes: 1 is as far as the sky, BACK is what stands where the floor begins, 0 is where they fight, less than 0 is nearer
//               than they are; null is the floor, which lies from BACK to under our feet
//     clear     whether what is behind it is seen through it
//     paint(g, b, rnd)   paints it in view units: `b` is what of it must be there, { l, t, r, b }, `rnd` its dice (`seed`); or
//     picture   a file of the place, `<picture>.webp`, which is at `box`
//     box       [l, t, r, b]: no more than this of it exists; where a side is null, it goes as far as is seen
//     through   [from, to]: it is only seen through an opening of the plane at BACK, so no more of it is made than the camera can ever show there
//     front     it is before the bodies, not behind them
//     alive(ctx, t)      what moves on it, drawn over it every frame, with it: a few calls
//   lamps       the two that light the bodies, at BACK. One that stands is in the picture of its plane, and is here only for its light: `x`, `y`. One that hangs: `hook` [x, y] and
//               `cord`, how far under the hook its light is; it swings, so it is in no plane: it is drawn every frame, turned round its hook. `late`: how many ticks its flame is behind the other's
//   lamp        what they are: `color` on the bodies; on the picture `glow` (from the middle out), `reach` units wide, as strong as `steady` and the `waves` [how much, how slowly] added to it;
//               and of those that hang, the picture: `paint(g)` or `picture`, and its `box`, both in units from the hook
//   night       the light that is everywhere, on the bodies: `sky` from above, and `bounce`, how much of the lamps the floor sends back
export const FAR = 396;                    // where the floor begins; the fighters stand at STAGE.FLOOR_Y, nearer to us
export const BACK = floorShift(1, FAR);    // what stands there goes this much of the camera's way
const MARGIN = 12;    // units painted beyond the screen, for the shake
const SHARP = 2;      // pixels to a unit, at most, of what is painted: it is all behind the fighters, soft and dark, and a large sharp screen would ask for four, 154 MB of them

// The corners go dark, so the eye stays on the fight.
function paintDark(g, b) {
  const f = g.createRadialGradient(480, 330, 190, 480, 330, 720);
  f.addColorStop(0, 'rgba(4, 3, 10, 0)'); f.addColorStop(1, 'rgba(4, 3, 10, 0.72)');
  g.fillStyle = f; g.fillRect(b.l, b.t, b.r - b.l, b.b - b.t);
}
// A picture that is all here, and read: drawing it does not wait.
const arrived = (img) => new Promise((done) => {
  const read = () => img.decode().then(done, done);
  if (img.complete && img.naturalWidth) read(); else img.addEventListener('load', read, { once: true });
});

// `camera`: `look()` is how far it is from the middle of the stage, `sights()` the views at the ends of its way. `get(file)`: a picture. `swing(i)`: how far from straight down lamp `i` hangs now, in radians,
// to our right if more than 0.
export function createStage({ calm = () => false, camera, get = loadPicture, swing = () => 0 }) {
  const canvas = () => document.createElement('canvas');
  const light = canvas(), dark = canvas();
  let place = null, planes = [], hung = [], pictures = {}, ready = false, screen = null, nearer = false; // `hung`: the picture of each lamp that hangs; `screen`: what resize() was last asked; `nearer`: something is before the bodies
  let key = null, all = null, still = null, at = 0, tick = 0; // `all`: what the screen shows at the full size, `still`: that view
  const range = ({ offX, offY, scale }, cssW, cssH) => {
    const l = -offX / scale - MARGIN, t = -offY / scale - MARGIN;
    return { l, t, r: l + cssW / scale + 2 * MARGIN, b: t + cssH / scale + 2 * MARGIN };
  };
  const strength = ({ steady, waves }, t) => waves.reduce((sum, [much, slow]) => sum + much * Math.sin(t / slow), steady);
  const angle = (i) => (calm() ? 0 : swing(i));
  // Where the light of a lamp is now, on its plane: one that hangs is at the end of its cord.
  const lightOf = (lamp, i) => { if (!lamp.hook) return lamp; const a = angle(i), [x, y] = lamp.hook; return { x: x + lamp.cord * Math.sin(a), y: y + lamp.cord * Math.cos(a) }; };
  // The planes on one side of the bodies, each moved by its distance. From here on, view units.
  function show(ctx, scene, t, front) {
    const k = scene.scale;
    ctx.save();
    ctx.translate(scene.offX, scene.offY); ctx.scale(k, k);
    for (const p of planes) {
      if (!p.cut || !!p.front !== front) continue;
      const { l, r, t: top, b } = p.cut;
      ctx.save();
      if (p.far === null) ctx.transform(1, 0, -floorShift(at, STAGE.FLOOR_Y - 1), 1, floorShift(at, 0), 0);
      else ctx.translate(at * p.far, 0);
      ctx.drawImage(p.cv, l, top, r - l, b - top);
      p.alive?.(ctx, t);
      ctx.restore();
    }
  }

  return {
    // The place of the next fight. What the one before held is let go; the pictures of this one are asked for, and it is painted when they are all here.
    enter(next) {
      for (const { cv } of [...planes, ...hung.filter(Boolean)]) cv.width = cv.height = 0;
      for (const img of Object.values(pictures)) img.onerror = null; // one that has not come is not asked for again
      place = next; key = null;
      planes = place.planes.map((p) => ({ ...p, cv: canvas(), cut: null }));
      hung = place.lamps.map(({ hook }) => (hook ? { cv: canvas() } : null));
      light.width = light.height = 256;
      glow(light.getContext('2d'), 128, 128, 128, place.lamp.glow);
      pictures = Object.fromEntries([...planes, place.lamp].filter((p) => p.picture).map((p) => [p.picture, get(`assets/arenas/${place.id}/${p.picture}.webp`)]));
      const asked = Object.values(pictures), here = () => { if (place !== next) return; ready = true; if (screen) this.resize(...screen); };
      ready = false; if (asked.length) Promise.all(asked.map(arrived)).then(here); else here();
    },
    get ready() { return ready; },
    get place() { return place; },
    // what the planes take, once painted: counted, as wide and high as they are
    get memory() { return [light, dark, ...[...planes, ...hung.filter(Boolean)].map((p) => p.cv)].reduce((sum, cv) => sum + cv.width * cv.height * 4, 0); },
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
        if (!(b.r > b.l && b.b > b.t)) { p.cut = null; p.cv.width = p.cv.height = 0; continue; } // none of it is ever seen on this screen
        const k = p.k = sharp(img, R - L);
        p.cut = b;
        p.cv.width = Math.ceil((b.r - b.l) * k); p.cv.height = Math.ceil((b.b - b.t) * k);
        const g = p.cv.getContext('2d', { alpha: p.clear });
        g.setTransform(k, 0, 0, k, -b.l * k, -b.t * k);
        if (img) g.drawImage(img, L, T, R - L, B - T); else p.paint(g, b, dice(p.seed));
      }
      nearer = planes.some((p) => p.front && p.cut);
      // The lamps that hang, each a small picture of its own. At rest it is as if it were painted on what it hangs before: so it is made of the pixels of that plane, which begin
      // where the plane does and are as large as the plane is drawn, a little less than they were painted.
      const { box: [L, T, R, B] = [], paint } = place.lamp, img = pictures[place.lamp.picture], k = sharp(img, R - L), wall = planes.findLast((p) => p.cut && p.far === BACK && p.k === k);
      place.lamps.forEach(({ hook }, i) => {
        if (!hook) return;
        const s = hung[i], [x, y] = hook, [l, t] = wall ? [wall.cut.l, wall.cut.t] : [x + L, y + T], [px, py] = wall ? [(wall.cut.r - l) / wall.cv.width, (wall.cut.b - t) / wall.cv.height] : [1 / k, 1 / k];
        const col = Math.floor((x + L - l) * k), row = Math.floor((y + T - t) * k);
        s.cv.width = Math.ceil((x + R - l) * k) - col; s.cv.height = Math.ceil((y + B - t) * k) - row;
        s.x = l + col * px - x; s.y = t + row * py - y; s.w = s.cv.width * px; s.h = s.cv.height * py;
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
    lamps: () => place.lamps.map((lamp, i) => { const { x, y } = lightOf(lamp, i); return { x: x + floorShift(at, FAR), y, power: strength(place.lamp, tick - (lamp.late ?? 0)) / place.lamp.steady }; }),
    // What is behind the bodies. `scene` is the view with the shake in it.
    draw(ctx, scene, state) {
      if (!key) return;
      at = camera.look(); tick = calm() ? 0 : state.tick;
      const k = scene.scale;
      show(ctx, scene, tick, false);
      place.lamps.forEach(({ hook }, i) => {
        if (!hook) return;
        const { cv, x, y, w, h } = hung[i], a = angle(i);
        ctx.save();
        ctx.translate(hook[0] + at * BACK, hook[1]); if (a) ctx.rotate(-a);
        ctx.drawImage(cv, x, y, w, h);
        ctx.restore();
      });
      const of = still.scale / k; // the dark is of the screen: it neither pans nor gets smaller
      ctx.drawImage(dark, (still.offX - scene.offX) / k + all.l * of, (still.offY - scene.offY) / k + all.t * of, (all.r - all.l) * of, (all.b - all.t) * of);
      const r = place.lamp.reach;
      ctx.globalCompositeOperation = 'lighter';
      let lit = null;
      place.lamps.forEach((lamp, i) => {
        const { x, y } = lightOf(lamp, i), now = strength(place.lamp, tick - (lamp.late ?? 0)); if (now !== lit) ctx.globalAlpha = lit = now;
        ctx.drawImage(light, x + floorShift(at, FAR) - r, y - r, 2 * r, 2 * r);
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
