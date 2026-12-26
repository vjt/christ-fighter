import { STAGE } from '../../sim/constants.js';
import { createCut } from '../cut.js';
import { late } from '../late.js';
import { ROSTER_ORDER } from '../../data/roster.js';
import { STORED } from '../../data/stored.js';
import { MODELS, READY, urlOf, whereOf } from './solid/models/index.js';
import { createScene, dropModel, loadFile, modelIn, readModel, whereIn } from './solid/scene.js';

const COMING = READY.filter((id) => ROSTER_ORDER.includes(id)).length; // how many files there are to wait for: nobody asks for that of one who cannot be met

// The bodies in 3D (cast.js says what is asked of them). They are on a sheet of their own, `sheet`: what is behind them goes on a canvas under it, what is in
// front on one over it. Their shadows are on it too. It throws where there is no WebGL 2. `quiet()`: a promise, kept when nobody fights: a file is read then, which
// takes a phone longer than a frame. `shadows`: what draws them flat, as those of the painted bodies: it comes with the things of a fight, which these do not wait for.
export function createSolid({ quiet = async () => {}, shadows = () => {} } = {}) {
  const sheet = document.createElement('canvas'), scene = createScene(sheet), cut = createCut();
  const files = new Map(); // by character: { file, part, here, lost, stop }: the promise of his file, which stays when it is here; how much of it has come, whether all has, whether it did not come, and what gives it up
  const kept = new Map(); // by character: { model, lost, done, where, dress }: who fights, or is to: his model, once his file is read; and once he wears something else than what he came in, where its parts are: `dress` is the promise of it, null when it is over
  let w = 0, h = 0, standing = null, tick = 0, detail = true, lit = null, dyes = null; // `dyes`: the colours of the other sets (dyes.js), once somebody wears one; `lit`: the place whose light the bodies have, null in the stable
  const modelOf = (id) => kept.get(id)?.model;
  // His file, asked for if it is not here nor on its way. `how`: what the browser is told of it then.
  function fileOf(id, how) {
    const was = files.get(id); if (was && !was.lost) return was;
    const stop = new AbortController(), one = { file: null, part: 0, here: false, lost: false, stop }; files.set(id, one);
    one.file = loadFile(urlOf(id), (bytes, all) => { one.part = Math.min(1, bytes / (STORED[id]?.bytes || all || Infinity)); }, { ...how, signal: stop.signal });
    one.file.then(() => { one.here = true; one.part = 1; }, () => { one.lost = true; });
    return one;
  }
  // Two on the graphics chip and no more, 13 MB each: who is not on the stage is read again when he is back, from his file, a tenth of that.
  const tidy = (here) => { for (const [id, { model, where }] of kept) if (model && !here.includes(id)) { dropModel(model, where); kept.delete(id); } };
  // The picture of the parts of his clothes, which is little and comes beside his model, and their colours, with what dyes the coils of la Madonna, which are pictures here too (supers.js). If one of them does
  // not come, no match is painted for it: he is as he came, all of him. They are asked for again at the next match.
  function dress(id, one) {
    if ((one.where && dyes) || one.dress) return;
    const parts = one.where ? null : Promise.all([loadFile(whereOf(id)), one.done]).then(async ([bytes]) => { await quiet(); if (one.model) one.where = await whereIn(bytes, one.model); });
    one.dress = Promise.allSettled([parts, Promise.all([late.ask('dyes'), late.ask('dyed')]).then(([file]) => { dyes = file.DYES; })]).then(() => { one.dress = null; });
  }
  return {
    sheet,
    // `ids`: who fights next, as far as it is known. If one of them is in no file the match is painted (`lost`), and nobody's file is asked for. A file that
    // ahead() has asked for already is taken as it is, whole or not. `sets`: what they wear. A promise, kept when each of them is here or did not come; it does not
    // wait for the clothes, which may never answer: then who is painted, because the other did not come, would wait for his pictures too.
    load(ids, sets = []) {
      if (ids.every((id) => READY.includes(id))) for (const [i, id] of ids.entries()) {
        const was = kept.get(id); if (was && !was.lost) { if (sets[i]) dress(id, was); continue; }
        const one = { model: null, lost: false, done: null, where: null, dress: null }; kept.set(id, one);
        one.done = fileOf(id).file.then(async (file) => { await quiet(); return modelIn(file); }).then((model) => { readModel(model, MODELS[id]); one.model = model; }).catch(() => { one.lost = true; });
        if (sets[i]) dress(id, one);
      }
      return Promise.all(ids.map((id) => kept.get(id)?.done));
    },
    // Whoever may be needed later, the likeliest first (`likely()`): their files come meanwhile, one at a time, and only the bytes, which are read when their match is made. Called at every frame. None
    // begins while something is on its way that is waited for: the files of this match, or what else the caller knows of (`busy`). One that has begun goes on, whatever is wanted then: it is asked for as
    // the last of all, so what is asked for after it goes before it, and no byte comes twice. One that did not come is asked for again only by load().
    ahead(likely, busy) {
      if (busy || files.size === COMING) return;
      for (const { here, lost } of files.values()) if (!here && !lost) return;
      const id = likely().find((one) => READY.includes(one) && !files.has(one)); if (id) fileOf(id, { priority: 'low' });
    },
    // Whether two have come, or did not: enough for a match, if they are the ones.
    get two() { return [...files.values()].filter(({ here, lost }) => here || lost).length >= Math.min(2, COMING); },
    // Whether nobody's file is still to come.
    get all() { return files.size === COMING && [...files.values()].every(({ here, lost }) => here || lost); },
    // He has chosen to be painted: nobody is on the stage, nobody's file goes on coming or stays, and the chip has its memory back.
    rest() {
      for (const { stop } of files.values()) stop.abort();
      if (standing) { standing = null; scene.stand([]); }
      tidy([]); kept.clear(); files.clear();
    },
    count: () => [...kept.values()].filter((x) => x.model).length,
    has: (ids, sets = []) => ids.every((id, i) => modelOf(id) && !(sets[i] && kept.get(id).dress)), // who has gone back to the first ones waits for no clothes
    wears: (id, set) => !set || !!(dyes && kept.get(id)?.where), // whether he has that set on
    lost: (ids) => ids.some((id) => !READY.includes(id) || kept.get(id)?.lost), // he stays painted, and who fights him too
    part: (ids) => ids.reduce((sum, id) => sum + (files.get(id)?.part ?? 0), 0) / ids.length,
    resize(width, height, dpr) { w = width; h = height; scene.resize(w, h, dpr); },
    set detail(on) { detail = on; scene.shadow = on; }, // see renderer.js
    reach: (i) => scene.cast[i].reach, // he has fought: he is on the stage
    floor(ctx, view, cast, lamps) { if (!detail) shadows(ctx, view, cast, lamps); }, // else they have theirs with the bodies
    draw(ctx, view, cast, lamps, state, { doubles = [] } = {}) {
      const who = cast.map(({ char, set, wood }) => `${char.id} ${set} ${wood}`).join();
      if (who !== standing) {
        standing = who; scene.stand(cast.map(({ char, set, wood }) => ({ model: modelOf(char.id), look: MODELS[char.id], char, wood, colours: set ? dyes[char.id][set] : null, where: set ? kept.get(char.id).where : null })));
        tidy(cast.map(({ char }) => char.id));
      }
      const of = lamps.of ?? null; if (of !== lit) { lit = of; scene.light(of ?? undefined); }
      const fresh = cut(state), ticks = fresh ? 1 : state.tick - tick; tick = state.tick;
      cast.forEach((one, i) => { if (fresh || one.gone || !scene.cast[i].here) scene.cast[i].springs.reset(); scene.cast[i].here = !one.gone; scene.act(i, one, ticks); });
      scene.double(doubles, ticks);
      scene.draw({
        view: { ...view, floor: STAGE.FLOOR_Y }, w, h, lamps: lamps.map(({ x, y }) => ({ x, y: STAGE.FLOOR_Y - y })), middle: (w / 2 - view.offX) / view.scale, shown: cast.length,
      });
    },
  };
}
