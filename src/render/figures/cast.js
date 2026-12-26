import { FATALITIES } from '../../data/fatalities.js';
import { rigOf } from '../../data/rigs/index.js';
import { getChar } from '../../data/roster.js';
import { doublesOf, doubleX } from '../../sim/doubles.js';
import { getMove, isGone } from '../../sim/moves.js';
import { bonesOf } from '../body.js';
import { helperPose } from '../poses.js';
import { setOf } from '../palette.js';

// Who draws the bodies of a match. Each way of drawing them is a file here, and has the same three things; what is above does not know which one it is.
//   load(ids)                          asks for the pictures or the models of these characters; `count()` and `ready()` say how far they are
//   floor(ctx, view, cast, lamps)      their shadows, before the dust and what lies on the floor
//   draw(ctx, view, cast, lamps, state, { debug, doubles })     the bodies, with what they hold; behind them their doubles, which have none of it, nor a shadow (castDoubles)
//   reach(i)                           on the cross, how far from the middle the hands of the one shown at that place get, if it is not where the pose has them (in-croce.js)
//   sheet                              the canvas of its own that they are on, if it has one: painted.js draws on the `ctx` it is given, solid.js on its sheet
// `lamps`: where the lanterns hang, { x, y } in view units, y down. `cast`: from here, one for each who is shown. What is to be seen of him is decided here, once for both.
// Who is under the floor (`y` less than zero, in a scene and nowhere else) stands as he would on it, and what is under it is not seen. In 3D he is made ready for it, `cut`, when a finisher that
// buries opens: his material is compiled again, and nothing happens in that moment.
const BURIES = new Set(FATALITIES.filter((row) => row.buries).map(({ id }) => id));

const SOOT = '#120d0b', BLACK = 20; // the colour of who goes down a chimney and comes up another, and for how many ticks after
// How much he is in a blow: from 0 to 1 as it starts, 1 while it is out, and back.
const within = ({ actionTick: t }, { startup, active, recovery }) => { const u = Math.max(0, Math.min(1, t / startup, 1 - (t - startup - active) / recovery)); return u * u * (3 - 2 * u); };
// What he has taken off him for a blow, or null: it is not on his body from the tick `from` of the move until so many ticks after the blow, nor for as long as it flies.
const takenOff = ({ actionTick: t }, { startup, active = 0, takes: { from = 0, back } }) => t >= from && t < startup + active + back;
function offOf(state, f, char, move) {
  if (move?.takes && takenOff(f, move)) return move.takes.what;
  return state.projectiles.filter((p) => p.owner === f.idx).map((p) => char.moves[p.move]?.takes?.what).find(Boolean) ?? null;
}
// What a move has in his near hand, and the pose that says how he holds it, or null. What he takes off him is there while it is off him, until he throws it.
function heldIn(f, move) {
  const { prop, snaps, pose, takes, projectile, startup } = move; if (!prop || (takes && (!takenOff(f, move) || (projectile && f.actionTick >= startup)))) return null;
  return { prop: (f.moveConnect === 'hit' && snaps) || prop, pose };
}
const sooty = (f, move) => !!move?.gone && f.actionTick > move.gone[0] / 2 && f.actionTick <= move.gone[1] + BLACK;

// `actors`: the fighters, where they are drawn. A scene may say more of one of them, on the copy that it gives:
//   hidden   he is not drawn: the scene draws him, or what is there in his place
//   front    he is drawn over the other one, whoever strikes
//   beside   units nearer to us than the other one
//   turn     he is turned over, in radians, about the middle of his body (half his height over his feet): more than zero, his head goes to where he faces
//   scale    how large he is of himself, over his feet: 1 when it is not said
//   pressed  [wide, tall]: he is as flat as paper, and so many times as wide and as tall as he is, over his feet
//   plain    he only takes the pose of his move: what is seen with it in a fight (own/) is not there
//   on       how high what he stands on is, if it is not the floor: a tail lies on it (motion.js), and so does what hangs from him (solid/springs.js)
//   twin     where one more of him stands and does the same, the other way round: a double (castDoubles)
//   y        less than zero: he is under the floor (below)
// `poses`: from motion.js; `wins(f)`: he is in the pose of who has won; `flash(f, i)`: the colour of a fresh hit over his body, or null (impact.js).
export function castOf(state, actors, poses, { wins = () => false, flash = () => null } = {}) {
  return actors.map((f, i) => {
    const char = getChar(f.charId), { skin, stats } = char, pose = poses[i], size = (stats.h / 200) * (f.scale ?? 1), move = f.action === 'attack' ? getMove(f) : null;
    return {
      f, char, pose, size, gone: isGone(f) || !!f.hidden, // he is not to be seen, nor his shadow
      cut: f.y < 0 || (BURIES.has(state.finish?.fatality) && f.idx !== state.finish.winner),
      bones: bonesOf(char, pose, size, Math.max(0, f.y - (f.on ?? 0))), wins: wins(f),
      spins: !!move?.via && !!rigOf(char).poses[move.pose].flip, // it is a blow with a turn of his whole body: he is seen to turn round
      beside: f.beside ?? (move?.beside ? move.beside * within(f, move) : 0), // units nearer to us than the other one: he steps to his side, and a leg goes past him
      body: pose.flip ? { ...f, facing: -f.facing } : f, // him, the way his body is turned: in some poses he turns his back
      set: setOf(state, f.idx),                          // what he wears (palette.js)
      wood: !!f.wood,                                    // carved: the dummy of the lessons (app/course.js)
      flash: sooty(f, move) ? SOOT : flash(f, i),
      gold: f.status.charged > 0, glow: f.status.charged > 0 ? 1 : move?.still ? f.actionTick / move.startup : 0, // his clothes are of gold; the light round him, which grows while he stands still for it
      halo: !!(skin.halo || (skin.hat === 'halo' && (f.carisma?.used === false || doublesOf(state, f.idx).length))), // she always has it; for him it is the Resurrezione still to be spent, and among his doubles it says who is true
      bare: offOf(state, f, char, move),
      tool: move ? heldIn(f, move) : f.holds ? { prop: f.holds, pose: 'idle' } : null, // in his near hand, and the pose that says how he holds it
    };
  });
}

// The doubles of those who are shown: each is its owner, as he is, somewhere else; it comes out of him. Pale and without light, a halo or a wound: the light is on the true one.
// `others`, { owner, move, x, facing, tick }: second bodies that are him again, as pale, each in the middle of a blow of its own.
// The one that a scene asks for (`twin`) is drawn as they are, in his own pose: who has it has a move that calls such a second body.
const OUT = 14; // ticks
const PALER = { pale: true, halo: false, flash: null, gold: false, glow: 0 };
export function castDoubles(state, cast, others = []) {
  const more = others.flatMap(({ owner, move, x, facing, tick }) => {
    const of = cast.findIndex(({ f }) => f.idx === owner), one = cast[of]; if (!one) return [];
    const { char, size } = one, f = { ...one.f, action: 'attack', moveId: move, actionTick: tick, x, y: 0, facing, turn: 0 }, pose = helperPose(char, char.moves[move].helper, tick);
    return [{ ...one, ...PALER, of, other: true, f, pose, bones: bonesOf(char, pose, size), body: pose.flip ? { ...f, facing: -facing } : f, gone: false, cut: false, wins: false, spins: false, beside: 0, tool: null }];
  });
  const twins = cast.flatMap((one, of) => {
    if (one.f.twin == null || one.gone) return []; const { f, body } = one, there = (g) => ({ ...g, x: f.twin, facing: -g.facing });
    return [{ ...one, ...PALER, of, other: true, f: there(f), body: there(body), tool: null }];
  });
  return more.concat(twins, state.doubles.flatMap((d) => {
    const i = cast.findIndex(({ f }) => f.idx === d.owner), one = cast[i]; if (!one || one.gone) return [];
    const whole = Object.values(one.char.moves).find((m) => m.doubles)?.doubles.life ?? Infinity, t = Math.min(1, (whole - d.life) / OUT), x = one.f.x + (doubleX(state, d) - one.f.x) * t * (2 - t);
    return [{ ...one, ...PALER, of: i, f: { ...one.f, x }, body: { ...one.body, x } }];
  }));
}
