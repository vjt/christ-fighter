import { T } from '../data/strings.js';
import { ROSTER_ORDER } from '../data/roster.js';
import { CPU_LEVELS } from '../ai/levels.js';
import { cardPage } from './card.js';
import { button, choice, el, face } from './elements.js';
import { guidePage, rulesPage } from './guide.js';
import { figures } from '../render/hud.js';

// A button with a short line under its name that says what it does.
function explained(label, line, onClick) {
  const b = button(label, onClick);
  b.append(el('span', 'line', line));
  return b;
}

// The name plate of the chosen one: the place of his clothes (wardrobe.js), who he is, and the button of his card.
function plate(id, open) {
  const { name, nick } = T.chars[id], p = el('div', 'plate'), who = el('div', 'strip');
  who.append(el('strong', '', name), el('span', '', `«${nick}»`)); p.append(el('div', 'wear'), who, button(T.card, () => open('card')));
  return p;
}

// One tile per saint with his face, and under them who the chosen one is. More than ONE_ROW of them stand in two rows, and an odd one is in the upper. `line` and `place`: where a tile is, for up and down (moveFocus in main.js).
const ONE_ROW = 8;
export function grid(chosen, onPick, open) {
  const n = ROSTER_ORDER.length, long = n > ONE_ROW ? Math.ceil(n / 2) : n, lines = [];
  for (const [i, id] of ROSTER_ORDER.entries()) {
    const b = button('', () => onPick(id), 'tile'), line = Math.floor(i / long);
    b.setAttribute('aria-label', T.chars[id].name);
    b.setAttribute('aria-pressed', String(id === chosen)); Object.assign(b.dataset, { of: 'saint', line, place: i % long });
    b.append(face(id)); (lines[line] ??= el('div', 'tiles')).append(b);
  }
  let [tiles] = lines; if (lines.length > 1) { tiles = el('div', 'rows'); tiles.append(...lines); }
  return [tiles, plate(chosen, open)];
}

const rungLine = ({ rungs, at }) => `${T.rung} ${at + 1} / ${rungs.length}`;

const shows = ({ fine, options, act }, film) => film.show({ fine, mute: !options.get('sound'), end: (lost) => act('filmEnd', { lost }) });
const row = (...what) => { const r = el('div', 'row'); r.append(...what); return r; };
function reconnect(s, { act, missing }, quit = false) {
  const back = quit ? button(T.quit, () => act('quit')) : button(T.back, () => act('back'));
  const prompt = el('p', '', T.padJoin[missing]);
  if (!quit) back.dataset.back = '1';
  prompt.setAttribute('role', 'status');
  s.append(el('h1', 'compact', T.padGone), prompt, back);
  if (quit) s.append(el('p', 'hint', T.padQuit));
}
// Two independent cursors. Both choices are always visible, including in a mirror match.
function versusPicker(s, { game, act, open, map, padLabels }) {
  s.className += ' versus-picker';
  const back = button(T.back, () => act('back'));
  const cards = el('div', 'duo'), main = button(T.go, () => act('fight'));
  game.config.chars.forEach((id, i) => {
    const box = el('div', 'fighter-pick'), who = 'P' + (i + 1), name = el('strong', 'fighter-name', T.chars[id].name);
    name.setAttribute('aria-live', 'polite');
    const arrow = (d) => {
      const b = button(d < 0 ? '←' : '→', () => act('cycle', { steps: i ? [0, d] : [d, 0] }), 'pick-arrow');
      b.dataset.keepFocus = '1';
      b.setAttribute('aria-label', who + ' · ' + (d < 0 ? T.previous : T.following));
      return b;
    };
    const portrait = el('div', 'pick-portrait'); portrait.append(arrow(-1), face(id), arrow(1));
    const moves = button(padLabels[i].moves + ' · ' + T.card, () => { game.dispatch({ type: 'inspect', player: i }); open('card'); });
    const label = el('div', 'pick-label'); label.append(el('strong', '', who), name);
    box.append(label, portrait, row(el('div', 'wear'), moves));
    cards.append(box);
  });
  const keys = (key) => [...new Set(padLabels.map((h) => h[key]))].join('/');
  const where = map ? [button(keys('map') + ' · ' + T.place, () => act('map'))] : [];
  s.append(el('h1', 'compact', T.chooseBoth), el('p', 'pick-tip', T.chooseEach), cards,
    el('p', 'pick-help', keys('confirm') + ' o ' + T.confirmBoth), row(back, ...where, main));
  return main;
}
// The buttons that more than one screen has.
const letter = ({ mail, want }) => (mail ? button(T.feedback, () => want('feedback')) : '');
// For what has just been played, if it may go on the board (tape.js); once it has gone there, another name for the next ones.
const toBoard = ({ writes, want, done }) => (writes && done ? button(done.sent ? T.rename : T.toBoard, () => want('board', 'name')) : '');
const noise = ({ options }) => choice(T.sound, 'sound', options, (i) => T.sounds[i]);
// 3D or painted counts from the next match: while what is chosen is not what the match behind the page has, the button says so.
const detail = ({ renderer, options, solid }) => (renderer.able ? choice(T.detail, 'detail', options, (i) => [T.high, T.low, T.painted][i] + (solid === (options.value('detail') === 'painted') ? ` ${T.fromNext}` : '')) : '');
// The line with the last two, where there is one of them.
const extras = (app) => { const r = row(detail(app), letter(app)); r.hidden = !app.renderer.able && !app.mail; return r; };
// The commands (guide.js): a tap anywhere is the same as the button, but on the one of the rules. Before a fight every button of a pad goes on: there it would not be reached.
function commands(s, { hands, layout, open, game }, label, onward) {
  const out = button(label, () => { /* the page hears it */ }), rules = hands.way === 'pad' && game.page === 'guide' ? null : button(T.rules, (e) => { e.stopPropagation(); open('rules'); });
  s.className += ` guide ${hands.way}${hands.way === 'touch' ? '' : ' big'}`; s.addEventListener('click', onward);
  s.append(...guidePage({ hands, layout, out, rules, id: game.page === 'title' ? null : game.config.chars[0] })); return out;
}
const card = (s, app, id, first) => { s.className += ' about'; s.append(...cardPage({ id, hands: app.hands, options: app.options, first, back: button(T.back, () => app.open(null)) })); };
const skipGuide = ({ act }) => act('guided'), climb = ({ act }) => act('climb');
const STAY = 4700; // milliseconds: how long the road of the Scala Santa is looked at, if nothing is pressed: the way of the camera (FLIGHT, flight.js) and two seconds of where it ends
const leave = ({ renderer, act }) => { renderer.leave(); act('back'); }; // the match that waits
const PATIENCE = 1000; // milliseconds: who waits for less is not told that he may go on painted
// What the page that waits says now, and how much is here.
function waiting({ game, renderer, seen }, s) {
  const { chars } = game.config, lacks = renderer.lacks(), lost = lacks === 'lost', saints = !lost && (!lacks || renderer.skips(chars)), may = saints || renderer.naked(), [title, bar, hint, way] = s.children;
  const words = saints ? T.loading : T.building, says = lost ? T.notComing : T.playNow;
  if (title.textContent !== words) { title.textContent = words; bar.setAttribute('aria-label', words); }
  if (way.textContent !== says) way.textContent = says;
  if (lost) way.dataset.main = '1'; else delete way.dataset.main; // to go on without the models is not what one came for: it has to be looked for
  hint.hidden = !saints; way.disabled = !lost && !(may && seen >= PATIENCE); // its place is kept: nothing moves when it comes
  bar.value = renderer.part(chars);
}

// The screens, one entry each: main.js asks here, and does not know them by name. Each of these is given what the page may need, `app` of main.js.
//   page(s, app)   puts on `s` what is to be seen, and returns the button that is the way on: it looks like no other, and it is what Enter presses
//   whole(app)     instead of `page`: all of it is made elsewhere
//   back(app)      Esc and P, and B on the pad
//   any(app)       every key and every button, where they all do the same
//   calls          a letter and any button do what Enter does: it says so
//   start(app)     Start on the pad, where it does not press the button that has the focus
//   frame(app, s)  once a frame, while it is there, also under a sheet. `app.seen`: for how many milliseconds it has been in sight
//   wants(game)    the fighters whose models will be needed next
//   card(game)     whose card MOSSE opens, and which page of it first
//   hands          it speaks of what the player has in his hands: it is made again when that changes
//   fps            it ends a fight or stops it: with the flag, it says how smooth that was
//   renews         a newer build may be loaded from here, unasked: nothing is lost with it
//   plays          the ticks run, and the commands go to the fight
//   fights         a fight is on, or on its way
//   still          time stands still: nothing is heard, its own buttons neither
//   lost           with a missing pad, offer to leave with Start instead of showing the page
//   music          the piece of the pages plays, but not when a fight has just ended, until the player goes on from there
//   listens        what is heard goes on as it was, music or silence
export const SCREENS = {
  title: {
    renews: true, music: true, calls: true,
    frame({ film, renderer }) { if (renderer.artReady()) film.load(); }, // after the pictures, not among them
    page(s, app) {
      const { fine, film, open, want, act, immersive } = app, main = button(fine ? T.pressAny : T.tapToStart, () => { act('start', { film: film.due }); immersive(); });
      const two = button(T.twoPlayers, () => { act('pair'); immersive(); }, 'versus');
      s.append(el('h1', '', T.title), el('p', '', T.subtitle), row(main, two), fine ? el('p', 'hint', T.commandsHint) : '',
        row(...(film.can ? [button(T.film, () => { act('film'); immersive(); })] : []), button(T.radio, () => want('radio')), button(T.lessons, () => { want('lessons'); immersive(); }), button(T.commands, () => open('keys')), app.writes ? button(T.board, () => want('board')) : '', button(T.credits_btn, () => open('credits')), noise(app), app.alone ? button(T.offline, () => want('offline')) : '', letter(app)));
      if (app.showIosHint) s.append(el('p', 'hint', T.iosHint));
      return main;
    },
  },
  lessons: { // CATECHISMO (lessons.js), which comes late: nobody is here before it
    music: true, back: ({ act }) => act('back'), wants: ({ config: { chars } }) => chars, card: ({ config: { chars } }) => [chars[0], 'moves'], page: (s, app) => app.pages.lessons.page(s, app),
  },
  film: { any: ({ film }) => film.skip(), whole: (app) => shows(app, app.film) },
  select: {
    renews: true, music: true, back: ({ act }) => act('back'),
    card: ({ config: { chars } }) => [chars[0], 'who'],
    page(s, { game, act, open, fine, hands }) {
      const level = el('div', 'level'), pills = el('div', 'pills');
      pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', T.difficulty);
      for (const lv of Object.keys(CPU_LEVELS)) {
        const b = button(T.levels[lv], () => act('level', { level: lv }), 'pill');
        b.setAttribute('aria-pressed', String(game.config.cpu[1] === lv)); b.dataset.of = 'level';
        pills.append(b);
      }
      level.append(el('span', 'label', T.difficulty), pills);
      const main = explained(T.duel, T.duelLine, () => act('next'));
      const versus = button(T.twoPlayers, () => act('pair'), 'versus');
      versus.dataset.side = '1';
      s.append(el('h1', 'compact', T.chooseSaint), ...grid(game.config.chars[0], (char) => act('pick', { char }), open), level,
        row(button(T.back, () => act('back')), explained(T.ladder, T.ladderLine, () => act('ladder')), main, fine || hands?.way === 'pad' ? versus : ''));
      return main;
    },
  },
  pair: {
    music: true, back: ({ act }) => act('back'),
    page(s, { act, game, missing }) {
      const back = button(T.back, () => act('back')), prompt = el('p', '', T.padJoin[missing]);
      back.dataset.back = '1'; prompt.setAttribute('role', 'status');
      const players = [0, 1].map((i) => {
        const ready = i < missing, box = el('div', ready ? 'seat ready' : 'seat');
        box.append(el('strong', '', i ? 'P2' : 'P1'), el('span', '', ready ? T.padReady : T.padWaiting));
        return box;
      });
      s.append(el('h1', 'compact', T.pairTitle), row(...players), prompt, el('p', 'hint', T.pairNext), back);
    },
  },
  opponent: {
    music: true,
    back: ({ act }) => act('back'),
    wants: ({ mode, config: { chars } }) => mode === 'versus' ? null : [chars[0]],
    card: ({ config: { chars }, mode, inspect }) => [chars[mode === 'versus' ? inspect : 1], 'who'],
    page(s, app) {
      const { game, act, open, map } = app;
      if (app.missing >= 0) return reconnect(s, app);
      if (game.mode === 'versus') return versusPicker(s, app);
      const main = button(T.go, () => act('fight')), where = map ? [button(T.place, () => act('map'))] : [];
      s.append(el('h1', 'compact', T.chooseOpponent), ...grid(game.config.chars[1], (char) => act('pickOpponent', { char }), open), row(button(T.back, () => act('back')), ...where, main));
      return main;
    },
  },
  map: { music: true, back: ({ act }) => act('back'), page: (s, app) => app.missing >= 0 ? reconnect(s, app) : app.map.places(s, app) },
  guide: { lost: true, hands: true, listens: true, any: skipGuide, page: (s, app) => commands(s, app, T.go, () => skipGuide(app)) },
  // The match waits (renderer.waits). For the saints in 3D, and after a second the player may go on without them (renderer.skips); or for what no match begins without
  // (renderer.lacks): then there is nothing to skip but the clothes, if they are all that is missing (renderer.naked), and when it did not come a touch asks for it again. A request may also never end,
  // and nothing tells it from a slow one: the way back is there from the beginning. It has not the focus: who goes on pressing, as he did on the page before, does not go back.
  loading: {
    fights: true,
    back: leave,
    frame(app, s) { waiting(app, s); if (!app.renderer.waits(app.game.config.chars)) app.act('ready'); },
    page(s, app) {
      const { renderer, game, lookForNew } = app, lost = () => renderer.lacks() === 'lost', again = () => renderer.again(); let early = false, asked = false; // `early`: a finger came down when the button was not there: it was not for it, wherever the browser says that it went up
      // An old build is not kept for ever. Asked for twice, what does not come may be gone with it: then the new one is loaded, and what he has won on the ladder is lost, which else could not go on.
      const way = button('', (e) => { if (early && e.detail) e.stopPropagation(); else if (!lost()) renderer.paint(); else if (asked) lookForNew(() => game.screen === 'loading' && lost()).then(again); else { asked = true; again(); } });
      s.addEventListener('pointerdown', (e) => { early = e.target !== way; });
      s.append(el('h1', 'compact'), Object.assign(document.createElement('progress'), { max: 1, value: 0 }), el('p', 'hint', T.loadingLine), way, button(T.back, () => leave(app))); waiting(app, s);
    },
  },
  fight: { plays: true, fights: true, back: ({ pause }) => pause(), whole: ({ game, pages }) => (game.mode === 'lessons' ? pages.lessons.strip() : null) },
  pause: {
    fps: true, fights: true, still: true, lost: true,
    back: ({ act }) => act('resume'), start: ({ act }) => act('resume'),
    card: ({ config: { chars }, inspect }) => [chars[inspect ?? 0], 'moves'],
    page(s, app) {
      const { act, open } = app, main = button(T.resume, () => act('resume'));
      s.append(el('h1', '', T.pause), main, row(button(T.card, () => open('card')), button(T.commands, () => open('keys')), noise(app)), extras(app), row(app.game.mode === 'lessons' ? app.pages.lessons.skip() : '', button(T.quit, () => act('quit')))); // two lines: the smallest phone has no room for a sixth
      return main;
    },
  },
  result: {
    fps: true, lost: true,
    page(s, app) {
      const { game: { result: { winner, fatality, forgiven }, ladder }, act, solid, slow, options, done } = app, worth = done ? `${figures(done.points)} ${T.points}` : '', lighter = { yes: T.low, no: T.painted }[options.value('detail')], main = button(ladder ? T.retry : T.rematch, () => act('rematch'));
      const outcome = app.game.mode === 'versus' ? T.playerWins : [T.youWin, T.youLose];
      s.append(el('h1', '', outcome[winner] ?? T.draw));
      if (fatality) s.append(el('p', '', T.fatalities[fatality].name));
      if (forgiven) s.append(el('p', '', T.forgive));
      if (ladder || worth) s.append(el('p', '', [ladder && rungLine(ladder), worth].filter(Boolean).join(' · ')));
      if (solid && slow && lighter) s.append(el('p', '', `${T.slow} ${T.detail}: ${lighter}`));
      s.append(main, row(button(T.changeSaint, () => act('change')), toBoard(app)), extras(app));
      return main;
    },
  },
  // The road to the next match (map.js). It goes on by itself, or at once with any key, any button and any touch.
  rung: {
    fps: true, music: true, any: climb,
    wants: ({ config: { chars }, ladder: { rungs, at } }) => [chars[0], rungs[at]],
    frame(app) { if (app.seen >= STAY) climb(app); },
    page(s, app) { s.addEventListener('click', () => climb(app)); return app.map.road(s, { ...app, title: rungLine(app.game.ladder) }); },
  },
  ending: { any: ({ ending }) => ending.film.skip(), whole: (app) => shows(app, app.ending.film) },
  summit: {
    fps: true,
    page(s, app) {
      const { game, act, ending } = app, [me] = game.config.chars, main = button(T.changeSaint, () => act('change')), film = ending?.film, winner = el('div', 'summit');
      winner.append(face(me));
      const again = film?.can ? [button(film.weight ? `${T.ending} (${(film.weight / 1e6).toFixed(1).replace('.', ',')} MB)` : T.ending, () => act('ending'))] : [];
      s.append(el('h1', 'compact', T.summit), winner, el('p', '', ending?.says(me) ?? T.summitLine), row(...again, toBoard(app), main));
      return main;
    },
  },
};

// The pages that open over a screen, and go back to it. They have no way on, but for the one to write to us.
const close = ({ open }) => open(null), toCommands = ({ open, game }) => open(game.page === 'guide' ? null : 'keys');
// The only link of the game: it opens in a page of its own.
const IVO = 'IvoErMejo', linked = (line) => { const li = el('li'); li.append(Object.assign(el('a', '', IVO), { href: 'https://allmylinks.com/ivo-grimaldi', target: '_blank', rel: 'noopener noreferrer' }), el('span', '', line.slice(IVO.length))); return li; };
export const SHEETS = {
  keys: { hands: true, back: close, page(s, app) { commands(s, app, T.back, () => close(app)).dataset.back = '1'; } },
  rules: { hands: true, back: toCommands, page(s, app) { s.className += ' big rules'; const back = button(T.back, () => toCommands(app)); back.dataset.back = '1'; s.append(...rulesPage({ hands: app.hands, back })); } },
  card: { hands: true, back: close, page(s, app) { card(s, app, ...SCREENS[app.game.page].card(app.game)); } },
  credits: {
    back: close,
    page(s, app) {
      const ul = el('ul', 'credits'), back = button(T.back, () => close(app)); back.dataset.back = '1';
      for (const line of T.credits) ul.append(line.startsWith(IVO) ? linked(line) : el('li', '', line));
      s.append(el('h1', '', T.title), el('h2', '', T.creditsHeader), ul, back);
    },
  },
  radio: { back: close, page: (s, app) => app.pages.radio.page(s, app), frame: (app) => app.pages.radio.frame() },
  feedback: { back: close, page: (s, app) => app.pages.feedback.page(s, app) },
  board: { back: close, page(s, app) { app.pages.board.page(s, app); }, frame: (app) => app.pages.board.frame() },
  name: { back: close, page: (s, app) => app.pages.board.sign(s, app) },
  offline: { back: close, page: (s, app) => app.pages.offline.page(s, app), frame: (app) => app.pages.offline.frame() },
};
// What is on the page now.
export const pageOf = ({ page }, sheet) => (sheet ? SHEETS[sheet] : SCREENS[page]);

// Its DOM: one <section class="panel">, with real buttons; null during the fight. `app.note`: a line to say once, at the top; `app.fps`: how smooth the fight was, null without the flag.
export function buildPage(one, app) {
  if (one.whole) return one.whole(app);
  if (!one.page) return null;
  const s = el('section', 'panel'), { fps, missing } = app;
  const waiting = missing >= 0 && one !== SCREENS[app.game.page];
  const note = waiting ? T.padJoin[missing] : app.note;
  s.dataset.screen = app.game.page;
  const main = missing >= 0 && one.lost ? reconnect(s, app, true) : one.page(s, app);
  if (main) main.dataset.main = '1';
  if (fps && one.fps) s.append(el('p', 'fps', `${fps.mean} ${T.fpsMean}, ${fps.worst} ${T.fpsWorst}`));
  if (note) { const p = el('p', 'note', note); p.setAttribute('role', 'status'); s.append(p); }
  return s;
}
