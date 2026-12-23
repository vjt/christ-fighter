import { urlOf } from '../data/url.js';

const ahead = new Map(); // the pictures asked for before who draws them was here to ask: by file

// `first`: the browser is told so. Untold, it holds a picture back behind those asked for before it, and behind all else that comes.
function ask(file, first) {
  const img = new Image(), url = urlOf(file);
  let wait = 1000, timer = null;
  if (first) img.fetchPriority = 'high';
  img.fails = 0;
  const again = () => { clearTimeout(timer); img.removeAttribute('src'); img.src = url; };
  img.onerror = () => { img.fails += 1; timer = setTimeout(again, wait); wait *= 2; img.onlost?.(); };
  img.now = () => { if (img.fails && !isHere(img)) { img.fails = 0; again(); } }; // it did not come, and it is wanted now
  img.stop = () => { clearTimeout(timer); img.onload = img.onerror = img.onlost = null; if (!isHere(img)) img.removeAttribute('src'); }; // nobody wants it: the line is free of it
  img.src = url;
  return img;
}

// A picture that did not arrive (a lift, a tunnel) is asked for again, each time after twice the wait. It is emptied first: told the same address again, WebKit says at
// once that it failed, and asks the net for nothing (measured in Playwright's WebKit, test/browser/picture.shared.js, not on an iPhone). `fails`: how many times it did not come, and `onlost` is called then. It is counted here, by who asks: who
// draws it may begin to look at it later. One that was asked for ahead is that one, for the first who asks.
// `first`: see ask().
export function loadPicture(file, first = false) { const img = ahead.get(file) ?? ask(file, first); ahead.delete(file); return img; }
export const isHere = (img) => img.complete && img.naturalWidth > 0;

// Pictures asked for before the code that draws them is here, which takes them with loadPicture. Those asked for so before, and not taken, are given up.
export function loadAhead(files) {
  for (const img of ahead.values()) img.onerror = null;
  ahead.clear(); for (const file of files) ahead.set(file, ask(file, true));
}
