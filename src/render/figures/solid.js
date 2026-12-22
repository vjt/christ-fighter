import { rigOf } from '../../data/rigs/index.js';
import { STAGE } from '../../sim/constants.js';
import { createCut } from '../cut.js';
import { inAlt } from '../palette.js';
import { MODELS, urlOf } from './solid/models/index.js';
import { createScene, loadModel } from './solid/scene.js';

// The bodies in 3D (cast.js says what is asked of them). They are on a sheet of their own, `sheet`: what is behind them goes on a canvas under it, what is in
// front on one over it. Their shadows are on it too. It throws where there is no WebGL 2.
export function createSolid() {
  const sheet = document.createElement('canvas'), scene = createScene(sheet), cut = createCut();
  const models = new Map(), asked = new Set(); // by character: his model, once it is here
  let w = 0, h = 0, standing = null, tick = 0;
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
    floor() { /* with the bodies */ },
    draw(ctx, view, cast, lamps, state) {
      const other = cast.map(({ f }) => inAlt(state, f.idx)), who = cast.map(({ char }, i) => `${char.id} ${other[i]}`).join();
      if (who !== standing) { standing = who; scene.stand(cast.map(({ char }, i) => ({ model: models.get(char.id), look: MODELS[char.id], stands: rigOf(char).poses.idle.turn.arms, other: other[i] }))); }
      const fresh = cut(state), ticks = fresh ? 1 : state.tick - tick; tick = state.tick;
      cast.forEach((one, i) => { if (fresh) scene.cast[i].springs.reset(); scene.act(i, one, ticks); });
      scene.draw({
        view: { ...view, floor: STAGE.FLOOR_Y }, w, h, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: (w / 2 - view.offX) / view.scale, shown: cast.length,
      });
    },
  };
}
