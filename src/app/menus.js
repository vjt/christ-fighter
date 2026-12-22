import { T } from '../data/strings.js';
import { ROSTER_ORDER } from '../data/roster.js';
import { CPU_LEVELS } from '../ai/cpu.js';
import { cardPage } from './card.js';
import { button, choice, el, face } from './elements.js';
import { LIMITS } from './feedback.js';
import { guidePage } from './guide.js';

// A button with a short line under its name that says what it does.
function explained(label, line, onClick) {
  const b = button(label, onClick);
  b.append(el('span', 'line', line));
  return b;
}

function strip(id) {
  const { name, carisma, line } = T.chars[id], s = el('div', 'strip');
  s.append(el('strong', '', name), el('span', '', `${carisma} — ${line}`));
  return s;
}
// The name plate of the chosen one: who he is, and the button of his card.
function plate(id, open) {
  const { name, nick } = T.chars[id], p = el('div', 'plate'), who = el('div', 'strip');
  who.append(el('strong', '', name), el('span', '', `«${nick}»`)); p.append(who, button(T.card, () => open('card')));
  return p;
}

// One tile per saint with his face, and under them who the chosen one is.
function grid(chosen, onPick, open) {
  const tiles = el('div', 'tiles');
  for (const id of ROSTER_ORDER) {
    const b = button('', () => onPick(id), 'tile');
    b.setAttribute('aria-label', T.chars[id].name);
    b.setAttribute('aria-pressed', String(id === chosen));
    b.append(face(id)); tiles.append(b);
  }
  return [tiles, plate(chosen, open)];
}

// The ladder as a flight of steps, one saint on each: who is beaten, who is next, who waits.
function stairs({ rungs, at }) {
  const s = el('div', 'stairs');
  rungs.forEach((id, i) => {
    const step = el('div', `step ${i < at ? 'beaten' : i === at ? 'next' : 'waiting'}`), riser = el('i');
    riser.style.height = `${(i + 1) * 9}px`;
    step.append(face(id), riser); s.append(step);
  });
  return s;
}
const rungLine = ({ rungs, at }) => `${T.rung} ${at + 1} / ${rungs.length}`;

// The page to write to us. `send()` sends it, and says how it went. On a phone the keyboard takes more than half of the screen: what is needed stands at the top.
function letter(feedback, send, open) {
  const text = el('textarea'), nick = el('input'), said = el('p', 'said'), write = el('div', 'write'), side = el('div', 'side');
  for (const [field, key, ask] of [[text, 'text', T.feedbackAsk], [nick, 'nick', T.feedbackNick]]) {
    field.value = feedback[key]; field.maxLength = LIMITS[key]; field.placeholder = ask;
    field.setAttribute('aria-label', ask); field.setAttribute('autocomplete', 'off');
    field.addEventListener('input', () => { feedback[key] = field.value; });
    // what is typed is no command; a key that comes up is let through, it may have gone down in the fight
    field.addEventListener('keydown', (e) => { e.stopPropagation(); if (field === nick && e.key === 'Enter' && !e.isComposing) go.click(); });
  }
  const go = button(T.send, async () => {
    if (!feedback.ready) { text.focus(); return; }
    go.focus(); go.textContent = T.sending; said.textContent = ''; // the focus leaves the field, and the keyboard the screen
    const how = await send();
    if (!how || how === 'sent') return;
    go.textContent = T.send; said.textContent = how === 'many' ? T.tooMany : T.notSent;
  });
  said.setAttribute('role', 'status');
  side.append(go, button(T.back, () => open(null)));
  write.append(text, side, nick);
  return { go, parts: [el('h1', 'compact', T.feedback), write, said, el('p', 'hint', T.feedbackWhat)] };
}

export const AFTER_FIGHT = ['pause', 'result', 'rung', 'summit'];

// The DOM of every screen but the fight itself: one <section class="panel"> per
// screen, real buttons. `act(type, extra)` dispatches to the game; `fine` is true for a mouse.
// `sheet`: the page open over another: 'credits', 'keys', 'card' or 'feedback'; `open(sheet)` opens it, `open(null)` goes back.
// `feedback`: what is written there (feedback.js), `send` sends it. `note`: a line to say once, at the top.
// `hands`: what the player has in his hands (input/hands.js), and `layout` where the controls are on the glass. `options`: what the player has chosen (options.js). `solid`: this match is in 3D, and so there is GRAFICA; `slow`: it went by fits and starts. `fps`: how smooth the fight was, on the screens that stop or end one; null without the flag.
// Returns the section. Its `data-main` button is the way on: one a screen, it looks like no other, and it is what Enter presses. A sheet has none, only the way back.
export function buildScreen(game, act, { fine, showIosHint = false, sheet = null, open, film = false, hands, layout, fps = null, feedback = null, send, note = '', options = null, solid = false, slow = false }) {
  const s = el('section', 'panel');
  s.dataset.screen = game.screen;
  let main = null;
  const write = feedback?.can ? button(T.feedback, () => open('feedback')) : ''; // on the screens that have it
  const noise = () => choice(T.sound, 'sound', options, T.sounds), detail = () => (solid ? choice(T.detail, 'detail', options, [T.high, T.low]) : '');
  if (sheet === 'feedback') {
    const { go, parts } = letter(feedback, send, open);
    main = go; s.className += ' feedback'; s.append(...parts);
  } else if (sheet === 'keys' || game.screen === 'guide') {
    const back = sheet ? () => open(null) : () => act('guided'), out = button(sheet ? T.back : T.go, (e) => { e.stopPropagation(); back(); });
    if (!sheet) main = out; else out.dataset.back = '1';
    s.className += ` guide ${hands.way}`; s.addEventListener('click', back); // a tap anywhere else
    s.append(...guidePage({ hands, layout, out }));
  } else if (sheet === 'card') {
    const { chars } = game.config, chosen = game.screen === 'opponent' ? chars[1] : chars[0];
    s.className += ' about'; s.append(...cardPage({ id: chosen, hands, options, first: ['select', 'opponent'].includes(game.screen) ? 'who' : 'moves', back: button(T.back, () => open(null)) }));
  } else if (sheet === 'credits') {
    const ul = el('ul', 'credits');
    for (const line of T.credits) ul.append(el('li', '', line));
    s.append(el('h1', '', T.title), el('h2', '', T.creditsHeader), ul, button(T.back, () => open(null)));
  } else if (game.screen === 'title') {
    main = button(fine ? T.pressEnter : T.tapToStart, () => act('start'));
    const row = el('div', 'row');
    if (film) row.append(button(T.film, () => act('film')));
    row.append(button(T.commands, () => open('keys')), button(T.credits_btn, () => open('credits')), noise(), write);
    s.append(el('h1', '', T.title), el('p', '', T.subtitle), main, fine ? el('p', 'hint', T.commandsHint) : '', row);
    if (showIosHint) s.append(el('p', 'hint', T.iosHint));
  } else if (game.screen === 'select') {
    s.append(el('h1', 'compact', T.chooseSaint));
    const level = el('div', 'level'), pills = el('div', 'pills');
    pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', T.difficulty);
    for (const lv of Object.keys(CPU_LEVELS)) {
      const b = button(T.levels[lv], () => act('level', { level: lv }), 'pill');
      b.setAttribute('aria-pressed', String(game.config.cpu[1] === lv));
      pills.append(b);
    }
    level.append(el('span', 'label', T.difficulty), pills);
    main = explained(T.duel, T.duelLine, () => act('next'));
    const row = el('div', 'row');
    row.append(explained(T.ladder, T.ladderLine, () => act('ladder')), main);
    s.append(...grid(game.config.chars[0], (char) => act('pick', { char }), open), level, row);
  } else if (game.screen === 'opponent') {
    main = button(T.go, () => act('fight'));
    const row = el('div', 'row');
    row.append(button(T.back, () => act('back')), main);
    s.append(el('h1', 'compact', T.chooseOpponent), ...grid(game.config.chars[1], (char) => act('pickOpponent', { char }), open), row);
  } else if (game.screen === 'result') {
    const w = game.result && game.result.winner;
    s.append(el('h1', '', w === 0 ? T.youWin : w === 1 ? T.youLose : T.draw));
    if (game.result && game.result.fatality) s.append(el('p', '', T.fatalities[game.result.fatality].name));
    if (game.result && game.result.forgiven) s.append(el('p', '', T.forgive));
    if (game.ladder) s.append(el('p', '', rungLine(game.ladder)));
    main = button(game.ladder ? T.retry : T.rematch, () => act('rematch'));
    const row = el('div', 'row'); row.append(detail(), write);
    row.hidden = !solid && !write;
    if (solid && slow && options.get('detail')) s.append(el('p', '', T.slow));
    s.append(main, button(T.changeSaint, () => act('change')), row);
  } else if (game.screen === 'rung') {
    main = button(T.next, () => act('climb'));
    s.append(el('h1', 'compact', rungLine(game.ladder)), stairs(game.ladder), strip(game.ladder.rungs[game.ladder.at]), main);
  } else if (game.screen === 'summit') {
    main = button(T.changeSaint, () => act('change'));
    const winner = el('div', 'summit');
    winner.append(face(game.config.chars[0]));
    s.append(el('h1', 'compact', T.summit), winner, el('p', '', T.summitLine), main);
  } else if (game.screen === 'loading') {
    main = button(T.playNow, () => act('ready'));
    const bar = Object.assign(document.createElement('progress'), { max: 1, value: 0 }); bar.setAttribute('aria-label', T.loading); // main.js moves it
    s.append(el('h1', 'compact', T.loading), bar, el('p', 'hint', T.loadingLine), main);
  } else if (game.screen === 'pause') {
    s.append(el('h1', '', T.pause));
    main = button(T.resume, () => act('resumeUser'));
    const row = el('div', 'row'), more = el('div', 'row');
    row.append(button(T.card, () => open('card')), button(T.commands, () => open('keys')), noise()); more.append(detail(), write); // two lines: the smallest phone has no room for a sixth
    more.hidden = !solid && !write;
    s.append(main, row, more, button(T.quit, () => act('quit')));
  }
  if (fps && !sheet && AFTER_FIGHT.includes(game.screen)) s.append(el('p', 'fps', `${fps.mean} ${T.fpsMean}, ${fps.worst} ${T.fpsWorst}`));
  if (note) { const p = el('p', 'note', note); p.setAttribute('role', 'status'); s.append(p); }
  if (main) main.dataset.main = '1';
  return s;
}
