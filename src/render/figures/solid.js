import { STAGE } from '../../sim/constants.js';
import { createCut } from '../cut.js';
import { flatShadows } from './painted.js';
import { STORED } from '../../data/stored.js';
import { MODELS, READY, urlOf } from './solid/models/index.js';
import { createScene, dropModel, loadModel, readModel } from './solid/scene.js';

// The bodies in 3D (cast.js says what is asked of them). They are on a sheet of their own, `sheet`: what is behind them goes on a canvas under it, what is in
// front on one over it. Their shadows are on it too. It throws where there is no WebGL 2.
export function createSolid() {
  const sheet = document.createElement('canvas'), scene = createScene(sheet), cut = createCut();
  const kept = new Map(); // by character: { model, part, lost, stop }: his model once it is here, how much of it has come, whether it did not come, and what gives it up while it comes
  const had = new Set(); // whose file the browser has kept, or is getting
  let w = 0, h = 0, standing = null, tick = 0, detail = true, ahead = null, lit = null; // `lit`: the place whose light the bodies have, null in the stable
  const modelOf = (id) => kept.get(id)?.model;
  // Two on the graphics chip and no more, 13 MB each: who is not on the stage is asked for again when he is back, and the browser has kept his file.
  const tidy = (here) => { for (const [id, { model }] of kept) if (model && !here.includes(id)) { dropModel(model); kept.delete(id); } };
  return {
    sheet,
    // `ids`: who fights next, as far as it is known. If one of them is in no file the match is painted (`lost`): nobody's file is asked for then, and one that
    // is coming is given up, because the line is for what a painted match needs. It comes later, with those of the other matches (more).
    load(ids) {
      const painted = ids.some((id) => !READY.includes(id));
      for (const id of ids) {
        const was = kept.get(id);
        if (painted) { if (was && !was.model && !was.lost) { was.stop.abort(); kept.delete(id); had.delete(id); } continue; }
        if (was && !was.lost) continue;
        ahead?.abort();
        const stop = new AbortController(), one = { model: null, part: 0, lost: false, stop }; kept.set(id, one); had.add(id);
        loadModel(urlOf(id), (bytes, all) => { one.part = Math.min(1, bytes / (all || STORED[id]?.bytes || Infinity)); }, stop.signal).then((model) => { readModel(model, MODELS[id]); one.model = model; one.part = 1; }).catch(() => { one.lost = true; });
      }
    },
    // For the next matches, one file at a time, into what the browser keeps: called while nobody fights. What is waited for goes first.
    more() {
      const id = READY.find((x) => !had.has(x)); if (!id || ahead || [...kept.values()].some((x) => !x.model && !x.lost)) return;
      had.add(id); ahead = new AbortController();
      fetch(urlOf(id), { signal: ahead.signal }).then((r) => r.arrayBuffer()).catch(() => { had.delete(id); }).finally(() => { ahead = null; });
    },
    count: () => [...kept.values()].filter((x) => x.model).length,
    has: (ids) => ids.every((id) => modelOf(id)),
    lost: (ids) => ids.some((id) => !READY.includes(id) || kept.get(id)?.lost), // he stays painted, and who fights him too
    part: (ids) => ids.reduce((sum, id) => sum + (kept.get(id)?.part ?? 0), 0) / ids.length,
    resize(width, height, dpr) { w = width; h = height; scene.resize(w, h, dpr); },
    set detail(on) { detail = on; scene.shadow = on; }, // see renderer.js
    reach: (i) => scene.cast[i].reach, // he has fought: he is on the stage
    floor(ctx, view, cast, lamps) { if (!detail) flatShadows(ctx, view, cast, lamps); }, // else they have theirs with the bodies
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
