import { CPU_LEVELS } from '../ai/cpu.js';
import { ladderOf, ROSTER_ORDER } from '../data/roster.js';

// The screen flow of the app as a small state machine. No DOM, no clock: main.js
// turns `screen` into markup, and the seed of every match comes from outside.
// The film, once or when asked for: title -> film -> select | title
// Sfida:       title -> select -> opponent -> fight -> result -> (rematch -> fight | change -> select)
// Scala Santa: select -> fight -> (won: rung -> fight ... -> summit | lost: result -> the same rung again)
// Before a fight that is the first with these commands in his hands the player is shown them (`guide`), until he goes on (`guided`).
// A match whose models are not all here (`wait`) stops at `loading` before the fight, until they are or the player goes on without (`ready`).
const ENVIRONMENT = new Set(['rotate', 'hidden', 'context']); // allowed on any screen

const otherOf = (id) => ROSTER_ORDER.find((c) => c !== id) || id;

export function createGame(flags = {}) {
  const level = (v) => (v in CPU_LEVELS ? v : null);
  const p1 = ROSTER_ORDER.includes(flags.p1) ? flags.p1 : ROSTER_ORDER[0];
  let chosen = ROSTER_ORDER.includes(flags.p2); // the opponent; until he is, he is the first who is not you
  // A new screen drops the pauses the player can end. 'rotate' belongs to the shell: it lasts for as
  // long as the phone is upright, on any screen.
  const forgetPause = () => { game.reasons.delete('user'); game.reasons.delete('hidden'); };
  let after = null; // the screen that follows the film
  let rival = null; // of the duel, put aside while the ladder has its own
  const toFight = () => { game.screen = 'fight'; game.result = null; forgetPause(); };
  const toSelect = () => {
    if (game.ladder) { game.config.chars = [game.config.chars[0], rival]; game.ladder = null; game.mode = 'duel'; }
    game.screen = 'select'; game.result = null; forgetPause();
  };
  const meet = () => { game.config.chars = [game.config.chars[0], game.ladder.rungs[game.ladder.at]]; toFight(); };
  // A draw is not a win: the rung is played again.
  const matchEnd = (result) => {
    game.result = result; forgetPause();
    if (!game.ladder || result.winner !== 0) { game.screen = 'result'; return; }
    game.ladder.at += 1;
    game.screen = game.ladder.at < game.ladder.rungs.length ? 'rung' : 'summit';
  };
  const game = {
    screen: (flags.autostart || flags.poses) ? 'fight' : 'title',
    mode: 'duel', // or 'ladder', with who is on it and how many of them are beaten
    ladder: null, // { rungs: [ids], at }
    config: {
      chars: [p1, chosen ? flags.p2 : otherOf(p1)],
      cpu: [level(flags.cpu1), flags.cpu === 'off' ? null : (level(flags.cpu) || 'parroco')],
      seed: Number(flags.seed || 1),
    },
    result: null,
    reasons: new Set(),
    get paused() { return game.reasons.size > 0; },
    dispatch(a) {
      switch (a.type) {
        case 'start':
          if (game.screen === 'title') { after = 'select'; game.screen = a.film ? 'film' : after; }
          break;
        case 'film': if (game.screen === 'title') { after = 'title'; game.screen = 'film'; } break;
        case 'filmEnd': if (game.screen === 'film') game.screen = after; break;
        case 'pick':
          if (game.screen === 'select' && ROSTER_ORDER.includes(a.char)) game.config.chars = [a.char, chosen ? game.config.chars[1] : otherOf(a.char)];
          break;
        case 'next': if (game.screen === 'select') game.screen = 'opponent'; break;
        case 'back': if (game.screen === 'opponent') game.screen = 'select'; break;
        case 'pickOpponent':
          if (game.screen === 'opponent' && ROSTER_ORDER.includes(a.char)) { game.config.chars = [game.config.chars[0], a.char]; chosen = true; }
          break;
        case 'level':
          if (game.screen === 'select' && a.level in CPU_LEVELS) game.config.cpu = [game.config.cpu[0], a.level];
          break;
        case 'fight': if (game.screen === 'opponent') toFight(); break;
        case 'ladder':
          if (game.screen === 'select') {
            rival = game.config.chars[1]; game.mode = 'ladder';
            game.ladder = { rungs: ladderOf(game.config.chars[0]), at: 0 };
            meet();
          }
          break;
        case 'climb': if (game.screen === 'rung') meet(); break;
        case 'guide': if (game.screen === 'fight') game.screen = 'guide'; break;
        case 'guided': if (game.screen === 'guide') toFight(); break;
        case 'wait': if (game.screen === 'fight') game.screen = 'loading'; break;
        case 'ready': if (game.screen === 'loading') toFight(); break;
        case 'matchEnd': if (game.screen === 'fight') matchEnd(a.result); break;
        case 'rematch': if (game.screen === 'result') toFight(); break;
        case 'change': if (['result', 'summit'].includes(game.screen)) toSelect(); break;
        case 'pause':
          if (game.screen === 'fight' || ENVIRONMENT.has(a.reason)) game.reasons.add(a.reason);
          break;
        case 'resume': game.reasons.delete(a.reason); break;
        case 'quit': if (['fight', 'loading'].includes(game.screen)) toSelect(); break;
        default: break;
      }
      return game;
    },
  };
  return game;
}
