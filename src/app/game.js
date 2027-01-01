import { CPU_LEVELS } from '../ai/levels.js';
import { ladderOf, ROSTER_ORDER } from '../data/roster.js';
import { HOME } from '../render/late.js';

// The screen flow of the app as a small state machine: for each screen, what can be asked of it. No DOM, no clock: screens.js
// says how each of them looks, and the seed of every match comes from outside.
// The film, once or when asked for: title -> film -> select | title
// Sfida:       title -> select -> opponent (-> map, to choose where) -> fight -> result -> (rematch -> fight | change -> select); from `select` back to the title, with all that was chosen kept
// 2 Giocatori: title or select -> pair -> opponent (both players choose) -> map or guide. A rematch keeps both pads.
// Catechismo:  title -> lessons -> fight, with nobody who ends it but the player (course.js) -> lessons -> title; what was chosen for a duel is put aside meanwhile
// Scala Santa: select -> rung -> fight -> (won: rung -> fight ... -> ending -> summit | lost: result -> the same fight again)
// `ending` is the film of who has won it (ending.js): who asks says whether it is to be shown, and without it he is at the top at once. From there he may see it, again or for the first time.
// `map` and `rung` are the map of the places (map.js), which comes late: who asks says whether it is here (`map`), and without it a rung goes on to its fight.
// Before every fight the player is shown the commands (`guide`), until he goes on (`guided`): the models that this match needs may come meanwhile.
// If they are not all here by then (`wait`) it stops at `loading`, until they are or the player goes on without (`ready`), or goes back (`back`): on the ladder, to the road of his rung, for nobody has lost it.
const ENVIRONMENT = new Set(['notice', 'rotate', 'hidden', 'context']); // allowed on any screen

const PLACES = new Set(Object.values(HOME));
const DUMMY = 'giuseppe'; // after whom the wooden one of the lessons is made: anybody but who rises again
const otherOf = (id) => ROSTER_ORDER.find((c) => c !== id) || id;

export function createGame(flags = {}) {
  const level = (v) => (v in CPU_LEVELS ? v : null);
  const p1 = ROSTER_ORDER.includes(flags.p1) ? flags.p1 : ROSTER_ORDER[0];
  let chosen = ROSTER_ORDER.includes(flags.p2); // the opponent; until he is, he is the first who is not you
  // A new screen drops the pause of the player, 'user'. The others belong to the shell, on any screen: 'notice' lasts until he has said yes to what is seen before everything (index.html), 'rotate' lasts for as long as the phone is upright, 'hidden' for as long as nobody is there.
  const forgetPause = () => { game.reasons.delete('user'); };
  // Who goes away from a fight, or is not there when it begins, finds it paused when he is back.
  const alone = () => { if (game.screen === 'fight' && game.reasons.has('hidden')) game.reasons.add('user'); };
  let after = null; // the screen that follows the film
  let rival = null; // of the duel, and what he wears, put aside while the ladder has its own
  let duel = null; // all of its config, put aside during the lessons
  let soloCpu = null; // restored when leaving a local two-pad duel, not at a rematch
  const go = (screen) => { game.screen = screen; };
  const enter = () => { go('fight'); game.result = null; forgetPause(); alone(); };
  const begin = () => { game.bout += 1; go('guide'); game.result = null; forgetPause(); };
  const toSelect = () => {
    if (game.mode === 'versus') { game.config.cpu = soloCpu; game.mode = 'duel'; game.inspect = 0; }
    if (game.ladder) { for (const [of, his] of Object.entries(rival)) game.config[of] = [game.config[of][0], his]; game.ladder = null; game.mode = 'duel'; }
    go(game.mode === 'lessons' ? 'lessons' : 'select'); game.result = null; forgetPause();
  };
  const quitVersus = () => { if (game.mode === 'versus') toSelect(); };
  const meet = () => { game.config.chars = [game.config.chars[0], game.ladder.rungs[game.ladder.at]]; game.config.clothes = [game.config.clothes[0], 0]; game.config.place = null; begin(); };
  const at = ({ place }) => { if (PLACES.has(place)) game.config.place = place; };
  const climb = (map) => { if (map) go('rung'); else meet(); };
  // A draw is not a win: the rung is played again.
  const matchEnd = ({ result, map, ending }) => {
    game.result = result; forgetPause();
    if (!game.ladder || result.winner !== 0) { go('result'); return; }
    game.ladder.at += 1;
    if (game.ladder.at < game.ladder.rungs.length) climb(map); else go(ending ? 'ending' : 'summit');
  };
  const FLOW = {
    title: { pair: () => go('pair'), start({ film }) { after = 'select'; go(film ? 'film' : after); }, film() { after = 'title'; go('film'); },
      lessons() { duel = game.config; game.mode = 'lessons'; game.config = { ...duel, chars: [duel.chars[0], DUMMY], clothes: [duel.clothes[0], null], cpu: [null, null], place: 'workshop' }; go('lessons'); } },
    lessons: {
      pick({ char }) { if (ROSTER_ORDER.includes(char)) game.config.chars = [char, DUMMY]; },
      learn() { game.bout += 1; enter(); }, back() { game.config = duel; game.mode = 'duel'; go('title'); },
    },
    film: { filmEnd: () => go(after) },
    select: {
      pick({ char }) { if (ROSTER_ORDER.includes(char)) game.config.chars = [char, chosen ? game.config.chars[1] : otherOf(char)]; },
      level({ level: l }) { if (l in CPU_LEVELS) game.config.cpu = [game.config.cpu[0], l]; },
      next: () => go('opponent'), pair: () => go('pair'), back: () => go('title'),
      ladder({ map }) { rival = { chars: game.config.chars[1], clothes: game.config.clothes[1] }; game.config.clothes = [game.config.clothes[0], 0]; game.mode = 'ladder'; game.ladder = { rungs: ladderOf(game.config.chars[0]), at: 0 }; climb(map); },
    },
    pair: {
      paired() { soloCpu = game.config.cpu; game.config.cpu = [null, null]; game.mode = 'versus'; go('opponent'); },
      back: toSelect,
    },
    opponent: {
      cycle({ steps }) {
        if (game.mode !== 'versus') return;
        const n = ROSTER_ORDER.length;
        game.config.chars = game.config.chars.map((id, i) => ROSTER_ORDER[(ROSTER_ORDER.indexOf(id) + steps[i] + n) % n]);
        chosen = true;
      },
      inspect({ player }) { game.inspect = player; },
      pickOpponent({ char }) { if (ROSTER_ORDER.includes(char)) { game.config.chars = [game.config.chars[0], char]; chosen = true; } },
      back: toSelect, map() { game.config.place = null; go('map'); }, fight() { game.config.place = null; begin(); },
    },
    map: {
      place: at, fight(a) { at(a); begin(); }, back: () => go('opponent'),
    },
    guide: { guided: enter, quit: quitVersus },
    loading: { ready: enter, back({ map }) { if (game.ladder) climb(map); else toSelect(); } },
    fight: {
      wait: () => go('loading'),
      pause({ reason, player = 0 }) { game.inspect = player; game.reasons.add(reason); },
      matchEnd, quit: toSelect,
    },
    rung: { climb: meet },
    ending: { filmEnd: () => go('summit') },
    summit: { ending: () => go('ending'), change: toSelect },
    result: { rematch: begin, quit: quitVersus, change() {
      if (game.mode === 'versus') { game.result = null; go('opponent'); }
      else toSelect();
    } },
  };
  const game = {
    screen: (flags.autostart || flags.poses) ? 'fight' : 'title',
    mode: 'duel', // or 'versus', 'lessons' or 'ladder'
    inspect: 0, // whose card to show when two people play
    ladder: null, // { rungs: [ids], at }
    config: {
      chars: [p1, chosen ? flags.p2 : otherOf(p1)],
      cpu: [level(flags.cpu1), flags.cpu === 'off' ? null : (level(flags.cpu) || 'parroco')],
      seed: Number(flags.seed || 1),
      clothes: [0, 0].map((none, i) => Number(String(flags.clothes ?? '').split('-')[i]) || none), // what each of them wears (palette.js): #clothes=2-1
      place: null, // where the match is fought, if it was chosen; else at the home of who is fought
    },
    bout: 0, // how many have been asked for: a new number is a new match
    result: null,
    reasons: new Set(),
    get paused() { return game.reasons.size > 0; },
    // What is on the page: the screen, or over the fight the pause that the player can end.
    get page() { return game.screen === 'fight' && game.reasons.has('user') ? 'pause' : game.screen; },
    screens: Object.keys(FLOW),
    // Who may be needed from here on, the likeliest first, some of them twice: he who is chosen, or lit; whom he meets, on the ladder from this rung on; and the others. Until the page that asks for the opponent
    // of the duel, he is only the first who is not him: then whom the ladder has goes before him.
    get likely() {
      if (game.mode === 'versus' && game.screen === 'opponent') return []; // both choices can change at every press
      const { screen, ladder, config: { chars: [me, him] } } = game, asked = !['title', 'film', 'select'].includes(screen);
      return [me, ...(ladder ? ladder.rungs.slice(ladder.at) : asked ? [him] : []), ...ladderOf(me)];
    },
    // `resume` without a reason is of the player, who is there.
    dispatch(a) {
      if (a.type === 'resume') { if (!a.reason) forgetPause(); game.reasons.delete(a.reason ?? 'hidden'); }
      else if (a.type === 'pause' && ENVIRONMENT.has(a.reason)) { game.reasons.add(a.reason); alone(); }
      else FLOW[game.screen][a.type]?.(a);
      return game;
    },
  };
  return game;
}
