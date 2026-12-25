import { paintFace } from '../render/face.js';

// What the pages of the menus are made of.
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
export function button(label, onClick, cls = '') {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}
export function face(id) {
  const c = el('canvas');
  c.width = c.height = 256;
  paintFace(c, id);
  return c;
}
// How a list that scrolls fades away where it goes on: one that ends between two rows would look whole. To be asked at every frame (`mask-image`); what is looked for stops before that (`scroll-padding`).
export function fadesOf({ scrollTop, scrollHeight, clientHeight }) {
  const edge = (more) => (more ? '#0000' : '#000');
  return `linear-gradient(${edge(scrollTop > 1)}, #000 1.5rem calc(100% - 1.5rem), ${edge(scrollHeight - clientHeight - scrollTop > 1)})`;
}
// A button that says what the player has chosen (options.js), and changes it. `word(i)`: how the value at that place is called. `then(on)`: what goes with it on the page.
export function choice(label, name, options, word, then = () => {}) {
  const show = () => { b.textContent = `${label}: ${word(options.at(name))}`; then(options.get(name)); };
  const b = button('', () => { options.toggle(name); show(); });
  show(); return b;
}
// A line of words and keys, as input/hands.js gives them.
export function line(tag, parts) {
  const e = el(tag);
  parts.forEach((p, i) => { if (i) e.append(el('span', '', ' ')); e.append(typeof p === 'string' ? el('span', '', p) : el('kbd', '', p.cap)); });
  return e;
}
