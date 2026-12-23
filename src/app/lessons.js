import { LESSONS, WORDS } from '../data/lessons.js';
import { T } from '../data/strings.js';
import { createCourse, markOf, TIMES } from './course.js';
import { button, el } from './elements.js';
import { grid } from './screens.js';

// CATECHISMO: the page where one chooses who learns, what the priest says over the fight, and what was learned, which stays on the device. What a lesson is: course.js. All of this comes late, at the press that
// wants it (main.js).
const KEY = 'sb-lessons';
const NUMBERS = 'I II III IV V VI VII VIII IX X'.split(' '), numbered = (l) => `${NUMBERS[LESSONS.indexOf(l)]}. ${l.name}`;
const QUIET = 480; // ticks of free practice after which nothing stands over it

// The words between the braces of a line (data/lessons.js), as parts for line() of elements.js. `side`: 1 if he looks to the right; `now`: see course.js.
export function commandsOf(hands, side, { ask, move, did }) {
  const { way } = hands, stick = WORDS.stick[way], all = (...whats) => whats.map((w) => ({ cap: hands.all(w)[0] })), to = (key, word) => (stick ? [`${stick}, ${word}`] : all(key)), either = (quick, strong) => (way === 'touch' ? [WORDS.right] : [...hands.how(quick), 'o', ...hands.how(strong)]);
  return {
    walk: () => (stick ? [stick] : all('left', 'right')), up: () => to('up', T.dirs.up), down: () => to('down', T.dirs.down), back: () => to(side > 0 ? 'left' : 'right', T.dirs.back),
    punch: () => either('L', 'H'), kick: () => either('K', 'KH'), throw: () => hands.how('throw'), super: () => hands.how('super'), special: () => hands.how(ask), hit: () => (way === 'touch' ? [WORDS.finger] : hands.how('L')), pause: () => [way === 'touch' ? WORDS.bars : { cap: hands.pause }],
    name: () => [T.moves[move]], did: () => [T.moves[did]],
  };
}
// The parts of a line of the priest: its words, and in place of each brace what `words` has for it, with a space from one thing to the next.
export const partsOf = (text, words) => text.split(/(\{\w+\})/).filter(Boolean).flatMap((p) => (p[0] === '{' ? words[p.slice(1, -1)]().flatMap((x, i) => (i ? [' ', x] : [x])) : [p]));
function told(cls, parts) { const e = el('p', cls); e.append(...parts.map((p) => (p.cap ? el('kbd', '', p.cap) : el('span', '', p)))); return e; }

// `store`: where the device keeps things, or null; `hands()`: what the player has in his hands now; `glass()`: where the zones of the glass are, if they are drawn (input/touch-layout.js); `act`: that of main.js.
export function createLessons({ store, hands, glass, act }) {
  let known = new Set(), course = null, state = null, box = null, wrote = '', all = false, freed = 0; // `all`: from the first one, whatever is known
  try { known = new Set(store?.getItem(KEY)?.split(' ')); } catch { /* the browser keeps nothing */ }
  const left = (char) => LESSONS.filter(({ id }) => !known.has(markOf(id, char)));
  function learn(id) { known.add(markOf(id, state.fighters[0].charId)); try { store?.setItem(KEY, [...known].join(' ')); } catch { /* until the page is closed */ } }

  // Written again only when any of it is another; the button is the same one all along, or it would go away from under a finger.
  function write() {
    const { now } = course, free = now.id === 'free', [me] = state.fighters, side = me.facing, h = hands(), shown = state.phase === 'fight' && !(free && state.tick - freed > QUIET), key = [now.turn, h.way, h.id, side, shown].join(); // the big words of the end of a round stand in the same place
    if (key === wrote) return;
    wrote = key; box.hidden = !shown; const [lines, out] = box.children; out.disabled = free;
    const { words, say, i, count, part, parts } = now, says = [words[say]].flat(), fill = (text) => partsOf(text, commandsOf(h, side, now)), head = el('p', 'head', free ? words.name : numbered(words));
    if (parts > 1) head.append(el('span', '', ` ${part + 1}/${parts} `));
    if (!free) { const dots = el('span', 'dots'); dots.setAttribute('aria-label', `${count} / ${TIMES}`); for (let n = 0; n < TIMES; n++) dots.append(el('i', n < count ? 'on' : '')); head.append(dots); }
    const zones = glass(); if (zones) lines.style.maxWidth = `calc(${2 * zones.buttons.super.x}px - 100vw + 6rem)`; // they and the button beside them stand in the middle, and they end before the pill of the SUPER
    const voice = told(say, fill(says[i % says.length])); voice.setAttribute('role', 'status'); lines.replaceChildren(head, told('how', fill(words.how)), voice);
  }
  function skip() { course.skip(); if (course.now.id === 'free') freed = state.tick; }

  return {
    // Who learns. One goes on from the first lesson that he does not know, or does them all again; who knows them all goes to practise.
    page(s, { game: { config: { chars: [id] } }, open }) {
      const rest = left(id), some = rest.length < LESSONS.length, go = (label, whole) => button(label, () => { all = whole; act('learn'); }), main = go(!some ? WORDS.begin : rest.length ? T.resume : WORDS.free.name, false);
      if (some && rest.length) main.append(el('span', 'line', numbered(rest[0])));
      s.append(el('h1', 'compact', WORDS.who), ...grid(id, (char) => act('pick', { char }), open)); const row = el('div', 'row'); row.append(button(T.back, () => act('back')), ...(some ? [go(WORDS.again, true)] : []), main); s.append(row);
      return main;
    },
    // A match of his has just been made.
    begin(match) { state = match; const { charId } = state.fighters[0]; course = createCourse(state, (all ? LESSONS : left(charId)).map(({ id }) => id), learn); freed = 0; wrote = ''; },
    // Before every tick of it: what the dummy presses.
    play() { const was = course.now.id, word = course.play(); if (course.now.id !== was) freed = state.tick; if (box) write(); return word; },
    // What stands over the fight, and the button that goes in the pause.
    strip() { box = el('section', 'panel lesson'); const out = button(WORDS.skip, () => { out.blur?.(); skip(); write(); }); out.tabIndex = -1; box.append(el('div', 'lines'), out); wrote = ''; write(); return box; }, // the keys are for the fight: one of them would press it again
    skip: () => (course.now.id === 'free' ? '' : button(WORDS.skip, () => { skip(); act('resume'); })),
  };
}
