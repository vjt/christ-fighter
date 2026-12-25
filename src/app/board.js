import { CPU_LEVELS } from '../ai/levels.js';
import { ROSTER_ORDER } from '../data/roster.js';
import { T } from '../data/strings.js';
import { figures } from '../render/hud.js';
import { button, el, face, fadesOf } from './elements.js';
import { createTries } from './tries.js';

// The board of everybody, and the page where who has just played writes his name for it. It is not in the first page: main.js asks for it at the press that opens it, or when a match is about to begin.
// What goes to the server is what he has pressed (tape.js), never his points: they are counted there. What comes from it are the names of strangers: they are put on the page as text, and nothing else.
//   GET  /scores   { ladder: { <level>: list }, duel: { <level>: { <who was beaten>: list } } }    list: { lines: [[name, saint, points], ...], from }   ten of them, and the points of the hundredth: 0 while there is room
//   POST /scores   { build, name, mode, saint, level, from or rival, matches }   200 { name, place, points, board }: his name as it is written there, and the best of that name, which may be an older one; `place`: null if it is not among the hundred; and all of the board as it is now
export const NAME = 16; // letters, as they are seen
const LINES = 10, KEY = 'sb-name', WAIT = 20_000, FRESH = 10_000; // ms: after so long it has not gone; and for so long what came is good
const GONE = { 400: 'refused', 403: 'name', 404: 'none', 405: 'none', 410: 'old', 413: 'refused', 422: 'refused', 501: 'none' }; // these do not go better a second time; `none`: a server that has no board, as out of a release (tools/release/)
// The words of the two pages, which come with them.
export const WORDS = {
  ladder: 'SCALA SANTA', duel: 'SFIDE', all: 'TUTTI', with: 'con', beaten: 'Chi ha battuto',
  saints: { babbo: 'Babbo Natale', gesu: 'Gesù', giuseppe: 'San Giuseppe', asinello: 'L’Asinello', bue: 'Il Bue', madonna: 'La Madonna', germano: 'Germano', mario: 'Mario' },
  coming: 'Arriva…', lost: 'Il tabellone non arriva.', again: 'RIPROVA', nobody: 'Ancora nessuno. Il primo posto è libero.', out: 'Fuori dai primi cento.', best: 'Il tuo meglio resta quello di prima.',
  name: 'Il tuo nome', read: 'Il nome lo leggono tutti. Con i punti non salviamo altro di te.', send: 'INVIA', sending: 'PARTE…', random: 'A CASO',
  waits: 'Non c’è rete: parte da solo appena torna, se non chiudi la pagina.', refused: 'Il tabellone non ci crede.', badName: 'Questo nome non va: cambialo.', old: 'È uscita una versione nuova: questa partita non conta più.',
  some: ['Pastore', 'Pecorella', 'Zampognaro', 'Lavandaia', 'Centurione', 'Locandiere', 'Pescatore', 'Cammelliere', 'Fariseo', 'Arrotino', 'Re Magio', 'Lazzaro'],
};
// Eleven lines are as high as the smallest phone: ten, and his own if he is farther down. Who was beaten: a strip of faces that scrolls, as large as a finger however many they are; round them there is room for the line of what has the focus.
const STYLE = `
.panel.board { padding: 0.5rem max(0.75rem, env(safe-area-inset-right, 0px)) max(0.5rem, env(safe-area-inset-bottom, 0px)) max(0.75rem, env(safe-area-inset-left, 0px)); --row: min(2.75rem, (100vh - 1rem) / 11); }
.board .frame { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0 1rem; box-sizing: border-box; width: min(100%, 60rem); height: calc(11 * var(--row)); }
.board .ways, .board .rivals { display: flex; flex-direction: column; justify-content: center; gap: 0.375rem; }
.board .rivals { align-items: center; min-height: 0; }
.board .ways button { padding: 0 0.75rem; }
.board .ways > :last-child { margin-top: auto; }
.board .ways > :first-child { margin-top: auto; }
.board .ways .levels { display: flex; flex-direction: column; gap: 0.375rem; margin: 0.5rem 0; }
.board .faces { display: flex; flex-direction: column; gap: 0.375rem; min-height: 0; margin-top: -0.5rem; padding: 0.5rem; overflow-y: auto; scroll-padding: 2rem; touch-action: pan-y; overscroll-behavior: contain; scrollbar-width: none; }
.panel.board .faces button { flex: none; box-sizing: border-box; width: clamp(2.75rem, 7vh, 3.5rem); min-width: 0; height: clamp(2.75rem, 7vh, 3.5rem); min-height: 0; padding: 0; overflow: hidden; border-radius: 0.625rem; }
.panel.board .rivals > button { flex: none; width: 100%; min-width: 0; min-height: 2.75rem; padding: 0 0.25rem; border-radius: 0.625rem; font-size: 1.125rem; }
.board .rivals canvas { display: block; width: 100%; height: 100%; }
.board .rivals [aria-pressed="false"] canvas { filter: brightness(0.5) saturate(0.6); }
.board .list { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; touch-action: pan-y; }
.board ol { list-style: none; margin: 0; padding: 0; }
.board li { display: grid; grid-template-columns: 1.7em minmax(0, 1fr) auto 4.4em; align-items: center; gap: 0 0.5rem; box-sizing: border-box; height: var(--row); padding: 0 0.5rem; border-radius: 0.5rem; font-size: max(1.125rem, min(1.5rem, 0.6 * var(--row))); line-height: 1; text-align: right; }
.board li:nth-child(odd) { background: rgba(242, 230, 192, 0.07); }
.board li.mine { background: #f2e6c0; color: #1b1b3a; }
.board li > :nth-child(1) { opacity: 0.7; }
.board li bdi { overflow: hidden; height: 1.3em; line-height: 1.3; text-align: left; text-overflow: ellipsis; white-space: nowrap; font-weight: 900; }
.board li > :last-child { font-weight: 900; }
.board .whom { display: flex; align-items: center; gap: 0.375rem; }
.board .whom canvas { width: calc(var(--row) - 0.25rem); height: calc(var(--row) - 0.25rem); border-radius: 0.25rem; }
.board .list > :first-child { margin-top: auto; }
.board .list > :last-child { margin-bottom: auto; }
.board .list p { padding: 0 1rem; }
.board ol + p { margin-top: 0; line-height: var(--row); white-space: nowrap; }
.board .words { display: none; }
@media (min-width: 1100px) { .board .frame { width: min(100%, 72rem); } .board .duels .words { display: inline; } .board .duels .whom canvas, .board .few { display: none; } } /* there is room to say it */
@media (max-width: 700px) { .board .frame { column-gap: 0.5rem; } .board .ways button { padding: 0 0.5rem; } .board li { grid-template-columns: 1.3em minmax(0, 1fr) auto 4.3em; column-gap: 0.25rem; padding: 0 0.25rem; } .board .whom { gap: 0.125rem; } }
.panel.name .sign { display: grid; grid-template-columns: 1fr auto; gap: 0.75rem 1.25rem; align-items: center; width: min(var(--broad), 34rem); }
.panel.name input {
  box-sizing: border-box; width: 100%; height: 3.5rem; padding: 0 1rem; border: 0.125rem solid rgba(242, 230, 192, 0.55); border-radius: 0.75rem; background: rgba(242, 230, 192, 0.08); color: #f2e6c0;
  font: 900 1.5rem/1.3 var(--font); user-select: text; -webkit-user-select: text; -webkit-touch-callout: default; touch-action: manipulation;
}
.panel.name .row { justify-content: flex-start; }
.panel.name .said { min-height: 1.2em; font-weight: 900; opacity: 1; }
@media (max-height: 460px) { .panel.name { padding-top: 0.25rem; } .panel.name .sign { row-gap: 0.5rem; } .panel.name::before { display: none; } } /* at the top, over the keyboard */
`;

const cutter = globalThis.Intl?.Segmenter && new Intl.Segmenter('it', { granularity: 'grapheme' });
const lettersOf = (text) => (cutter ? Array.from(cutter.segment(text), (s) => s.segment) : [...text]);
// What fits of what he writes: the server refuses what is longer.
export const fit = (text) => lettersOf(text.trimStart()).slice(0, NAME).join('');
const saintOf = (id) => WORDS.saints[id] ?? T.chars[id]?.name ?? id, known = (id) => ROSTER_ORDER.includes(id); // a page that is older than the board may not know somebody
const same = (a, b) => a.mode === b.mode && a.level === b.level && (a.mode === 'ladder' || a.rival === b.rival);

// `changed()`: the page of the board is to be made again, if it is open. `store`: what lasts on the device, or null. `ask`: fetch.
export function createBoard({ store, build, changed = () => {}, ask = (...a) => fetch(...a) }) {
  let all = null, at = '', since = -Infinity, busy = false, mine = null, tell = () => {}; const queue = [], view = { mode: 'ladder', level: null, rival: null };
  let strip = null; const stood = { top: 0, rival: null }; // the faces of who was beaten, while they are on the page; and how far they were scrolled, with whom chosen: the page is made again at every press
  let name = ''; try { name = fit(store?.getItem(KEY) ?? ''); } catch { /* the browser keeps nothing */ }
  const request = async (more) => {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), WAIT);
    try { const r = await ask('/scores', { credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, ...more }); return { status: r.status, body: r.status === 200 ? await r.json() : null }; } catch { return { status: 0, body: null }; } finally { clearTimeout(late); }
  };
  // The board, asked for if what is here is not fresh.
  async function look() {
    if (at === 'coming' || performance.now() - since < FRESH) return;
    at = 'coming'; const { body } = await request(); if (body) all = body; since = performance.now(); at = all ? 'here' : 'lost'; changed(); // from when it came: on a slow line it would be old already
  }
  const tries = createTries(() => send());
  // One after the other. What does not reach the server stays, and is sent again as long as the page is open.
  async function send() {
    const [one] = queue; if (busy || !one) return;
    busy = true; const { mode, saint, level, from, rival, matches, points } = one.run, { status, body } = await request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ build, name: one.name, mode, saint, level, from, rival, matches }) });
    busy = false; const how = body ? 'sent' : GONE[status] ?? 'waits';
    if (how === 'waits') { tries.failed(); for (const { run } of queue) tell(run, how); } // those behind it wait as well
    else {
      queue.shift(); tries.end(); if (how === 'name') one.run.sent = false;
      if (body) { ({ board: all } = body); at = 'here'; since = performance.now(); mine = { mode, level, rival, saint, name: body.name, place: body.place, points: body.points, older: body.points > points }; }
      tell(one.run, how); if (body) changed(); send();
    }
  }
  const listOf = ({ mode, level, rival }) => {
    if (mode === 'ladder') return [...all.ladder?.[level]?.lines ?? []];
    const of = all.duel?.[level] ?? {}, lines = (id) => (of[id]?.lines ?? []).map((l) => [...l, id]);
    return rival ? lines(rival) : Object.keys(of).flatMap(lines).sort((a, b) => b[2] - a[2]).slice(0, LINES);
  };
  function row(place, [who, saint, points, rival], his) {
    const li = el('li', his ? 'mine' : ''), whom = el('span', 'whom'), small = (id) => (known(id) ? [face(id)] : []);
    if (rival) whom.append(...small(rival), el('span', 'words', `${saintOf(rival)}, ${WORDS.with} ${saintOf(saint)}`), el('span', 'few', WORDS.with));
    whom.append(...small(saint)); whom.setAttribute('aria-label', rival ? `${saintOf(rival)}, ${WORDS.with} ${saintOf(saint)}` : saintOf(saint));
    li.append(el('span', '', String(place)), el('bdi', '', who), whom, el('span', '', figures(points))); return li;
  }
  function list() {
    const box = el('div', `list ${view.mode === 'duel' ? 'duels' : ''}`);
    if (!all) { box.append(el('p', '', at === 'lost' ? WORDS.lost : WORDS.coming)); if (at === 'lost') { const p = el('p'); p.append(button(WORDS.again, () => { since = -Infinity; look(); changed(); })); box.append(p); } return box; }
    const lines = listOf(view), ol = el('ol'), his = mine && view.mode === mine.mode && view.level === mine.level && (view.mode === 'ladder' || !view.rival || view.rival === mine.rival) ? mine : null, whole = his && same(his, view);
    const lit = (l, i) => !!his && (whole ? i === his.place - 1 : l[0] === his.name && l[3] === his.rival);
    const more = !whole ? '' : !his.place ? WORDS.out : his.older ? WORDS.best : '', under = whole && his.place > lines.length; if (more && under) lines.length = Math.min(lines.length, LINES - 1); // all of it is eleven lines high
    lines.forEach((l, i) => ol.append(row(i + 1, l, lit(l, i))));
    if (under) ol.append(row(his.place, [his.name, his.saint, his.points, his.rival], true));
    if (lines.length || whole) box.append(ol); else box.append(el('p', '', WORDS.nobody));
    if (more) box.append(el('p', '', more));
    return box;
  }
  const choose = (what) => () => { Object.assign(view, what); changed(); };
  const chosen = (b, of, on) => { b.setAttribute('aria-pressed', String(on)); b.dataset.of = of; return b; };
  return {
    look,
    get waits() { return queue.length > 0; }, // something of his has not arrived yet: the page is not to be loaded again
    // Whether who has just climbed is asked for his name, unasked: once for each climb, and not if one knows that the hundred are all better.
    asks(run) {
      if (!run || run.mode !== 'ladder' || run.asked) return false;
      run.asked = true; return run.points > (all?.ladder?.[run.level]?.from ?? 0);
    },
    page(s, { open, game }) {
      strip = null; view.level ??= game.config.cpu[1] in CPU_LEVELS ? game.config.cpu[1] : 'parroco'; look(); s.className += ' board';
      const frame = el('div', 'frame'), ways = el('div', 'ways'), levels = el('div', 'levels'), back = button(T.back, () => open(null)); back.dataset.back = '1';
      ways.append(...['ladder', 'duel'].map((mode) => chosen(button(WORDS[mode], choose({ mode })), 'mode', view.mode === mode)), levels, back);
      levels.append(...Object.keys(CPU_LEVELS).map((level) => chosen(button(T.levels[level], choose({ level })), 'level', view.level === level)));
      frame.append(ways, list()); s.append(el('style', '', STYLE), frame); s.setAttribute('aria-label', T.board);
      if (view.mode !== 'duel') return;
      const rivals = el('div', 'rivals'), faces = el('div', 'faces'), one = (b, rival) => { b.dataset.column = '1'; return chosen(b, 'rival', view.rival === rival); }; rivals.append(one(button(WORDS.all, choose({ rival: null })), null), faces); strip = { faces, on: null, faded: '', fresh: true };
      for (const id of ROSTER_ORDER) { const b = one(button('', choose({ rival: id })), id); b.setAttribute('aria-label', `${WORDS.beaten} ${saintOf(id)}`); b.append(face(id)); faces.append(b); if (view.rival === id) strip.on = b; }
      frame.append(rivals);
    },
    // The faces stand where they stood; who is chosen comes in sight when it is somebody else.
    frame() {
      if (!strip) return;
      const { faces, on } = strip; if (strip.fresh) { strip.fresh = false; faces.scrollTop = stood.top; if (view.rival !== stood.rival) { stood.rival = view.rival; on?.scrollIntoView({ block: 'nearest' }); } }
      stood.top = faces.scrollTop; const fades = fadesOf(faces); if (fades !== strip.faded) faces.style.maskImage = strip.faded = fades;
    },
    // For the climb or the duel that has just ended, `done`. On a phone the keyboard takes more than half of the screen: what is needed stands at the top.
    sign(s, { open, done, fine }) {
      const field = el('input'), sign = el('div', 'sign'), others = el('div', 'row'), said = el('p', 'said'), back = button(T.back, () => open(null));
      Object.assign(field, { value: name, placeholder: WORDS.name }); field.setAttribute('aria-label', WORDS.name); field.setAttribute('autocomplete', 'nickname'); field.setAttribute('enterkeyhint', 'send');
      const go = button(WORDS.send, () => {
        const his = fit(field.value).trim(); field.value = his; if (!his) { field.focus(); return; } // a keyboard that is still composing has cut nothing yet
        if (!done || done.sent) return;
        done.sent = true; name = his; try { store?.setItem(KEY, his); } catch { /* it is asked for the next time */ }
        go.focus(); go.textContent = WORDS.sending; said.textContent = ''; Object.assign(view, { mode: done.mode, level: done.level, rival: done.rival ?? null }); queue.push({ run: done, name: his }); send();
      });
      tell = (run, how) => {
        if (run !== done || !s.isConnected) return;
        if (how === 'sent') { open('board'); return; }
        said.textContent = { waits: WORDS.waits, name: WORDS.badName, old: WORDS.old, refused: WORDS.refused, none: WORDS.lost }[how]; go.textContent = WORDS.send; go.disabled = how !== 'name'; if (go.disabled) back.focus(); else field.focus();
      };
      // what is typed is no command; a key that comes up is let through, it may have gone down in the fight
      field.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) go.click(); });
      const cut = (e) => { if (e.isComposing) return; const all = fit(field.value); if (all !== field.value) field.value = all; }; for (const type of ['input', 'compositionend']) field.addEventListener(type, cut);
      const random = button(WORDS.random, () => { field.value = `${WORDS.some[Math.floor(Math.random() * WORDS.some.length)]} ${2 + Math.floor(Math.random() * 98)}`; }); // for who has only a pad in his hands, too
      said.setAttribute('role', 'status'); others.append(random, back); sign.append(field, go, others); s.className += ' name';
      s.append(el('style', '', STYLE), el('h1', 'compact', `${figures(done?.points ?? 0)} ${T.points}`), sign, said, el('p', 'hint', WORDS.read));
      if (fine && !name) field.dataset.first = '1';
      return go;
    },
  };
}
