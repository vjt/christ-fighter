import { getChar, ROSTER } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { hurtbox, worldBox } from '../sim/boxes.js';
import { getMove, movePhase } from '../sim/moves.js';
import { bonesOf } from './body.js';
import { colorOf, inAlt } from './palette.js';
import { solve } from './rig.js';
import { drawHeld, drawParcel } from './props.js';
import { worldToScreen } from './view.js';
import { drawCutout, hasArt, headTop } from './skin-cutout.js';
import { lay } from './rigs.js';

const WIDTH = { torso: 44, armF_u: 18, armB_u: 18, armF_l: 15, armB_l: 15, legF_u: 18, legB_u: 18, legF_l: 15, legB_l: 15, footF: 12, footB: 12 };

function shade(hex, k) { // k < 1 darkens
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c((n >> 16) & 255)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}
function rect(ctx, view, b) {
  const a = worldToScreen(view, b.l, b.t);
  ctx.rect(a.sx, a.sy, (b.r - b.l) * view.scale, (b.t - b.b) * view.scale);
}

// Over a head: the Resurrezione still to be spent, or a halo she always has. `top`: how far the head goes over the end of its bone.
function drawHalo(ctx, { P, k }, head, sc, top) {
  const c = P(head.x2, head.y2), r = 24 * sc * k;
  ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = Math.max(2, 4 * sc * k);
  ctx.beginPath(); ctx.ellipse(c.sx, c.sy - (top + 12) * sc * k, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
}

// Draws the segments as rounded bars. `frame` is { P, k, facing }: P maps fighter-local units to the
// screen, k is screen pixels per local unit. `sc` is the fighter's size against the rig.
function drawDummy(ctx, frame, segs, char, { sc, color, held, shows }) {
  const { P, k, facing } = frame, bulk = char.skin.bulk || 1;
  const byId = Object.fromEntries(segs.map((s) => [s.id, s])), rig = rigOf(char);
  const thick = Object.fromEntries(rig.bones.map((b) => [b.id, b.width ? (b.width[0] + b.width[1]) / 2 : WIDTH[b.id]]));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const id of rig.order.dummy) {
    if (!shows(byId[id])) continue;
    if (held && id === 'armF_l') held();
    const s = byId[id], a = P(s.x1, s.y1), b = P(s.x2, s.y2);
    ctx.strokeStyle = id.includes('B') ? shade(color, 0.7) : color;
    ctx.lineWidth = Math.max(1.5, thick[id] * sc * bulk * k);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
    if (id.startsWith('tail')) { ctx.strokeStyle = char.skin.accent; ctx.lineWidth *= 0.4; ctx.stroke(); } // the belly
    if (id !== 'torso') continue;
    const h = byId.head;
    drawDummyHead(ctx, char, { ...P(h.x2, h.y2), r: 24 * sc * k, facing, k });
  }
}

// The head of a mannequin, with the hat and the beard.
export function drawDummyHead(ctx, char, { sx, sy, r, facing, k }) {
  ctx.fillStyle = '#f0c9a0'; ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(1, 2 * k);
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (char.skin.hat !== 'santa') return;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.75, r * 0.85, r * 0.7, 0, 0, Math.PI); ctx.fill(); // beard
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.moveTo(sx - r, sy - r * 0.35); ctx.lineTo(sx + r, sy - r * 0.35);
  ctx.lineTo(sx - facing * r * 0.9, sy - r * 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx - facing * r * 0.9, sy - r * 2, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

// One fighter in a pose: the painted pieces when they are loaded, else the mannequin.
// `sc` is the size against the rig, `flash` the colour of a fresh hit or null, `alt`: in his second colour, `move`:
// the one he is in, or null: a move with a `prop` is done with a tool in the hand. A pose that turns its back (`flip`)
// is that of a man who faces the other way. `part`: see PARTS.
function drawFigure(ctx, frame, pose, char, { sc, up = 0, swing, lamp = null, flash = null, halo = false, alt = false, move = null, part = 'whole' }) {
  if (pose.flip) { const { P } = frame; frame = { ...frame, facing: -frame.facing, P: (x, y) => P(-x, y) }; }
  const painted = hasArt(char.id), segs = painted ? bonesOf(char, pose, sc, up) : solve(rigOf(char), pose, sc);
  const held = move && move.prop ? () => drawHeld(ctx, frame, segs, move, sc) : null;
  if (painted) drawCutout(ctx, frame, segs, char, { scale: sc, turn: pose.turn.arms, swing, flash, lamp, alt, held, shows: PARTS[part] });
  else drawDummy(ctx, frame, segs, char, { sc, color: flash || (alt ? char.skin.alt : char.skin.color), held, shows: PARTS[part] });
  if (halo && part !== 'behind') drawHalo(ctx, frame, segs.find((s) => s.id === 'head'), sc, painted ? headTop(char.id) : 24);
}

// Who has somebody in her coils is drawn in two parts, before him and after him. A bone of the tail with a depth over 0 is
// farther from the camera than he is.
const PARTS = { whole: () => true, behind: (s) => s.z > 0, front: (s) => !(s.z > 0) };

const PARCEL = 70; // the side of the parcel of the finisher

// What a fighter covers of the floor, for his shadow: the body and the feet, not the arms.
export function footprint(f, segs) {
  if (f.action === 'boxed') return { l: f.x - PARCEL / 2, r: f.x + PARCEL / 2, up: f.y };
  const xs = segs.filter((s) => !s.id.startsWith('arm')).flatMap((s) => [f.x + f.facing * s.x1, f.x + f.facing * s.x2]);
  return { l: Math.min(...xs), r: Math.max(...xs), up: f.y };
}

const FLASH_TICKS = 4;

// The fighter in `opts.pose`: flash on a fresh hit (in the colour of the one who hit it; `opts.armored`: he took it
// and did not flinch, in his own), `f.holds`: a tool he keeps in his hand out of a move, and, for a mannequin, the active hitbox in the owner's colour: painted limbs show it themselves.
export function drawFighter(ctx, view, f, state, opts = {}) {
  const c = getChar(f.charId);
  const o = state.fighters[1 - f.idx];
  const ocol = getChar(o.charId).skin.fx;
  if (f.action === 'boxed') return drawBoxed(ctx, view, f, colorOf(state, o.idx), state.phaseTicks);
  const flash = (f.action === 'hitstun' || f.action === 'knockdown') && f.actionTick < FLASH_TICKS ? ocol : opts.armored ? c.skin.fx : null;
  const m = f.action === 'attack' ? getMove(f) : null;
  const frame = { k: view.scale, facing: f.facing, P: (lx, ly) => worldToScreen(view, f.x + f.facing * lx, f.y + ly) };
  drawFigure(ctx, frame, opts.pose, c, {
    sc: c.stats.h / 200, up: f.y, swing: opts.swing, lamp: opts.lamp, part: opts.part, flash, move: m || (f.holds ? { prop: f.holds, pose: 'idle' } : null), alt: inAlt(state, f.idx),
    halo: c.skin.halo || (c.skin.hat === 'halo' && f.carisma && f.carisma.used === false),
  });
  if (m && m.hitbox && movePhase(f, m) === 'active' && !hasArt(c.id)) {
    const hb = worldBox(f, m.hitbox);
    ctx.globalAlpha = 0.35; ctx.fillStyle = c.skin.fx;
    ctx.beginPath(); rect(ctx, view, hb); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = c.skin.fx; ctx.lineWidth = Math.max(2, 3 * view.scale);
    ctx.beginPath(); rect(ctx, view, hb); ctx.stroke();
  }
  if (opts.debug) {
    ctx.strokeStyle = '#00ff66'; ctx.lineWidth = 1;
    const body = hurtbox(f, c);
    if (body) { ctx.beginPath(); rect(ctx, view, body); ctx.stroke(); }
    if (m && m.hitbox) { ctx.strokeStyle = '#ff3355'; ctx.beginPath(); rect(ctx, view, worldBox(f, m.hitbox)); ctx.stroke(); }
  }
}

// The Pacco Regalo: the loser shrinks into a parcel in the winner's paper.
function drawBoxed(ctx, view, f, color, phaseTicks) {
  const s = getChar(f.charId).stats;
  const t = Math.min(1, phaseTicks / 60), lerp = (a, b) => a + (b - a) * t;
  drawParcel(ctx, view, { x: f.x, y: f.y, w: lerp(s.w, PARCEL), h: lerp(s.h, PARCEL), color });
}

// The poses to look at for a fighter: all, but those that only the moves of somebody else use.
export function posesOnSheet(c) {
  const usedBy = (d) => Object.values(d.moves).map((m) => m.pose), mine = new Set(usedBy(c)), theirs = new Set(Object.values(ROSTER).flatMap(usedBy));
  return Object.keys(rigOf(c).poses).filter((name) => mine.has(name) || !theirs.has(name));
}
export const SHEET = { cols: 11, cw: 87, ch: 132, t: 0.5 }; // forty-four poses

// flags.poses: the key poses of a fighter (`poses=<id>`, Babbo without a name) in a grid, facing right, with the
// hitbox of the moves that use an attack pose outlined in debug.
export function drawPoseSheet(ctx, view, { only = null, debug = false } = {}) {
  const id = only || 'babbo', g = SHEET, k = view.scale;
  ctx.fillStyle = '#10142e'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const c = getChar(id), rig = rigOf(c), { poses } = rig, names = posesOnSheet(c);
  names.forEach((name, i) => {
    const cx = (i % g.cols) * g.cw + g.cw * 0.45;
    const floor = (Math.floor(i / g.cols) + 1) * g.ch - 10; // view units, y down
    const P = (lx, ly) => ({ sx: view.offX + (cx + lx) * k, sy: view.offY + (floor - ly) * k });
    const fl = P(-g.cw * 0.42, 0), fr = P(g.cw * 0.42, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(fl.sx, fl.sy); ctx.lineTo(fr.sx, fr.sy); ctx.stroke();
    drawFigure(ctx, { P, k, facing: 1 }, lay(rig, poses[name], { floor: 0 }), c,
      { sc: (c.stats.h / 200) * g.t, move: Object.values(c.moves).find((m) => m.pose === name && m.prop) });
    ctx.fillStyle = '#f2e6c0'; ctx.font = `${9 * k}px system-ui, sans-serif`; ctx.textAlign = 'center';
    const lb = P(0, -9); ctx.fillText(`${id[0]}:${name}`, lb.sx, lb.sy);
    if (!debug) return;
    for (const m of Object.values(c.moves)) {
      if (m.pose !== name || !m.hitbox) continue;
      const h = worldBox({ x: 0, y: 0, facing: 1 }, m.hitbox), l = P(h.l * g.t, h.t * g.t), r = P(h.r * g.t, h.b * g.t);
      ctx.strokeStyle = '#ff3355'; ctx.strokeRect(l.sx, l.sy, r.sx - l.sx, r.sy - l.sy);
    }
  });
}
