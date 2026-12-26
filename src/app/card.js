import { AI_DEFAULT } from '../ai/levels.js';
import { FATALITIES } from '../data/fatalities.js';
import { getChar } from '../data/roster.js';
import { T } from '../data/strings.js';
import { strikes } from '../sim/moves.js';
import { button, choice, el, face, line } from './elements.js';

const SPECIALS = ['n', 'f', 'u', 'b'];
// The combo of the card: the string he knows by heart as a computer player, or the one that is good for everybody, whichever is longer; and never one that ends with a special that strikes nobody.
export const comboOf = (id) => { const { ai, moves, commands: { special } } = getChar(id), own = ai?.route ?? [], common = AI_DEFAULT.route; return own.length > common.length || !strikes(moves[special[common.at(-1)]]) ? own : common; };

// The Raffica: the same button, and how many times it strikes.
export const flurryOf = (id) => { const { ai, commands: { stand }, moves } = getChar(id); if (!ai?.flurry) return null; let n = 0; for (let m = stand[ai.flurry === 'K' ? 'kickLight' : 'light']; m; m = moves[m].chain) n += 1; return Array(n).fill(ai.flurry); };

// A combo, one press after the other; the same one more than once is said once.
export function inTurn(tokens, hands) {
  const runs = []; for (const t of tokens) if (runs.at(-1)?.t === t) runs.at(-1).n += 1; else runs.push({ t, n: 1 });
  return runs.flatMap(({ t, n }, i) => [...(i ? [T.then] : []), ...hands.how(t), ...(n > 1 ? [`×${n}`] : [])]);
}

// Everything a fighter does that is not a plain blow, as [name, how, id]: read from his data, so that who is given a new move has it here. The Trasfigurazione is not: it is a rule, the same for all, and REGOLE tells it. `motions`: also with the directions.
export function rowsOf(id, hands, motions = false) {
  const { commands: { special, super: big }, moves } = getChar(id), rows = [], add = (move, how) => rows.push([T.moves[move], how, move]);
  for (const d of SPECIALS) if (special[d]) add(special[d], [...hands.how(d), ...(motions && hands.motion(d) ? [T.or, ...hands.motion(d)] : [])]);
  add(big, [...hands.how('super'), T.guide.superHow]);
  rows.push([T.combo, inTurn(comboOf(id), hands), null]);
  const flurry = flurryOf(id); if (flurry) rows.push([T.flurry, inTurn(flurry, hands), null]);
  for (const [m, { kind }] of Object.entries(moves)) if (kind === 'throw') add(m, [...hands.how(kind), T.about[kind]]);
  const ends = FATALITIES.filter((f) => f.performer === id), called = (f) => T.fatalities[f.id].name; // one line, also for who has one more that is only for one opponent
  rows.push([called(ends.find((f) => f.victim === '*')), [...hands.how('L'), [T.ring, ...ends.filter((f) => f.victim !== '*').map((f) => `${T.against} ${T.chars[f.victim].name}: ${called(f)}`)].join('; ')], null]);
  return rows;
}

// The card of a fighter: who he is, and what he does. On a small screen they are two pages (style.css), and `first` says which one is shown first: 'who' or 'moves'.
export function cardPage({ id, hands, options, first, back }) {
  const { name, nick, story, facts, carisma, line: does } = T.chars[id], card = el('div', 'card'), who = el('div', 'who'), told = el('div', 'told'), moves = el('dl', 'keys moves'), feet = el('div', 'row');
  const charism = el('p'); charism.append(el('b', '', `${carisma}: `), el('span', '', does));
  told.append(el('p', '', story), el('p', 'facts', facts), charism);
  who.append(face(id), told);
  const list = () => { const all = []; for (const [what, how] of rowsOf(id, hands, options.get('arrows'))) all.push(el('dt', '', what), line('dd', how)); moves.replaceChildren(...all); };
  if (hands.way === 'touch') list(); else feet.append(choice(T.arrows, 'arrows', options, (i) => [T.yes, T.no][i], list)); // it says how they are done
  const turn = button('', () => show(card.dataset.page === 'who' ? 'moves' : 'who'), 'turn'), show = (page) => { card.dataset.page = page; turn.textContent = page === 'who' ? T.card : T.who; };
  show(first); feet.append(turn, back); back.dataset.back = '1';
  card.append(who, moves);
  const head = el('h1', 'compact', name); head.append(el('small', '', ` «${nick}»`));
  return [head, card, feet];
}
