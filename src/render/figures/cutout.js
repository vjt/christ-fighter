import { ATLAS } from '../../data/atlas/index.js';
import { rigOf } from '../../data/rigs/index.js';
import { pieceMatrix } from '../props.js';
import { BACK_TINT, FLASH_ALPHA, hinge, PALE, PALED, tinted, turnedWidth } from '../skin-cutout.js';

const isBack = (bone) => bone.includes('B');

export const GILT = '#ffc53a';
const WOOD = '#c08a4e', GILDED = 0.75, SHINE = 0.6;
// All of him in gold, or carved: the colour is that of the metal, or of the wood, the light and the dark are his own. `back`: the limbs behind him. Made while he stands still to have it.
function gilded(coat, back, color = GILT) {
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

// `scale` is the fighter's size against the rig (stats.h / 200), `turn` that of the shoulders in the pose,
// `swing` how far each loose piece is from its rest, `flash` a colour or null, `lamp` where the lantern is on the
// screen, or null for no light, `set`: of his clothes, `held`: draws what is in the near hand, behind the fist,
// `art`: his pictures (createArt), `gold`: he is all of gold, `glow`: he is on his way to it, `pale`: he is a double, `wood`: he is carved, `bare`: the loose piece that he has not on him now, `shows`: which of the bones to draw, if not all.
export function drawCutout(ctx, frame, segs, char, { art, scale, turn, swing = {}, flash = null, lamp = null, set = 0, gold = false, glow = 0, pale = false, wood = false, held = null, bare = null, shows = () => true }) {
  const atlas = ATLAS[char.id], coat = art.coats[set];
  const byId = Object.fromEntries(segs.map((s) => [s.id, s]));
  const loose = Object.entries(atlas.loose).filter(([name]) => name !== bare);
  if (glow > 0) { gilded(coat, false); gilded(coat, true); }
  const draw = (pc, seg, bone, across) => {
    const src = wood ? gilded(coat, isBack(bone), WOOD)
      : pale ? tinted(coat, PALE, PALED)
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
