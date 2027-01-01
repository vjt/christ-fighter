import { ROSTER_ORDER } from '../data/roster.js';
import { portrait } from '../render/face.js';
import { dressed, SETS } from '../render/palette.js';
import { isHere, loadPicture } from '../render/picture.js';
import { button, el } from './elements.js';

// The clothes: the button that goes round the four sets of who is chosen, wherever the plate of his name is (screens.js), what the device remembers of them, and what the two of the next match wear
// (`game.config.clothes`). All of this comes late (main.js): until it is here its place on the page is empty, and everybody is as he came.
export const WORD = 'VESTITI', NAMES = {
  babbo: ['CON LO SPONSOR', 'PRIMA DELLO SPONSOR', 'LAVATO A NOVANTA', 'SOLO CARBONE'], gesu: ['BUONO DELLA DOMENICA', 'VENERDÌ SANTO', 'NOZZE DI CANA', 'IN ATTESA DI GIUDIZIO'],
  giuseppe: ['DA BOTTEGA', 'IN CASSA INTEGRAZIONE', 'A NORMA DI LEGGE', 'CAMERIERE ALL’ULTIMA CENA'], madonna: ['DELLA PARROCCHIA', 'LUTTO STRETTO', 'FRUTTO PROIBITO', 'BOMBONIERA'],
  bue: ['DA TIRO', 'PARZIALMENTE SCREMATO', 'SAGGIO DI DANZA', 'SCAPPATO DA PAMPLONA'], asinello: ['DA SOMA', 'EVASO DALL’ASINARA', 'ZEBRA, LO GIURO', 'TAXI PER L’EGITTO'],
  germano: ['IN ONDA', 'COMUNIONE DEL NIPOTE', 'INVIATO SUL CAMPO', 'LUTTO PER LA PORTA'],
  margherita: ['GIGANTE ROSSA', 'AURORA BOREALE', 'NOTTE DI SAN LORENZO', 'ULTRAVIOLETTA'],
  mario: ['CENA IN PACE', 'PIGIAMA DI FLANELLA', 'TUTA DELLA DOMENICA', 'ASSEMBLEA DI CONDOMINIO'],
  padrepio: ['SAIO DI SEMPRE', 'PROFUMO DI VIOLE', 'SAIO RATTOPPATO', 'STATUETTA FOSFORESCENTE'],
};
// A tunic for each set, in the colours of the cloth as it is seen on him: its body and its hem. The colour of his plate is darker, where white is read on it (render/dyes.js).
export const TUNICS = {
  babbo: ['#c0392b #f2ece0', '#1f6b2c #8a5f3c', '#ea7fa8 #fbd3e0', '#2c2d34 #8f8f94'], gesu: ['#e8e0d0 #8a2a2a', '#26242b #57506b', '#7d1738 #e6dcc4', '#dc6416 #8d9096'],
  giuseppe: ['#8a5a2b #d9c9a3', '#3566b0 #7d8088', '#d6e21a #f0701a', '#efeae0 #8c1f2c'], madonna: ['#3d5fa8 #e9d9a0', '#25232a #8d8893', '#3f9a3c #a81f28', '#e98fb6 #fbe6ee'],
  bue: ['#8a4a2c #c9a878', '#ece8e0 #26242a', '#f59ac4 #c02a78', '#2b2a30 #b3242a'], asinello: ['#8c8c94 #d9b98a', '#e2e4e6 #33363d', '#5a8a3c #ebe8e0', '#e2a90c #8c8c94'],
  germano: ['#919090 #983a2b', '#8db4de #26345c', '#3f6b4c #e0a11e', '#22222a #c01f2c'],
  margherita: ['#78252b #8b9090', '#1f8f6a #b9b2cc', '#2b3a86 #ffe9a0', '#7440a4 #c3bccb'],
  mario: ['#c98a36 #3c3d40', '#9db8dc #f2ead6', '#b3242a #f0efe8', '#3f6b6b #7a6248'],
  padrepio: ['#4a2f1e #e9e0c4', '#6b48a0 #e6d6ee', '#8a877c #6b4a30', '#bfe8a4 #7fbf74'],
};
const SHAPE = 'M35 5 42 13 50 16 58 13 65 5 98 27 86 52 75 45 83 97H17L25 45 14 52 2 27Z', HEM = 'M20 72H80L83 97H17Z';
const tunic = ([body, hem], cls) => `<i class="${cls}"><svg viewBox="-3 0 106 102" aria-hidden="true"><path fill="${body}" d="${SHAPE}"/><path fill="${hem}" d="${HEM}"/><path class="line" d="${SHAPE}"/></svg></i>`;
// The one he wears is larger, on cream, which is what is chosen on every page; the one that the other of two of the same wears is empty.
const STYLE = `
.panel .wear button { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; padding: 0; }
.wear i { flex: none; display: grid; place-items: center; width: 1.625rem; pointer-events: none; } /* what is pressed is the button: these are made again at the press */
.wear svg { width: 1.3125rem; }
.wear .line { fill: none; stroke: #f2e6c0; stroke-width: 7; stroke-linejoin: round; }
.wear .taken { opacity: 0.45; }
.wear .on { width: 2.125rem; height: 2.125rem; margin: 0 0.125rem; border-radius: 0.625rem; background: #f2e6c0; }
.wear .on svg { width: 1.75rem; }
.wear .on .line { stroke: #1b1b3a; }`;

const KEY = 'sb-clothes', PAGES = new Set(['select', 'opponent', 'lessons']); // where one chooses who fights
// `ui`: where the pages are; `store`: where the device keeps things, or null; `spare`: nothing is asked for that he may not need; `said`: what the address of the page says that they wear, if it does, which goes before what is remembered.
export function createWardrobe({ game, ui, store, spare, said }) {
  const kept = new Map(), now = new Map(), pressed = new Set(); let twin = null; // by character: what the device remembers, and what goes before it in this visit; who has changed; the set chosen for the second of two of the same, which is of that duel alone
  try { for (const one of store?.getItem(KEY)?.split(' ') ?? []) { const [id, set] = one.split(':'); if (ROSTER_ORDER.includes(id) && set > 0 && set < SETS) kept.set(id, Number(set)); } } catch { /* the browser keeps nothing */ }
  const of = (id) => now.get(id) ?? kept.get(id) ?? 0;
  if (said) { const { chars: [me, him], clothes: [mine, his] } = game.config; now.set(him, his); now.set(me, mine); if (me === him) twin = his; }

  // What the two wear, by who they are now. The rival of a ladder is as he came, and the game says so; the dummy of the lessons too.
  function dress() {
    if (!PAGES.has(game.screen)) return;
    const { chars: [me, him] } = game.config, mine = of(me); if (me !== him) twin = null;
    game.config.clothes = game.screen === 'lessons' ? [mine, null] : dressed([me, him], [mine, me === him ? twin ?? mine : of(him)]);
  }
  const taken = (i) => (i && game.config.chars[0] === game.config.chars[1] ? game.config.clothes[0] : -1); // what the first of two of the same wears is not for the second
  function next(i) { let set = game.config.clothes[i]; do set = (set + 1) % SETS; while (set === taken(i)); return set; }
  function press(i) {
    const id = game.config.chars[i], set = next(i); pressed.add(id);
    if (taken(i) >= 0) twin = set;
    else { now.set(id, set); kept.set(id, set); try { store?.setItem(KEY, [...kept].map((one) => one.join(':')).join(' ')); } catch { /* until the page is closed */ } }
    dress();
  }

  // The portrait of somebody in one of his sets, over what is on the canvas (render/face.js): when it is here, if he still wears that. The one he came in may come after it, and is drawn over then.
  const portraits = new Map(), last = new WeakMap(); // by file; by canvas, the portrait it was asked for last
  function faceOf(id, set) {
    if (!set) return portrait(id);
    const file = `assets/clothes/${id}-face-${set}.webp`; if (!portraits.has(file)) portraits.set(file, loadPicture(file));
    return portraits.get(file);
  }
  function wearing(cv, id, set) {
    const img = faceOf(id, set), first = portrait(id), show = () => { if (last.get(cv) === img && isHere(img)) { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); } };
    last.set(cv, img); show(); for (const one of new Set([img, first])) if (!isHere(one)) one.addEventListener('load', show, { once: true });
  }
  // Puts the button in its place on the page that is there, if it has one. A press changes what is on the page, not the page: the focus stays where it is. It waits for nothing: a portrait that is not here yet comes
  // in the place of the one before it, which stays if it never comes.
  function put() {
    const place = ui.querySelector('.wear'); if (!place) return;
    const picks = ui.querySelectorAll('.fighter-pick');
    if (picks.length) {
      picks.forEach((box, i) => {
        const id = game.config.chars[i], set = game.config.clothes[i], slot = box.querySelector('.wear');
        // Keep the button itself: the next Enter changes the clothes again.
        const old = slot.querySelector('button'), b = old ?? button('', () => { press(i); put(); });
        b.innerHTML = TUNICS[id].map((colors, at) => (at === taken(i) ? tunic(['none', 'none'], 'taken') : tunic(colors.split(' '), at === set ? 'on' : ''))).join('');
        b.setAttribute('aria-label', `P${i + 1} · ${WORD}: ${NAMES[id][set]}`);
        if (!old) slot.replaceChildren(b, el('style', '', STYLE));
        wearing(box.querySelector('canvas'), id, set);
      });
      return;
    }
    const i = game.screen === 'opponent' ? 1 : 0, words = ui.querySelector('.strip').children[1], faces = [...ui.querySelectorAll('canvas')], b = button('', () => { press(i); show(); }), paint = (id, set) => wearing(faces[ROSTER_ORDER.indexOf(id)], id, set);
    function show() {
      const id = game.config.chars[i], set = game.config.clothes[i], other = taken(i);
      b.innerHTML = TUNICS[id].map((colors, at) => (at === other ? tunic(['none', 'none'], 'taken') : tunic(colors.split(' '), at === set ? 'on' : ''))).join(''); b.setAttribute('aria-label', `${WORD}: ${NAMES[id][set]}`);
      if (set || pressed.has(id)) words.textContent = NAMES[id][set]; // until then it is his nickname
      paint(id, set); if (!spare) faceOf(id, next(i)); // the next one is here when he presses
    }
    if (!spare) for (const id of ROSTER_ORDER) if (of(id) && id !== game.config.chars[i]) paint(id, of(id));
    show(); place.replaceChildren(b, el('style', '', STYLE));
  }
  dress(); put();
  return { dress, put };
}
