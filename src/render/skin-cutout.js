import { ATLAS } from '../data/atlas/index.js';
import { rigOf } from '../data/rigs/index.js';
import { hinge } from './loose.js';
import { getChar } from '../data/roster.js';
import { isHere, loadPicture } from './picture.js';

// Draws a fighter from painted pieces, one per bone.
// In the atlas every piece lies with its bone along +x, from (ax, ay) to (ax + len, ay).

const isBack = (bone) => bone.includes('B');
const BACK_TINT = ['#05060f', 0.38];
const FLASH_ALPHA = 0.4;
export const GILT = '#ffc53a';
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

// The torso is painted with the chest open. Turned, it is as wide as an oval seen from that side:
// `depth` is its width side on against its width from the front.
export const turnedWidth = (turn, depth) => Math.sqrt(turn * turn + depth * depth * (1 - turn * turn));

// The light of the lantern on one piece. It is painted beforehand (tools/art/cut.py) for a lantern on each of
// the four sides of the piece: at the end of the bone, at its start, on the lower side, on the upper one.
// `m` is the matrix of the piece, (lx, ly) the way to the lantern on the screen, `far` how long it is in units.
// Returns the two sides that see it, and how much of each to lay over the piece.
const REACH = 380; // the light is half as strong this far from the lantern
export function lightOn(m, lx, ly, far) {
  const n = Math.hypot(lx, ly) || 1, strong = 1 / (1 + (far / REACH) ** 2);
  const along = (lx * m[0] + ly * m[1]) / (n * Math.hypot(m[0], m[1]));
  const across = (lx * m[2] + ly * m[3]) / (n * Math.hypot(m[2], m[3]));
  return [{ side: along > 0 ? 0 : 1, alpha: Math.abs(along) * strong }, { side: across > 0 ? 2 : 3, alpha: Math.abs(across) * strong }];
}

// Who is drawn painted, and nobody else: character id -> { own, alt, light, fx, pale }. `own` and `alt`: his coats, { img, tints }; `alt`, the second colour, is worn against
// one's double and is null else. `fx`: the colours of the hits that may land on him, `pale`: he may call doubles.
const loaded = new Map(), drawn = new Map(); // `drawn`: by each renderer of the page, the pairs that it draws

// A coat is a sheet with all the pieces, and its tinted copies.
function tinted(coat, color, alpha) {
  const key = color + alpha;
  let cv = coat.tints.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = coat.img.naturalWidth; cv.height = coat.img.naturalHeight;
    const g = cv.getContext('2d');
    g.drawImage(coat.img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = alpha; g.fillStyle = color;
    g.fillRect(0, 0, cv.width, cv.height);
    coat.tints.set(key, cv);
  }
  return cv;
}
// All of him in gold: the colour is that of the metal, the light and the dark are his own. `back`: the limbs behind him. Made while he stands still to have it.
function gilded(coat, back) {
  const key = `gold${back}`; let cv = coat.tints.get(key);
  if (!cv) {
    const from = back ? tinted(coat, ...BACK_TINT) : coat.img; cv = document.createElement('canvas'); cv.width = coat.img.naturalWidth; cv.height = coat.img.naturalHeight;
    const g = cv.getContext('2d'); g.drawImage(from, 0, 0);
    g.fillStyle = GILT; for (const [how, much] of [['color', GILDED], ['overlay', SHINE]]) { g.globalCompositeOperation = how; g.globalAlpha = much; g.fillRect(0, 0, cv.width, cv.height); } // a red as dark as his coat would only be brown
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(from, 0, 0); // it has filled the empty places too
    coat.tints.set(key, cv);
  }
  return cv;
}

// A double: his colours as they are in the night, without the lantern.
export const PALE = '#8fa9d6'; const PALED = 0.26;

const picturesOf = ({ own, alt, light }) => (alt ? [own.img, light, alt.img] : [own.img, light]), whole = (art) => picturesOf(art).every(isHere);
let came = 0; // how many times the pictures of somebody were all here

export const isDouble = (ids) => ids.length > 1 && ids[0] === ids[1];
// Asks for the pictures of these two, or of one while the other is not known: what is here or on its way is not asked for again. `first`: a match waits for them (picture.js).
// The tinted copies are made when they are here, not on the first hit of a match. `by`: who draws them, `then()`: called when somebody's are all here.
export function loadArt(by, ids, first = false, then = () => {}) {
  drawn.set(by, [...(drawn.get(by) ?? []), ids]);
  const coat = (file) => ({ img: loadPicture(file, first), tints: new Map() }), double = isDouble(ids), hits = ids.map((id) => getChar(id).skin.fx);
  for (const id of new Set(ids)) {
    const atlas = ATLAS[id]; if (!atlas) continue; // he is a mannequin
    const art = loaded.get(id) ?? { own: coat(atlas.image), alt: null, light: loadPicture(atlas.light.image, first), fx: new Set(), pale: Object.values(getChar(id).moves).some((m) => m.doubles) };
    loaded.set(id, art); if (double) art.alt ??= coat(atlas.alt.image); for (const fx of hits) art.fx.add(fx);
    const dress = () => { if (!whole(art)) return; dressed(art); came += 1; then(); };
    for (const img of picturesOf(art)) img.onload = dress;
    if (whole(art)) dressed(art); // another one hits him now, or he is dressed already
  }
}
function dressed({ own, alt, fx, pale }) {
  for (const coat of alt ? [own, alt] : [own]) { tinted(coat, ...BACK_TINT); for (const c of fx) tinted(coat, c, FLASH_ALPHA); if (pale) tinted(coat, PALE, PALED); }
}
// Only these pairs are drawn by `by` from now on: the others are let go, the copies in the colours of their hits, and the second colour of who has no double.
export function keepArt(by, only) {
  drawn.set(by, only); const pairs = [...drawn.values()].flat(), ids = pairs.flat(), hits = new Set(ids.map((id) => getChar(id).skin.fx));
  for (const [id, art] of loaded) {
    const stays = ids.includes(id); if (!stays) { loaded.delete(id); for (const img of picturesOf(art)) img.stop(); }
    if (stays && art.alt && !pairs.some((ids) => isDouble(ids) && ids[0] === id)) { art.alt.img.stop(); art.alt = null; }
    for (const c of stays ? art.fx : []) if (!hits.has(c)) { art.fx.delete(c); for (const coat of [art.own, art.alt]) coat?.tints.delete(c + FLASH_ALPHA); }
  }
}
// Those of these that did not come are asked for at once.
export function askArt(ids) { for (const img of mine(ids)) img.now(); }
// Of the pictures of these: whether they are all here; a promise that says whether they came; whether one of them did not come; how much is here, from 0 to 1.
const mine = (ids) => ids.flatMap((id) => (loaded.has(id) ? picturesOf(loaded.get(id)) : []));
export const hasArt = (id, alt = false) => { const art = loaded.get(id); return !!art && whole(art) && (!alt || !!art.alt); };
export const cameArt = (ids) => Promise.all(mine(ids).map((img) => isHere(img) || new Promise((said) => { for (const what of ['load', 'error']) img.addEventListener(what, () => said(what === 'load'), { once: true }); }))).then((all) => all.every(Boolean));
export const lostArt = (ids) => mine(ids).some((img) => img.fails && !isHere(img));
export const partOfArt = (ids) => { const all = mine(ids); return all.filter(isHere).length / (all.length || 1); };
export function headTop(id) { // rig units from the end of the head's bone to the top of the picture
  const { unit, pieces: { head } } = ATLAS[id];
  return (head.w - head.ax - head.len) / unit;
}
export const artCount = () => came;
export const artReady = () => [...loaded.values()].every(whole);

// `scale` is the fighter's size against the rig (stats.h / 200), `turn` that of the shoulders in the pose,
// `swing` how far each loose piece is from its rest, `flash` a colour or null, `lamp` where the lantern is on the
// screen, or null for no light, `alt`: in his second colour, `held`: draws what is in the near hand, behind the fist,
// `gold`: he is all of gold, `glow`: he is on his way to it, `pale`: he is a double, `shows`: which of the bones to draw, if not all.
export function drawCutout(ctx, frame, segs, char, { scale, turn, swing = {}, flash = null, lamp = null, alt = false, gold = false, glow = 0, pale = false, held = null, shows = () => true }) {
  const atlas = ATLAS[char.id], art = loaded.get(char.id), coat = alt ? art.alt : art.own;
  const byId = Object.fromEntries(segs.map((s) => [s.id, s]));
  const loose = Object.entries(atlas.loose);
  if (glow > 0) { gilded(coat, false); gilded(coat, true); }
  const draw = (pc, seg, bone, across) => {
    const src = pale ? tinted(coat, PALE, PALED)
      : flash ? tinted(coat, flash, FLASH_ALPHA)
      : gold ? gilded(coat, isBack(bone))
      : isBack(bone) ? tinted(coat, ...BACK_TINT) : coat.img;
    ctx.save();
    const m = pieceMatrix(pc, seg, frame, (across * scale) / atlas.unit);
    ctx.transform(...m);
    ctx.drawImage(src, pc.x, pc.y, pc.w, pc.h, 0, 0, pc.w, pc.h);
    if (lamp) {
      const { sx, sy } = frame.P((seg.x1 + seg.x2) / 2, (seg.y1 + seg.y2) / 2), lx = lamp.sx - sx, ly = lamp.sy - sy;
      const { step, scale: q } = atlas.light;
      for (const { side, alpha } of lightOn(m, lx, ly, Math.hypot(lx, ly) / frame.k)) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(art.light, pc.x * q, (side * step + pc.y) * q, pc.w * q, pc.h * q, 0, 0, pc.w, pc.h);
      }
    }
    ctx.restore();
  };
  const hang = (bone, under) => {
    for (const [name, pc] of loose) {
      if ((pc.before || pc.on) !== bone || pc.under !== under) continue;
      const h = hinge(pc, byId[pc.on], scale), a = ((h.angle + (swing[name] || 0)) * Math.PI) / 180;
      const n = (pc.len / atlas.unit) * scale;
      draw(pc, { x1: h.x, y1: h.y, x2: h.x + n * Math.cos(a), y2: h.y + n * Math.sin(a) }, bone, 1);
    }
  };
  for (const bone of rigOf(char).order.cutout) {
    if (!shows(byId[bone])) continue;
    if (held && bone === 'armF_l') held();
    hang(bone, true);
    draw(atlas.pieces[bone], byId[bone], bone, bone === 'torso' ? turnedWidth(turn, atlas.depth) : 1);
    hang(bone, false);
  }
}
