import { RADIO, WORDS } from '../data/radio.js';
import { T } from '../data/strings.js';
import { button, choice, el } from './elements.js';

// The page of the radio: the pieces of the game, one a row. It is not in the first page: main.js asks for it at the press that opens it.
// What is chosen, and how far it is, only the player knows (audio/player.js, `radio`): the page asks at every frame, and keeps nothing of it.
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const says = ({ off, lost, at, lasts }) => (off ? WORDS.off : lost ? WORDS.lost : lasts ? `${clock(at)} / ${clock(Math.round(lasts))}` : WORDS.coming);

export function createRadio(sound) {
  let list = null, rows = [], shown = '', faded = ''; // what the rows say now, and where the list fades away
  const play = (i) => sound.tune(RADIO[i].piece, () => play((i + 1) % RADIO.length)); // then the next one, and after the last the first
  const press = (i) => { const on = sound.radio; if (on?.piece === RADIO[i].piece && !on.lost) sound.tune(null); else play(i); };
  return {
    page(s, { options, open }) {
      const head = el('h1', 'compact', T.radio), foot = el('div', 'row'), hush = el('p', '', WORDS.hush), back = button(T.back, () => open(null));
      list = el('div', 'list'); faded = ''; rows = RADIO.map(({ name }, i) => { const b = button('', () => press(i), 'tune'), how = el('span'); b.append(el('span', '', name), how); return { b, how }; }); shown = '';
      list.append(...rows.map(({ b }) => b)); rows[0].b.dataset.first = '1'; back.dataset.back = '1';
      foot.append(hush, choice(T.sound, 'sound', options, (i) => T.sounds[i], () => { hush.hidden = options.value('sound') === 'yes'; }), back);
      head.append(el('small', '', ` ${WORDS.by}`)); s.className += ' radio'; s.append(head, list, foot);
    },
    // The list fades away where there is more of it: it may end between two rows, and look whole. The row of what is chosen says how it goes, and is as full as the piece has been heard; it comes in sight when it is another one.
    frame() {
      const { scrollTop, scrollHeight, clientHeight } = list, edge = (more) => (more ? '#0000' : '#000'), fades = `linear-gradient(${edge(scrollTop > 1)}, #000 1.5rem calc(100% - 1.5rem), ${edge(scrollHeight - clientHeight - scrollTop > 1)})`;
      if (fades !== faded) list.style.maskImage = faded = fades;
      const on = sound.radio, at = on ? RADIO.findIndex(({ piece }) => piece === on.piece) : -1, words = on ? says(on) : '', full = on?.lasts ? `${((100 * on.at) / on.lasts).toFixed(1)}% 100%` : '', now = `${at} ${words} ${full}`;
      if (now === shown) return;
      if (at >= 0 && at !== parseInt(shown, 10)) rows[at].b.scrollIntoView({ block: 'nearest' });
      shown = now;
      for (const [i, { b, how }] of rows.entries()) { const mine = i === at; how.textContent = mine ? words : ''; b.setAttribute('aria-pressed', String(mine && !on.lost)); b.style.backgroundSize = mine ? full : ''; }
    },
  };
}
