import { STAGE } from '../../sim/constants.js';
import { createCut } from '../cut.js';
import { STORED } from '../../data/stored.js';
import { MODELS, READY, urlOf } from './solid/models/index.js';
import { createScene, dropModel, loadFile, modelIn, readModel } from './solid/scene.js';

// The bodies in 3D (cast.js says what is asked of them). They are on a sheet of their own, `sheet`: what is behind them goes on a canvas under it, what is in
// front on one over it. Their shadows are on it too. It throws where there is no WebGL 2. `quiet()`: a promise, kept when nobody fights: a file is read then, which
// takes a phone longer than a frame. `shadows`: what draws them flat, as those of the painted bodies: it comes with the things of a fight, and is not imported here, or what does not come for one
// would be lost for the other (late.js).
export function createSolid({ quiet = async () => {}, shadows = () => {} } = {}) {
  const sheet = document.createElement('canvas'), scene = createScene(sheet), cut = createCut();
  const kept = new Map(); // by character: { id, file, model, part, lost, stop }: his file until it is read, his model once it is, how much has come, whether it did not come, and what gives it up while it comes
  let next = null; // the same, of who comes after this match: his file alone, which is read when that match is made
  let w = 0, h = 0, standing = null, tick = 0, detail = true, lit = null; // `lit`: the place whose light the bodies have, null in the stable
  const modelOf = (id) => kept.get(id)?.model;
  function ask(id) {
    const stop = new AbortController(), one = { id, file: null, model: null, part: 0, lost: false, stop };
    one.file = loadFile(urlOf(id), (bytes, all) => { one.part = Math.min(1, bytes / (STORED[id]?.bytes || all || Infinity)); }, stop.signal); one.file.catch(() => { one.lost = true; });
    return one;
  }
  // Two on the graphics chip and no more, 13 MB each: who is not on the stage is asked for again when he is back, and the browser has kept his file.
  const tidy = (here) => { for (const [id, { model }] of kept) if (model && !here.includes(id)) { dropModel(model); kept.delete(id); } };
  return {
    sheet,
    // `ids`: who fights next, as far as it is known. If one of them is in no file the match is painted (`lost`): nobody's file is asked for then, and one that
    // is coming is given up, because the line is for what a painted match needs. A file that more() has asked for already is taken as it is, whole or not.
    // A promise, kept when each of them is here or did not come.
    load(ids) {
      const painted = ids.some((id) => !READY.includes(id));
      for (const id of ids) {
        const was = kept.get(id);
        if (painted) { if (was && !was.model && !was.lost) { was.stop.abort(); kept.delete(id); } continue; }
        if (was && !was.lost) continue;
        const one = next?.id === id && !next.lost ? next : ask(id); if (one === next) next = null;
        kept.set(id, one); one.done = one.file.then(async (file) => { await quiet(); return modelIn(file); }).then((model) => { one.file = null; readModel(model, MODELS[id]); one.model = model; one.part = 1; }).catch(() => { one.lost = true; });
      }
      return Promise.all(ids.map((id) => kept.get(id)?.done));
    },
    // `me` fights `him` after this match: his file comes meanwhile. Called at every frame: in a fight only the bytes come, and they are read when that match is made. What is waited for goes first: the models of this match,
    // and what else the caller knows of (`busy`). With another one, or with nobody, the one that was coming is given up. A file that did not come is asked for again
    // only by load().
    more(me, him, busy) {
      const id = READY.includes(me) && READY.includes(him) && !kept.has(him) ? him : null;
      if (next && next.id !== id) { next.stop.abort(); next = null; }
      if (!id || next || busy) return;
      for (const { model, lost } of kept.values()) if (!model && !lost) return;
      next = ask(id);
    },
    // He has chosen to be painted: nobody is on the stage, nobody's file goes on coming, and the chip has its memory back.
    rest() {
      for (const { model, stop } of [...kept.values(), ...(next ? [next] : [])]) if (!model) stop.abort();
      if (standing) { standing = null; scene.stand([]); }
      tidy([]); kept.clear(); next = null;
    },
    count: () => [...kept.values()].filter((x) => x.model).length,
    has: (ids) => ids.every((id) => modelOf(id)),
    lost: (ids) => ids.some((id) => !READY.includes(id) || kept.get(id)?.lost), // he stays painted, and who fights him too
    part: (ids) => ids.reduce((sum, id) => sum + (kept.get(id)?.part ?? 0), 0) / ids.length,
    resize(width, height, dpr) { w = width; h = height; scene.resize(w, h, dpr); },
    set detail(on) { detail = on; scene.shadow = on; }, // see renderer.js
    reach: (i) => scene.cast[i].reach, // he has fought: he is on the stage
    floor(ctx, view, cast, lamps) { if (!detail) shadows(ctx, view, cast, lamps); }, // else they have theirs with the bodies
    draw(ctx, view, cast, lamps, state, { doubles = [] } = {}) {
      const who = cast.map(({ char, other }) => `${char.id} ${other}`).join();
      if (who !== standing) {
        standing = who; scene.stand(cast.map(({ char, other }) => ({ model: modelOf(char.id), look: MODELS[char.id], char, other })));
        tidy(cast.map(({ char }) => char.id));
      }
      const of = lamps.of ?? null; if (of !== lit) { lit = of; scene.light(of ?? undefined); }
      const fresh = cut(state), ticks = fresh ? 1 : state.tick - tick; tick = state.tick;
      cast.forEach((one, i) => { if (fresh || one.gone || !scene.cast[i].here) scene.cast[i].springs.reset(); scene.cast[i].here = !one.gone; scene.act(i, one, ticks); });
      scene.double(doubles);
      scene.draw({
        view: { ...view, floor: STAGE.FLOOR_Y }, w, h, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: (w / 2 - view.offX) / view.scale, shown: cast.length,
      });
    },
  };
}
