import { rigOf } from '../../data/rigs/index.js';
import { STAGE } from '../../sim/constants.js';
import { createCut } from '../cut.js';
import { drawParcel } from '../props.js';
import { flatShadows } from './painted.js';
import { MODELS, urlOf } from './solid/models/index.js';
import { createScene, loadModel } from './solid/scene.js';

// The bodies in 3D (cast.js says what is asked of them). They are on a sheet of their own, `sheet`: what is behind them goes on a canvas under it, what is in
// front on one over it. Their shadows are on it too. Who has become a parcel (`box`) is no body any more: he is painted, and so is his shadow. It throws where there is no WebGL 2.
export function createSolid() {
  const sheet = document.createElement('canvas'), scene = createScene(sheet), cut = createCut();
  const models = new Map(), asked = new Set(); // by character: his model, once it is here
  let w = 0, h = 0, standing = null, tick = 0, detail = true;
  return {
    sheet,
    load(ids) {
      for (const id of ids) {
        if (asked.has(id) || !MODELS[id]) continue;
        asked.add(id); loadModel(urlOf(id)).then((model) => models.set(id, model), () => { /* he stays painted, and who fights him too */ });
      }
    },
    count: () => models.size, ready: () => models.size === asked.size,
    has: (ids) => ids.every((id) => models.has(id)),
    resize(width, height, dpr) { w = width; h = height; scene.resize(w, h, dpr); },
    set detail(on) { detail = on; scene.shadow = on; }, // see renderer.js
    floor(ctx, view, cast, lamps) { flatShadows(ctx, view, cast, lamps, (one) => !detail || one.box); }, // the others have theirs with the bodies
    draw(ctx, view, cast, lamps, state) {
      const who = cast.map(({ char, other }) => `${char.id} ${other}`).join();
      if (who !== standing) { standing = who; scene.stand(cast.map(({ char, other }) => ({ model: models.get(char.id), look: MODELS[char.id], stands: rigOf(char).poses.idle.turn.arms, other }))); }
      const fresh = cut(state), ticks = fresh ? 1 : state.tick - tick; tick = state.tick;
      cast.forEach((one, i) => { if (fresh) scene.cast[i].springs.reset(); scene.act(i, one, ticks); });
      scene.draw({
        view: { ...view, floor: STAGE.FLOOR_Y }, w, h, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: (w / 2 - view.offX) / view.scale, shown: cast.length,
      });
      for (const { f, box } of cast) if (box) drawParcel(ctx, view, { x: f.x, y: f.y, ...box });
    },
  };
}
