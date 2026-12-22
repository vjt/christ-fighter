import { getChar } from '../../data/roster.js';
import { doublesOf, doubleX } from '../../sim/doubles.js';
import { getMove, isGone } from '../../sim/moves.js';
import { bonesOf } from '../body.js';
import { colorOf, inAlt } from '../palette.js';

// Who draws the bodies of a match. Each way of drawing them is a file here, and has the same three things; what is above does not know which one it is.
//   load(ids)                          asks for the pictures or the models of these characters; `count()` and `ready()` say how far they are
//   floor(ctx, view, cast, lamps)      their shadows, before the dust and what lies on the floor
//   draw(ctx, view, cast, lamps, state, { debug, doubles })     the bodies, with what they hold; behind them their doubles, which have none of it, nor a shadow (castDoubles)
//   reach(i)                           on the cross, how far from the middle the hands of the one shown at that place get, if it is not where the pose has them (in-croce.js)
//   sheet                              the canvas of its own that they are on, if it has one: painted.js draws on the `ctx` it is given, solid.js on its sheet
// `lamps`: where the lanterns hang, { x, y } in view units, y down. `cast`: from here, one for each who is shown. What is to be seen of him is decided here, once for both.
const FLASH = 4;   // ticks
const PARCEL = 70; // the side of the parcel of the finisher
const WRAP = 60;   // ticks until he is as small as that

const SOOT = '#120d0b', BLACK = 20; // the colour of who goes down a chimney and comes up another, and for how many ticks after
const sooty = (f, move) => !!move?.gone && f.actionTick > move.gone[0] / 2 && f.actionTick <= move.gone[1] + BLACK;

// `actors`: the fighters, where they are drawn; `poses`: from motion.js; `armored(i)`: he has just taken a hit without flinching; `wins(f)`: he is in the pose of who has won.
export function castOf(state, actors, poses, { armored = () => false, wins = () => false, flash = null } = {}) {
  return actors.map((f, i) => {
    const char = getChar(f.charId), { skin, stats } = char, pose = poses[i], size = stats.h / 200, move = f.action === 'attack' ? getMove(f) : null;
    const hit = (f.action === 'hitstun' || f.action === 'knockdown') && f.actionTick < FLASH, wrapped = Math.min(1, state.phaseTicks / WRAP);
    return {
      f, char, pose, size, gone: isGone(f), // he is not to be seen, nor his shadow
      bones: bonesOf(char, pose, size, f.y), wins: wins(f),
      body: pose.flip ? { ...f, facing: -f.facing } : f, // him, the way his body is turned: in some poses he turns his back
      other: inAlt(state, f.idx),                        // in his second colour
      flash: sooty(f, move) ? SOOT : flash ? flash(f, i) : hit ? getChar(state.fighters[1 - f.idx].charId).skin.fx : armored(i) ? skin.fx : null, // the colour over his body, or null: soot; what `flash(f, i)` says, if given; else a fresh hit, in the colour of the one who hit him, or in his own, if he took it and did not flinch
      gold: f.status.charged > 0, glow: f.status.charged > 0 ? 1 : move?.still ? f.actionTick / move.startup : 0, // his clothes are of gold; the light round him, which grows while he stands still for it
      halo: !!(skin.halo || (skin.hat === 'halo' && (f.carisma?.used === false || doublesOf(state, f.idx).length))), // she always has it; for him it is the Resurrezione still to be spent, and among his doubles it says who is true
      calls: !!move?.doubles,                            // he is calling them
      tool: move ? (move.prop ? { prop: move.prop, pose: move.pose } : null) : f.holds ? { prop: f.holds, pose: 'idle' } : null, // in his near hand, and the pose that says how he holds it
      // the Pacco Regalo: he shrinks into a parcel in the paper of the winner
      box: f.action === 'boxed' ? { side: PARCEL, w: stats.w + (PARCEL - stats.w) * wrapped, h: stats.h + (PARCEL - stats.h) * wrapped, color: colorOf(state, 1 - f.idx) } : null,
    };
  });
}

// The doubles of those who are shown: each is its owner, as he is, somewhere else; it comes out of him. Pale and without light, a halo or a wound: the light is on the true one.
const OUT = 14; // ticks
export function castDoubles(state, cast) {
  return state.doubles.flatMap((d) => {
    const i = cast.findIndex(({ f }) => f.idx === d.owner), one = cast[i]; if (!one || one.gone || one.box) return [];
    const whole = Object.values(one.char.moves).find((m) => m.doubles)?.doubles.life ?? Infinity, t = Math.min(1, (whole - d.life) / OUT), x = one.f.x + (doubleX(state, d) - one.f.x) * t * (2 - t);
    return [{ ...one, of: i, f: { ...one.f, x }, body: { ...one.body, x }, pale: true, halo: false, flash: null, gold: false, glow: 0 }];
  });
}
