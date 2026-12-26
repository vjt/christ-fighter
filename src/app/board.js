import { CPU_LEVELS } from '../ai/levels.js';
import { ROSTER_ORDER } from '../data/roster.js';
import { T } from '../data/strings.js';
import { figures } from '../render/hud.js';
import { button, el, face, fadesOf } from './elements.js';
import { createTries } from './tries.js';

// The board of everybody, and the page where who has just played writes his name for it: asked for once, and from then on what he plays goes there by itself, and the board opens. It is not in the first page: main.js asks for it at the press that opens it, or when a match is about to begin.
// What goes to the server is what he has pressed (tape.js), never his points: they are counted there. What comes from it are the names of strangers: they are put on the page as text, and nothing else.
//   GET  /scores   { ladder: { <level>: list }, duel: { <level>: { <who was beaten>: list } } }    list: { lines: [[name, saint, points], ...], from }   ten of them, and the points of the hundredth: 0 while there is room
//   POST /scores   { build, name, mode, saint, level, from or rival, matches }   200 { name, place, points, board }: his name as it is written there, and the best of that name, which may be an older one; `place`: null if it is not among the hundred; and all of the board as it is now
// Without a net, or before a server that does not answer, what he has played waits on his device, as it is to be sent, with the build that it was played on, until the server has taken it or says that it never will. It goes when the game is
// opened again, when the net is back, and after a match. A private tab forgets it when it is closed, and does not say that it is one: so the page does not promise that he may close it. What was sent and had no answer is sent again: the server knows the same match again, and there is one line of it.
export const NAME = 16; // letters, as they are seen
const LINES = 10, KEY = 'sb-name', LAST = 'sb-board', WAITS = 'sb-wait ', WAIT = 20_000, FRESH = 10_000; // ms: after so long it has not gone; and for so long what came is good
const GONE = { 400: 'refused', 403: 'name', 404: 'none', 405: 'none', 410: 'old', 413: 'refused', 422: 'refused', 501: 'none' }; // these do not go better a second time; `none`: a server that has no board, as out of a release (tools/release/)
// The words of the two pages, which come with them.
export const WORDS = {
  ladder: 'SCALA SANTA', duel: 'SFIDE', all: 'TUTTI', with: 'con', beaten: 'Chi ha battuto',
  saints: { babbo: 'Babbo Natale', gesu: 'Gesù', giuseppe: 'San Giuseppe', asinello: 'L’Asinello', bue: 'Il Bue', madonna: 'La Madonna', germano: 'Germano', mario: 'Mario', margherita: 'Margherita', padrepio: 'Padre Pio' },
  coming: 'Arriva…', lost: 'Il tabellone non arriva.', again: 'RIPROVA', nobody: 'Ancora nessuno. Il primo posto è libero.', out: 'Fuori dai primi cento.', best: 'Il tuo meglio resta quello di prima.',
  name: 'Il tuo nome', read: 'Il nome lo leggono tutti. Con i punti non salviamo altro di te.', send: 'INVIA', keep: 'VA BENE', sending: 'PARTE…', random: 'A CASO',
  noNet: 'Non c’è rete, porco dio.', silent: 'Il tabellone non risponde, porco dio.', before: 'Questo è il tabellone di prima.',
  one: 'Un risultato aspetta qui: parte da solo appena può.', many: 'risultati aspettano qui: partono da soli appena possono.', loose: 'Il browser non li tiene: se chiudi la pagina, addio punti.',
  came: 'Arrivati:', tooOld: 'Troppo vecchi, buttati:', unbelieved: 'Non creduti:',
  refused: 'Il tabellone non ci crede.', badName: 'Questo nome non va: cambialo.', old: 'È uscita una versione nuova: questa partita non conta più.',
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
.board .list p { padding: 0 1rem; text-wrap: balance; }
.board ol ~ p { line-height: var(--row); }
.board p button { white-space: nowrap; }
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

// `changed(to)`: the page of the board is to be made again, if it is open, or gives its place to that other one. `store`: what lasts on the device, or null. `ask`: fetch. What waited from another visit goes at once.
export function createBoard({ store, build, changed = () => {}, ask = (...a) => fetch(...a) }) {
  let all = null, at = '', since = -Infinity, busy = false, why = '', turned = null, mine = null, last = null, old = false, stamp = 0, tally = {}; const view = { mode: 'ladder', level: null, rival: null };
  // `why`: one of WORDS, if what was asked last had no answer; `turned`: the same, if a server that is there did not take what was sent last, or null; `old`: the board is the one that was seen on another visit; `last`: what he has played last, { run, how }, and how it went; `tally`: how many went how of the others, that have waited
  let lines = null, strip = null; const stood = { top: 0, rival: null }; // the faces of who was beaten, while they are on the page; and how far they were scrolled, with whom chosen: the page is made again at every press
  let name = ''; try { name = fit(store?.getItem(KEY) ?? ''); all = JSON.parse(store?.getItem(LAST) ?? null); old = !!all; } catch { /* the browser keeps nothing */ }
  const request = async (more) => {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), WAIT);
    try { const r = await ask('/scores', { credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, ...more }); return { status: r.status, body: r.status === 200 ? await r.json() : null }; } catch { return { status: 0, body: null }; } finally { clearTimeout(late); }
  };
  const silence = (status) => (status ? 'silent' : 'noNet');
  const is = (board) => { all = board; old = false; at = 'here'; since = performance.now(); try { store?.setItem(LAST, JSON.stringify(board)); } catch { /* without a net there is none to see */ } };
  // The board, asked for if what is here is not fresh.
  async function look() {
    if (at === 'coming' || performance.now() - since < FRESH) return;
    at = 'coming'; const got = await request(); if (at !== 'coming') return; // what he has sent has brought a newer one
    const none = GONE[got.status] === 'none'; why = got.body ? turned ?? '' : none ? 'lost' : silence(got.status);
    if (got.body) is(got.body); else { since = performance.now(); at = none && !all ? 'none' : 'lost'; } // from when it came: on a slow line it would be old already
    changed(); if (got.body && turned === null) tries.now(); // the server is there: what waits goes. One that shows the board and takes nothing is not asked any faster
  }

  // What has not reached the server: { at, points, said, kept, run, asks }. Each has a key of its own, `at`, by when it was played: two pages that are open at once do not write over each other. `said`: what is sent; `kept`: whether the browser has it;
  // `run`: that of tape.js, if it was played on this page; `asks`: its name was refused, and it waits for another one.
  const queue = [], ready = () => queue.filter((e) => !e.asks), asking = () => queue.filter((e) => e.asks), tries = createTries(() => send());
  const keep = (one) => { try { store.setItem(one.at, JSON.stringify({ points: one.points, said: one.said })); one.kept = true; } catch { one.kept = false; } }; // there is no room, or it is forbidden: as long as the page is open it is here
  // What was kept on another visit, or by another page that is open.
  function recall() {
    let keys = []; try { keys = Object.keys(store).filter((k) => k.startsWith(WAITS) && !queue.some((e) => e.at === k)); } catch { /* nothing is kept */ }
    for (const k of keys) { let one = null; try { one = JSON.parse(store.getItem(k)); } catch { /* it is none of ours */ } if (one?.said) queue.push({ ...one, at: k, kept: true }); else store.removeItem(k); }
    queue.sort((a, b) => (a.at < b.at ? -1 : 1));
  }
  // It has gone, or never will. What had no room may have it now.
  function drop(one, how) {
    queue.splice(queue.indexOf(one), 1); try { store.removeItem(one.at); } catch { /* it was not there */ } for (const e of queue) if (!e.kept) keep(e);
    if (last && one.run === last.run) last.how = how; else tally[how] = (tally[how] ?? 0) + 1;
  }
  // What he has played, with his name.
  function put(run) {
    const { mode, saint, level, from, rival, matches, points } = run; run.sent = true; stamp = Math.max(stamp + 1, Date.now()); Object.assign(view, { mode, level, rival: rival ?? null }); mine = null; last = { run, how: '' }; if (tally.told) tally = {};
    const one = { at: `${WAITS}${stamp} ${Math.random().toString(36).slice(2, 8)}`, points, said: { build, name, mode, saint, level, from, rival, matches }, run }; keep(one); queue.push(one); send();
  }
  // One after the other, the oldest first. What does not reach the server stays, and is sent again.
  async function send() {
    recall(); const [one] = ready(); if (busy || !one) return;
    busy = true; const { said, points } = one, got = await request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(said) }), { body } = got, how = body ? 'sent' : GONE[got.status] ?? 'waits';
    busy = false; why = how !== 'waits' || got.status === 429 ? '' : silence(got.status); turned = how === 'waits' && got.status ? why : null; if (how === 'waits') { tries.failed(); changed(); return; } // 429: too many at once, the others go a little later
    tries.end(); if (how === 'name') one.asks = true; else drop(one, how);
    if (body) {
      const { mode, saint, level, rival } = said; is(body.board); mine = { mode, level, rival, saint, name: body.name, place: body.place, points: body.points, older: body.points > points };
      for (const e of asking()) if (e.said.name === said.name) drop(e, 'refused'); // the name is good: it is that line that was taken off
    }
    changed(how === 'name' && !ready().length ? 'name' : ''); send();
  }
  // What is said under the lines: how the last went, if this is its ranking; that something is on its way, or waits, and why; and how those went that waited from another visit.
  function news() {
    const his = last && same(last.run, view) && { old: WORDS.old, refused: WORDS.refused, none: WORDS.lost }[last.how], wait = ready(), n = wait.length, { sent, old: gone, refused } = tally; tally.told = true;
    return [his, n && !why && WORDS.sending, WORDS[why] ?? (old && at === 'coming' && WORDS.coming), old && WORDS.before, n && why && (wait.some((e) => !e.kept) ? WORDS.loose : n > 1 ? `${n} ${WORDS.many}` : WORDS.one),
      sent && `${WORDS.came}\u00a0${sent}.`, gone && `${WORDS.tooOld}\u00a0${gone}.`, refused && `${WORDS.unbelieved}\u00a0${refused}.`].filter(Boolean).join(' ');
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
  function list(open) {
    const box = el('div', `list ${view.mode === 'duel' ? 'duels' : ''}`), more = [news()].filter(Boolean), gone = at !== 'coming', line = (text, ...b) => { const p = el('p', '', text); p.append(...b); box.append(p); };
    const renames = () => { if (asking().length) line(`${WORDS.badName} `, button(T.rename, () => open('name'))); };
    if (!all) { line(more[0] ?? (gone ? WORDS.lost : WORDS.coming)); renames(); if (gone) line('', button(WORDS.again, () => { since = -Infinity; look(); tries.now(); changed(); })); return box; }
    const lines = listOf(view), ol = el('ol'), his = mine && view.mode === mine.mode && view.level === mine.level && (view.mode === 'ladder' || !view.rival || view.rival === mine.rival) ? mine : null, whole = his && same(his, view);
    const lit = (l, i) => !!his && (whole ? i === his.place - 1 : l[0] === his.name && l[3] === his.rival);
    if (whole && (!his.place || his.older)) more.unshift(his.place ? WORDS.best : WORDS.out); const under = whole && his.place > lines.length;
    lines.forEach((l, i) => ol.append(row(i + 1, l, lit(l, i))));
    if (under) ol.append(row(his.place, [his.name, his.saint, his.points, his.rival], true));
    if (lines.length || whole) box.append(ol); else box.append(el('p', '', WORDS.nobody));
    if (more.length) line(more.join(' ')); renames(); return box;
  }
  const choose = (what) => () => { Object.assign(view, what); changed(); };
  const chosen = (b, of, on) => { b.setAttribute('aria-pressed', String(on)); b.dataset.of = of; return b; };
  // A phone does not close the page of a game that is left, nor does it run it: who comes back to it has opened it again.
  globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tries.now(); }); send();
  return {
    look,
    get waits() { return queue.some((e) => !e.kept); }, // something of his would be gone with this page: it is not to be loaded again
    // What opens by itself when a match, or a climb, is over, once for each: the page that asks for his name, until there is one, and then the board, with what he has played on its way there. Null: it has no points for it, or there is no board here.
    after(run) {
      if (!run || run.seen || at === 'none') return null;
      run.seen = true; if (!name) return 'name';
      put(run); return 'board';
    },
    page(s, { open, game }) {
      strip = null; if (!view.level && mine) Object.assign(view, { mode: mine.mode, level: mine.level, rival: mine.rival ?? null }); // who opens the board sees what has just arrived
      view.level ??= game.config.cpu[1] in CPU_LEVELS ? game.config.cpu[1] : 'parroco'; look(); s.className += ' board';
      const frame = el('div', 'frame'), ways = el('div', 'ways'), levels = el('div', 'levels'), back = button(T.back, () => open(null)); back.dataset.back = '1';
      ways.append(...['ladder', 'duel'].map((mode) => chosen(button(WORDS[mode], choose({ mode })), 'mode', view.mode === mode)), levels, back);
      levels.append(...Object.keys(CPU_LEVELS).map((level) => chosen(button(T.levels[level], choose({ level })), 'level', view.level === level)));
      frame.append(ways, lines = list(open)); s.append(el('style', '', STYLE), frame); s.setAttribute('aria-label', T.board);
      if (view.mode !== 'duel') return;
      const rivals = el('div', 'rivals'), faces = el('div', 'faces'), one = (b, rival) => { b.dataset.column = '1'; return chosen(b, 'rival', view.rival === rival); }; rivals.append(one(button(WORDS.all, choose({ rival: null })), null), faces); strip = { faces, on: null, faded: '', fresh: true };
      for (const id of ROSTER_ORDER) { const b = one(button('', choose({ rival: id })), id); b.setAttribute('aria-label', `${WORDS.beaten} ${saintOf(id)}`); b.append(face(id)); faces.append(b); if (view.rival === id) strip.on = b; }
      frame.append(rivals);
    },
    // All of the list is eleven lines high: what is said under it takes the place of the last, but not of his own. The faces stand where they stood; who is chosen comes in sight when it is somebody else.
    frame() {
      while (lines?.scrollHeight > lines?.clientHeight + 1) { const others = [...lines.querySelectorAll('li')].filter((li) => li.className !== 'mine'); if (!others.length) break; others.at(-1).remove(); } // 1: a browser rounds both
      if (!strip) return;
      const { faces, on } = strip; if (strip.fresh) { strip.fresh = false; faces.scrollTop = stood.top; if (view.rival !== stood.rival) { stood.rival = view.rival; on?.scrollIntoView({ block: 'nearest' }); } }
      stood.top = faces.scrollTop; const fades = fadesOf(faces); if (fades !== strip.faded) faces.style.maskImage = strip.faded = fades;
    },
    // For the climb or the duel that has just ended, `done`; or, if that has gone already, for the next ones. On a phone the keyboard takes more than half of the screen: what is needed stands at the top.
    sign(s, { open, done: now, fine }) {
      const badName = asking().length > 0, done = badName ? asking().at(-1) : now; // whose name was refused may have gone on: it is asked for that one
      const field = el('input'), sign = el('div', 'sign'), others = el('div', 'row'), said = el('p', 'said'), back = button(T.back, () => open(null));
      Object.assign(field, { value: name, placeholder: WORDS.name }); field.setAttribute('aria-label', WORDS.name); field.setAttribute('autocomplete', 'nickname'); field.setAttribute('enterkeyhint', 'send');
      const gone = !badName && !!done?.sent, go = button(gone ? WORDS.keep : WORDS.send, () => {
        const his = fit(field.value).trim(); field.value = his; if (!his) { field.focus(); return; } // a keyboard that is still composing has cut nothing yet
        if (!done) return;
        name = his; try { store?.setItem(KEY, his); } catch { /* it is asked for the next time */ }
        for (const one of asking()) { one.said.name = his; one.asks = false; keep(one); } // all those that wait for a name have this one
        if (now && !now.sent) put(now); else send();
        open(gone ? null : 'board');
      });
      if (badName) said.textContent = WORDS.badName;
      // what is typed is no command; a key that comes up is let through, it may have gone down in the fight
      field.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) go.click(); });
      const cut = (e) => { if (e.isComposing) return; const all = fit(field.value); if (all !== field.value) field.value = all; }; for (const type of ['input', 'compositionend']) field.addEventListener(type, cut);
      const random = button(WORDS.random, () => { field.value = `${WORDS.some[Math.floor(Math.random() * WORDS.some.length)]} ${2 + Math.floor(Math.random() * 98)}`; }); // for who has only a pad in his hands, too
      said.setAttribute('role', 'status'); others.append(random, back); sign.append(field, go, others); s.className += ' name';
      s.append(el('style', '', STYLE), el('h1', 'compact', `${figures(done?.points ?? 0)} ${T.points}`), sign, said, el('p', 'hint', WORDS.read));
      if ((fine && !name) || badName) field.dataset.first = '1';
      return go;
    },
  };
}
