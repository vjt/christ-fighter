import { forceOf } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { rigOf } from '../data/rigs/index.js';
import { solve } from './rig.js';
import { createBlood } from './blood.js';
import { worldToScreen } from './view.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const LIFE = { spark: 14, block: 12, breaker: 16, dust: 24, text: 26, bray: 22, venom: 44 }; // ticks
const BLOCK_COLOR = '#7fd0ff', DUST = '#c4ac8a';
const DASH_DUST_EVERY = 4; // ticks
const GOLD = '#ffd54a', VENOM = '#b06cf0', DROP_EVERY = 14; // ticks between the drops that rise from who is poisoned
const STOMP = 4; // units the screen shakes for a hoof on the floor
const SNOUT = 34; // units from between the eyes to where a bray is seen first

// Always the same number for the same i, 0..1: the shape of a spark needs no dice.
export const noise = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };

// A round spot of a colour that fades to nothing, made once per colour.
const spots = new Map();
export function soft(color) {
  if (!spots.has(color)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    const g = cv.getContext('2d'), f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    f.addColorStop(0, `${color}ff`); f.addColorStop(0.35, `${color}88`); f.addColorStop(1, `${color}00`);
    g.fillStyle = f; g.fillRect(0, 0, 96, 96);
    spots.set(color, cv);
  }
  return spots.get(color);
}

// What draws blood: a strong blow, a special or a super that lands. Not a grab, and not what hits without cutting: a cry, steam, spit.
const DRY = new Set(['raglio', 'fiato', 'sputo']);
function cuts(ev, state) {
  const { commands, moves } = getChar(state.fighters[ev.attacker].charId), move = moves[ev.move];
  if (ev.blocked || ev.armored || move.grab || DRY.has(ev.move)) return false;
  return move.kind !== 'normal' || ['stand', 'crouch', 'air'].some((s) => [commands[s].heavy, commands[s].kickHeavy].includes(ev.move));
}
const KO = { count: 16, force: 14 }; // the last blow adds these to its own

// Cosmetic only: sparks, blood, floating numbers, dust and the shake of the screen. Lives in the renderer; the
// simulation never reads it. Ages are counted in match ticks, so the frame rate does not matter.
// `calm` says whether the player asked for less motion: then the screen never shakes, and no blood flies.
export function createEffects({ calm = () => false, longDrops = false } = {}) { // `longDrops`: which drops of blood, see blood.js
  let list = [];
  let shakes = [];
  let seen = null;
  const prev = [{}, {}], blood = createBlood({ calm, longDrops }), struck = [null, null]; // `struck`: where each took the last hit, and from which side

  const age = (p, tick) => tick - p.born;
  const puff = (state, x, dir, size) => list.push({ kind: 'dust', born: state.tick, x, y: 0, dir, size });

  function add(ev, state) {
    const born = state.tick;
    if (ev.type === 'breaker') {
      const f = state.fighters[ev.idx], color = getChar(f.charId).skin.fx;
      list.push({ kind: 'breaker', born, x: f.x, y: 150, color }, { kind: 'text', born, x: f.x, y: 150, color, text: T.breaker });
    } else if (ev.type === 'charged') {
      const f = state.fighters[ev.idx]; list.push({ kind: 'breaker', born, x: f.x, y: 120, color: GOLD }, { kind: 'text', born, x: f.x, y: getChar(f.charId).stats.h + 24, color: GOLD, text: T.charged });
    } else if (ev.type === 'hit') {
      const att = state.fighters[ev.attacker], def = state.fighters[ev.defender], force = forceOf(ev, state);
      const color = ev.blocked ? BLOCK_COLOR : getChar(att.charId).skin.fx;
      const dir = Math.sign(def.x - att.x) || att.facing;
      list.push({ kind: ev.blocked ? 'block' : 'spark', born, x: ev.x, y: ev.y, dir, force, color },
        { kind: 'text', born, x: ev.x, y: ev.y, color, text: ev.blocked ? T.blocked : `-${ev.damage}` });
      if (ev.armored) list.push({ kind: 'armor', born, idx: def.idx, ticks: force });
      struck[def.idx] = { x: ev.x, y: ev.y, dir };
      if (cuts(ev, state)) blood.spray(born, struck[def.idx], { count: Math.max(6, Math.min(12, force)), force });
      // grows with the square of the force: a jab is under a unit, a super shakes the stable
      if (!ev.blocked) shakes.push({ born, amp: (force * force) / 28, ticks: 8 + force });
    } else if (ev.type === 'letGo') { // they push each other away
      const [a, b] = state.fighters; list.push({ kind: 'block', born, x: (a.x + b.x) / 2, y: 130, dir: a.facing, force: 7, color: BLOCK_COLOR });
    } else if (ev.type === 'ko' && struck[ev.loser]) {
      blood.spray(born, struck[ev.loser], KO);
    } else if (ev.type === 'fatality' && ev.id === 'pacco_regalo') { // the parcel is pulled tight, and a little comes out at both sides
      const { x } = state.fighters[1 - state.finish.winner];
      for (const dir of [-1, 1]) blood.spray(born + dir, { x: x + 20 * dir, y: 24, dir }, { count: 5, force: 7, wait: 48 });
    }
  }

  // A spark that no blow of the simulation made, `wait` ticks from now.
  const glint = (state, { x, y, dir }, wait) => list.push({ kind: 'spark', born: state.tick + wait, wait, x, y, dir, force: 7, color: '#ffd54a' });

  // A few drops that no blow of the simulation made, `wait` ticks from now.
  const bleed = (state, at, wait) => blood.spray(state.tick, at, { count: 5, force: 7, wait });

  // Dust comes from what the bodies do, not from events: a landing, a fall, a dash.
  function watch(state) {
    if (seen !== state) { seen = state; list = []; shakes = []; blood.clear(); prev[0] = {}; prev[1] = {}; struck.fill(null); }
    for (const f of state.fighters) {
      const p = prev[f.idx], c = getChar(f.charId), weight = c.skin.bulk || 1;
      if (p.y > 0 && f.y === 0) {
        const size = weight * (f.action === 'down' ? 1.5 : 1);
        puff(state, f.x, -1, size); puff(state, f.x, 1, size);
      }
      const m = f.action === 'attack' ? c.moves[f.moveId] : null;
      const since = m && m.advance ? f.actionTick - m.startup : -1;
      const n = since >= 0 && since < m.active ? Math.floor(since / DASH_DUST_EVERY) : -1;
      if (n >= 0 && n !== p.n) puff(state, f.x - f.facing * 30, -f.facing, 0.8 * weight);
      // a wave that runs along the floor starts under a hoof
      const stomps = !!(m && m.projectile && m.projectile.y === 0) && f.actionTick >= m.startup;
      if (stomps && !p.stomps) {
        const x = f.x + f.facing * 40;
        puff(state, x, -1, weight); puff(state, x, 1, weight); shakes.push({ born: state.tick, amp: STOMP, ticks: 14 });
      }
      // a bray opens from his mouth to the far side of its hitbox
      const cries = !!(m && m.erase) && f.actionTick >= m.startup && f.actionTick < m.startup + m.active;
      if (cries && !p.cries) {
        const rig = rigOf(c), head = solve(rig, rig.poses[m.pose], c.stats.h / 200).find((s) => s.id === 'head'), { x, y, w, h } = m.hitbox;
        const dx = x + w / 2 - head.x2, dy = y + h / 2 - head.y2;
        list.push({ kind: 'bray', born: state.tick, x: f.x + f.facing * head.x2, y: f.y + head.y2, dir: f.facing, far: Math.hypot(dx, dy), aim: Math.atan2(dy, dx), color: c.skin.fx });
      }
      const sick = Math.ceil(f.status.poison / DROP_EVERY);
      if (sick > 0 && sick !== p.sick) list.push({ kind: 'venom', born: state.tick, x: f.x + 50 * (noise(state.tick) - 0.5), y: f.y + 90 + 80 * noise(state.tick * 1.3), color: VENOM });
      prev[f.idx] = { y: f.y, n, cries, stomps, sick };
    }
    const alive = (p) => age(p, state.tick) >= -(p.wait || 0) && age(p, state.tick) < (p.ticks || LIFE[p.kind]);
    list = list.filter(alive);
    shakes = shakes.filter(alive); blood.tidy(state.tick);
  }

  // Whether a fighter has just taken a hit without flinching: as long as the game stands still for it.
  const armored = (idx, tick) => list.some((p) => p.kind === 'armor' && p.idx === idx && age(p, tick) < p.ticks);

  // Offset of the scene in view units: the strongest shake that is running.
  function shake(tick) {
    let best = { dx: 0, dy: 0 }, top = 0;
    if (calm()) return best;
    for (const s of shakes) {
      const t = age(s, tick), left = 1 - t / s.ticks, a = s.amp * left * left;
      if (a > top) { top = a; best = { dx: a * Math.cos(2.2 * t), dy: 0.5 * a * Math.sin(3.1 * t) }; }
    }
    return best;
  }

  // Flying splinters of light: long, pointed at both ends, thickest near the head.
  function streaks(ctx, a, p, t, k, count, spread, reach) {
    const out = 1 - (1 - t) * (1 - t);
    for (let j = 0; j < count; j++) {
      const r = noise(p.born + j * 7.3), ang = (noise(p.born * 1.7 + j) - 0.5) * spread;
      const far = reach * (0.45 + 0.55 * r), from = far * out * 0.8, to = far * Math.min(1, out + 0.35 * (1 - t));
      const cos = Math.cos(ang) * p.dir, sin = -Math.sin(ang), wide = (1 - t) * (1.5 + 3 * r);
      const at = (d, w) => [a.sx + (cos * d - sin * w) * k, a.sy + (sin * d + cos * w) * k], neck = from + (to - from) * 0.75;
      ctx.fillStyle = j % 3 ? p.color : '#ffffff';
      ctx.beginPath(); ctx.moveTo(...at(from, 0)); ctx.lineTo(...at(neck, wide)); ctx.lineTo(...at(to, 0)); ctx.lineTo(...at(neck, -wide)); ctx.fill();
    }
  }
  function glow(ctx, a, color, r) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(soft(color), a.sx - r, a.sy - r, 2 * r, 2 * r); ctx.restore();
  }
  // A burst with uneven points, turned at random.
  function burst(ctx, a, p, r, points) {
    const turn = noise(p.born) * Math.PI;
    ctx.beginPath();
    for (let j = 0; j < 2 * points; j++) {
      const ang = turn + (j * Math.PI) / points, d = j % 2 ? r * 0.3 : r * (0.65 + 0.35 * noise(p.born + j));
      ctx.lineTo(a.sx + d * Math.cos(ang), a.sy + d * Math.sin(ang));
    }
    ctx.closePath(); ctx.fill();
  }

  const DRAW = {
    dust(ctx, a, p, t, k) {
      const img = soft(DUST);
      for (let j = 0; j < 6; j++) {
        const r = noise(p.born + j * 3.1 + p.dir), go = (10 + 40 * r) * (1 - (1 - t) * (1 - t));
        const size = (9 + 16 * t + 8 * noise(j + p.born)) * p.size * k;
        ctx.globalAlpha = (0.35 + 0.3 * r) * (1 - t);
        ctx.drawImage(img, a.sx + p.dir * (6 + go) * p.size * k - size, a.sy - (4 + 20 * r * t) * p.size * k - size * 0.8, 2 * size, 1.6 * size);
      }
    },
    spark(ctx, a, p, t, k) {
      const size = p.force * 7; // units
      ctx.globalAlpha = 1 - t * t;
      glow(ctx, a, p.color, size * (1.1 - 0.5 * t) * k);
      streaks(ctx, a, p, t, k, 4 + p.force, 4.4, size * 1.5);
      const r = size * 0.8 * (1 - t) * (1 - t) * k; // the white core, gone first
      ctx.fillStyle = p.color; burst(ctx, a, p, r, 9);
      ctx.fillStyle = '#ffffff'; burst(ctx, a, p, r * 0.7, 9);
      ctx.fillStyle = '#ffd890'; // embers: thrown forward, they fall
      for (let j = 0; j < p.force - 4; j++) {
        const u = noise(p.born * 0.7 + j * 5.1), v = noise(p.born + j * 2.3), d = (0.6 + u) * k * (1 - t * 0.5) * 2;
        ctx.fillRect(a.sx + p.dir * (10 + 90 * u) * t * k, a.sy + (-60 * v * t + 80 * t * t) * k, d, d);
      }
    },
    block(ctx, a, p, t, k) {
      ctx.globalAlpha = 1 - t;
      glow(ctx, a, p.color, p.force * 5 * k);
      streaks(ctx, a, { ...p, dir: -p.dir }, t, k, 5, 2.4, p.force * 6);
      // a shield: a crescent before the one who parries
      const cx = a.sx + p.dir * 24 * k, r = (32 + 14 * t) * k, mid = p.dir > 0 ? Math.PI : 0, thin = 11 * (1 - t) * k * p.dir;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(cx, a.sy, r, mid - 1.15, mid + 1.15); ctx.arc(cx + thin, a.sy, r * 0.98, mid + 1.1, mid - 1.1, true); ctx.fill();
    },
    bray(ctx, a, p, t, k) {
      const aim = p.dir > 0 ? -p.aim : Math.PI + p.aim;
      for (const wait of [0, 0.2, 0.4]) { // three arcs, one after the other
        const u = (t - wait) / 0.6;
        if (u <= 0 || u >= 1) continue;
        const r = (SNOUT + (p.far - SNOUT) * u) * k;
        ctx.globalAlpha = 1 - u * u;
        for (const [wide, color] of [[10, p.color], [4, '#ffffff']]) {
          ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, wide * (1 - 0.6 * u) * k); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(a.sx, a.sy, r, aim - 0.6, aim + 0.6); ctx.stroke();
        }
      }
    },
    venom(ctx, a, p, t, k) { // a drop goes up and thins out
      const x = a.sx + 5 * k * Math.sin(p.born + 7 * t), y = a.sy - 60 * t * k, r = 6.5 * (1 - 0.5 * t) * k;
      ctx.globalAlpha = Math.min(1, 5 * t, 2.5 * (1 - t));
      glow(ctx, { sx: x, sy: y }, p.color, 3 * r);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f1e2ff'; ctx.beginPath(); ctx.arc(x - 0.3 * r, y - 0.35 * r, 0.32 * r, 0, Math.PI * 2); ctx.fill();
    },
    breaker(ctx, a, p, t, k) {
      ctx.globalAlpha = 1 - t;
      glow(ctx, a, p.color, (60 + 90 * t) * k);
      for (const [r, w, c] of [[20 + 90 * t, 7, p.color], [20 + 90 * t, 2.5, '#ffffff'], [10 + 60 * t, 2, p.color]]) {
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * (1 - t) * k);
        ctx.beginPath(); ctx.arc(a.sx, a.sy, r * k, 0, Math.PI * 2); ctx.stroke();
      }
    },
    text(ctx, a, p, t, k) {
      ctx.globalAlpha = Math.min(1, 2 * (1 - t));
      ctx.font = `900 ${26 * k}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, 5 * k); ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
      const y = a.sy - (34 + 40 * (1 - (1 - t) * (1 - t))) * k;
      ctx.strokeText(p.text, a.sx, y);
      ctx.fillStyle = p.color; ctx.fillText(p.text, a.sx, y);
    },
  };

  function draw(ctx, view, tick, kinds) {
    for (const p of list) {
      if (!kinds.includes(p.kind) || age(p, tick) < 0) continue;
      ctx.save();
      DRAW[p.kind](ctx, worldToScreen(view, p.x, p.y), p, age(p, tick) / LIFE[p.kind], view.scale);
      ctx.restore();
    }
  }

  return {
    add, watch, shake, armored, glint, bleed,
    drawFloor(ctx, view, tick) { blood.drawFloor(ctx, view, tick); draw(ctx, view, tick, ['dust']); },
    drawHits(ctx, view, tick) { draw(ctx, view, tick, ['venom', 'bray', 'spark', 'block', 'breaker']); blood.drawAir(ctx, view, tick); draw(ctx, view, tick, ['text']); },
    count: (kind) => (kind === 'blood' ? blood.count : list.filter((p) => p.kind === kind).length),
  };
}
