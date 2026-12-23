import { ATLAS } from '../data/atlas/index.js';
import { getChar } from '../data/roster.js';
import { late } from './late.js';
import { isHere, loadPicture } from './picture.js';

// The painted pieces of a fighter, one per bone, and how each lies on its bone. figures/cutout.js draws them.
// In the atlas every piece lies with its bone along +x, from (ax, ay) to (ax + len, ay).

export const BACK_TINT = ['#05060f', 0.38];
export const FLASH_ALPHA = 0.4;
export const GILT = '#ffc53a', WOOD = '#c08a4e';
const GILDED = 0.75, SHINE = 0.6;

// Canvas matrix [a, b, c, d, e, f] that puts a piece on its segment. `frame` is { P, k, facing }:
// P maps fighter-local units (y up) to the screen, k is screen pixels per local unit.
// Along the bone the piece is stretched to the segment; across it, it has the scale `across`. A piece of a tail that
// runs away from the camera (its segment has a depth) is short between its joints only: its round ends stay round.
export function pieceMatrix(piece, seg, frame, across) {
  const s = frame.P(seg.x1, seg.y1);
  const dx = seg.x2 - seg.x1, dy = -(seg.y2 - seg.y1); // y down, as on the screen
  const n = Math.hypot(dx, dy) || 1, cos = dx / n, sin = dy / n, side = across * frame.k;
  const round = seg.z !== undefined, along = round ? ((piece.w - piece.len) * side + n * frame.k) / piece.w : (n / piece.len) * frame.k;
  const a = frame.facing * along * cos, b = along * sin;
  const c = -frame.facing * side * sin, d = side * cos, start = piece.ax * (round ? side / along : 1);
  return [a, b, c, d, s.sx - a * start - c * piece.ay, s.sy - b * start - d * piece.ay];
}

// Where a loose piece hangs from the segment of its bone, in the units of the segment, and the angle at
// which it would rest. `follow`: how much it turns with the bone instead of hanging straight down. The rest
// of its data: `limit` degrees each way, `period` of a swing in ticks, `damping` (1: no swing back), `jolt`:
// how much of the hinge's jolts it takes, `r`: half its thickness at the end, in rig units.
export function hinge(piece, seg, scale) {
  const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  const [along, across] = piece.at;
  const lean = (((Math.atan2(dy, dx) * 180) / Math.PI - piece.upright + 540) % 360) - 180;
  return {
    x: seg.x1 + (along * ux + across * uy) * scale, y: seg.y1 + (along * uy - across * ux) * scale,
    angle: piece.rest + piece.follow * lean,
  };
}

// The torso is painted with the chest open. Turned, it is as wide as an oval seen from that side:
// `depth` is its width side on against its width from the front.
export const turnedWidth = (turn, depth) => Math.sqrt(turn * turn + depth * depth * (1 - turn * turn));

// A coat is a sheet with all the pieces, and its tinted copies.
export function tinted(coat, color, alpha) {
  const key = color + alpha;
  let cv = coat.tints.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = coat.w; cv.height = coat.h;
    const g = cv.getContext('2d');
    g.drawImage(coat.img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = alpha; g.fillStyle = color;
    g.fillRect(0, 0, cv.width, cv.height);
    coat.tints.set(key, cv);
  }
  return cv;
}
// All of him in gold, or carved: the colour is that of the metal, or of the wood, the light and the dark are his own. `back`: the limbs behind him. Made while he stands still to have it.
export function gilded(coat, back, color = GILT) {
  const key = `${color}${back}`; let cv = coat.tints.get(key);
  if (!cv) {
    const from = back ? tinted(coat, ...BACK_TINT) : coat.img; cv = document.createElement('canvas'); cv.width = coat.w; cv.height = coat.h;
    const g = cv.getContext('2d'); g.drawImage(from, 0, 0);
    g.fillStyle = color; for (const [how, much] of [['color', GILDED], ['overlay', SHINE]]) { g.globalCompositeOperation = how; g.globalAlpha = much; g.fillRect(0, 0, cv.width, cv.height); } // a red as dark as his coat would only be brown
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(from, 0, 0); // it has filled the empty places too
    coat.tints.set(key, cv);
  }
  return cv;
}

// A double: his colours as they are in the night, without the lantern.
export const PALE = '#8fa9d6';
export const PALED = 0.26;

const needed = ({ coats, light }) => [coats[0].img, light], picturesOf = (art) => [...needed(art), ...(art.where ? [art.where] : [])], stands = (art) => needed(art).every(isHere), whole = (art) => stands(art) && art.sets.every((set) => art.coats[set]);
const bin = (coat, but = []) => { for (const [key, cv] of coat?.tints ?? []) if (!but.includes(key)) { cv.width = 0; coat.tints.delete(key); } }; // Safari keeps the pixels of a canvas longer than the canvas
// The pictures of who is drawn painted, and of nobody else: by character { coats, sewn, sets, light, where, sewing, bare, dress }. `coats`: by set, { img, tints }, the first as it came; `sets`: those that are worn now, of which
// the others are made (dyed.js) with `where`, null until one of them is worn; `sewn`: those that are made; `sewing`: those that are being made. A match waits for them as for the pictures; but if `where` or
// that file does not come, or he will not wait for it (`bare`), he goes on in the first (his other coat is that one then) to the end of that match, and it is tried again at the next one. `dress()` makes the
// tinted copies, for who is there now. `then()`: somebody's are all here.
export function createArt(then = () => {}) {
  const kept = new Map(), of = (ids, some = picturesOf) => ids.flatMap((id) => (kept.has(id) ? some(kept.get(id)) : [])), coat = (img) => ({ img, get w() { return img.naturalWidth ?? img.width; }, get h() { return img.naturalHeight ?? img.height; }, tints: new Map() }); let came = 0;
  const strip = (art, but = []) => art.coats.forEach((c, set) => { if (but.includes(set)) return; const own = set ? art.sewn[set] : c; bin(own); if (set) { if (own) own.img.width = 0; delete art.sewn[set]; delete art.coats[set]; } });
  async function sew(id, art, set) {
    const { coats: [first], where } = art; let cv = null; art.sewing.add(set);
    if (isHere(where)) try { cv = await (await late.ask('dyed')).coatOf(first.img, id, set, where); } catch { /* he goes on in the first */ }
    art.sewing.delete(set); if (kept.get(id) !== art || !art.sets.includes(set)) { if (cv) cv.width = 0; return; } // he has changed his mind meanwhile
    if (cv) art.sewn[set] = coat(cv); art.coats[set] ??= art.sewn[set] ?? first;
  }
  return {
    // From now on these pairs are drawn, or one alone while the other is not known, each in the set `worn` at his place: who is new is asked for, who is in none is let go. `first`: a match waits (picture.js); `bare`: but for no
    // file of their clothes: who lacks one goes on in the first. When they are all here only the making is left, which has an end.
    // The other coats and the tinted copies are made when the pictures are here, not on the first hit: for the limbs behind, the hits that may land on him, the doubles that he calls.
    draws(pairs, first = false, worn = [], bare = false) {
      const who = new Set(pairs.flat());
      for (const id of [...kept.keys()]) if (!who.has(id)) { for (const img of of([id])) img.stop(); strip(kept.get(id)); kept.delete(id); }
      for (const id of who) {
        const atlas = ATLAS[id]; if (!atlas) continue; // he is a mannequin
        const his = pairs.filter((ids) => ids.includes(id)), art = kept.get(id) ?? { coats: [coat(loadPicture(atlas.image, first))], sewn: [], light: loadPicture(atlas.light.image, first), where: null, sewing: new Set() }; kept.set(id, art); art.bare = bare;
        art.sets = [...new Set(pairs.flatMap((ids, n) => ids.flatMap((one, i) => (one === id ? [worn[n]?.[i] ?? 0] : []))))]; strip(art, [0, ...art.sets]);
        if (art.sets.some(Boolean)) { art.where ??= loadPicture(`assets/clothes/${id}-painted.webp`, first); if (first) late.ask('dyed').catch(() => {}); } else if (art.where) { art.where.stop(); art.where = null; }
        const wants = [BACK_TINT, ...his.flat().map((one) => [getChar(one).skin.fx, FLASH_ALPHA]), ...(Object.values(getChar(id).moves).some((m) => m.doubles) ? [[PALE, PALED]] : [])], keys = wants.map((w) => w.join(''));
        art.dress = () => { for (const set of art.sets) { bin(art.coats[set], keys); for (const w of wants) tinted(art.coats[set], ...w); } };
        const lacks = (set, again) => set && !art.sewn[set] && (!art.coats[set] || again) && !art.sewing.has(set) && (isHere(art.where) || art.where.fails > 0);
        const done = () => { if (kept.get(id) === art && whole(art)) { art.dress(); came += 1; then(); } };
        const make = (again = false) => {
          if (!stands(art)) return;
          if (art.bare && art.where && !(isHere(art.where) && late.part(['dyed']) === 1)) for (const set of art.sets) art.coats[set] ??= art.coats[0];
          done(); for (const set of art.sets) if (lacks(set, again)) sew(id, art, set).then(done);
        };
        if (whole(art)) art.dress();
        if (!whole(art) || (first && art.sets.some((set) => lacks(set, true)))) { for (const img of picturesOf(art)) img.onload = () => make(); if (art.where) art.where.onlost = () => make(); make(first); }
      }
    },
    // A match is about to begin: who has gone on in the first puts on his own, if it is made by now.
    begins() { for (const art of kept.values()) for (const set of art.sets) art.coats[set] = art.sewn[set] ?? art.coats[set]; },
    // His, if they are all here, with the coat that he wears.
    get(id, set = 0) { const art = kept.get(id); return art && stands(art) && art.coats[set] ? art : null; },
    // Whether he has that set on, and not the first in its stead.
    wears(id, set) { const coats = kept.get(id)?.coats; return !set || !coats || coats[set] !== coats[0]; },
    // Of these two: whether all is here, whether something did not come that no match goes on without, how much is here, from 0 to 1. again(): what did not come is asked for at once.
    // leave(): nobody waits for them any more (picture.js).
    has(ids, worn = []) { return ids.every((id, i) => !ATLAS[id] || this.get(id, worn[i])); },
    lost: (ids) => of(ids, needed).some((img) => img.fails && !isHere(img)), part: (ids) => of(ids).filter(isHere).length / (of(ids).length || 1),
    again(ids) { for (const img of of(ids)) img.now(); }, leave(ids) { for (const img of of(ids)) img.anew(); },
    count: () => came, ready: () => [...kept.values()].every(whole), // `count`: how many times somebody's were all here
  };
}
export function headTop(id) { // rig units from the end of the head's bone to the top of the picture
  const { unit, pieces: { head } } = ATLAS[id];
  return (head.w - head.ax - head.len) / unit;
}
