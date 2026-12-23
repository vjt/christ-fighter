import { createTuner } from '../audio/radio.js';
import { RADIO, WORDS } from '../data/radio.js';
import { T } from '../data/strings.js';
import { button, choice, el } from './elements.js';

// The page of the radio: the pieces of the game, one a row. It is not in the first page: main.js asks for it at the press that opens it. So its style is here, and not in css/style.css, which is.
// The list fades away where it goes on (`frame`): what is looked for stops before that. The row that plays fills as its piece is heard.
const STYLE = `
.panel.radio { padding: 0.75rem 0 max(0.75rem, env(safe-area-inset-bottom, 0px)); --gap: 0.375rem; }
.radio .list {
  display: flex; flex-direction: column; gap: 0.5rem; box-sizing: border-box; width: min(var(--broad), 40rem); min-height: 0; padding: 0.5rem; scroll-padding: 2rem;
  overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain; scrollbar-color: #f2e6c08c #0000;
}
.radio .tune { flex: none; display: flex; align-items: center; gap: 0.75rem; }
.radio .tune::before { content: ""; width: 0.7em; height: 0.7em; background: currentColor; clip-path: polygon(0 0, 100% 50%, 0 100%); }
.radio .tune span + span { margin-left: auto; }
.radio .tune[aria-pressed="true"] { background: #a89c7c linear-gradient(#f2e6c0 0 0) 0 / 0 100% no-repeat; }
.radio .tune[aria-pressed="true"]::before { clip-path: none; } /* the sign of a stop */
`;

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const says = ({ off, lost, at, lasts }) => (off ? WORDS.off : lost ? WORDS.lost : lasts ? `${clock(at)} / ${clock(Math.round(lasts))}` : WORDS.coming);

// What is chosen, and how far it is, only the player knows: the page asks at every frame, and keeps nothing of it.
export function createRadio(sound) {
  const tuner = createTuner(sound.radio);
  let list = null, rows = [], shown = '', faded = ''; // what the rows say now, and where the list fades away
  const play = (i) => tuner.tune(RADIO[i].piece, () => play((i + 1) % RADIO.length)); // then the next one, and after the last the first
  const press = (i) => { const on = tuner.now; if (on?.piece === RADIO[i].piece && !on.lost) tuner.tune(null); else play(i); };
  return {
    page(s, { options, open }) {
      const head = el('h1', 'compact', T.radio), foot = el('div', 'row'), hush = el('p', '', WORDS.hush), back = button(T.back, () => open(null));
      list = el('div', 'list'); shown = faded = '';
      rows = RADIO.map(({ name }, i) => { const b = button('', () => press(i), 'tune'), how = el('span'); b.append(el('span', '', name), how); return { b, how }; });
      list.append(...rows.map(({ b }) => b)); rows[0].b.dataset.first = '1'; back.dataset.back = '1';
      foot.append(hush, choice(T.sound, 'sound', options, (i) => T.sounds[i], () => { hush.hidden = options.value('sound') === 'yes'; }), back);
      head.append(el('small', '', ` ${WORDS.by}`)); s.className += ' radio'; s.append(el('style', '', STYLE), head, list, foot);
    },
    frame() {
      // Without this a list that ends between two rows looks whole.
      const { scrollTop, scrollHeight, clientHeight } = list, edge = (more) => (more ? '#0000' : '#000'), fades = `linear-gradient(${edge(scrollTop > 1)}, #000 1.5rem calc(100% - 1.5rem), ${edge(scrollHeight - clientHeight - scrollTop > 1)})`;
      if (fades !== faded) list.style.maskImage = faded = fades;
      // The row of what is chosen says how it goes, and is as full as the piece has been heard; it comes in sight when it is another one.
      const on = tuner.now, at = on ? RADIO.findIndex(({ piece }) => piece === on.piece) : -1, words = on ? says(on) : '', full = on?.lasts ? `${((100 * on.at) / on.lasts).toFixed(1)}% 100%` : '', now = `${at} ${words} ${full}`;
      if (now === shown) return;
      if (at >= 0 && at !== parseInt(shown, 10)) rows[at].b.scrollIntoView({ block: 'nearest' });
      shown = now;
      for (const [i, { b, how }] of rows.entries()) { const mine = i === at; how.textContent = mine ? words : ''; b.setAttribute('aria-pressed', String(mine && !on.lost)); b.style.backgroundSize = mine ? full : ''; }
    },
  };
}
