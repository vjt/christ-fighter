import { createTries } from '../app/tries.js';
import { urlOf } from '../data/url.js';

const ahead = new Map(); // the pictures asked for before who draws them was here to ask: by file
const left = new Map(); // how many times a picture was on its way when who waited for it went away: by file

// `first`: the browser is told so. Untold, it holds a picture back behind those asked for before it, and behind all else that comes.
function ask(file, first) {
  const img = new Image(), url = urlOf(file) + (left.has(file) ? `?${left.get(file)}` : ''), tries = createTries(() => { img.removeAttribute('src'); img.src = url; });
  if (first) img.fetchPriority = 'high';
  img.fails = 0;
  img.onerror = () => { img.fails += 1; tries.failed(); img.onlost?.(); };
  img.now = () => { if (img.fails && !isHere(img)) { img.fails = 0; tries.now(); } }; // it did not come, and it is wanted now
  img.leave = () => { tries.end(); img.onload = img.onerror = img.onlost = null; }; // nobody wants it: it is not asked for again
  img.stop = () => { img.leave(); if (!isHere(img)) img.removeAttribute('src'); }; // and the line is free of it, but in WebKit (see `anew`)
  // Who waited for it goes away: it may never be answered. The next one has an address of its own, because WebKit does not end a request whose image is emptied, and gives it to the next image of the
  // same address (measured with a server that is silent, in Playwright's WebKit, not on an iPhone).
  img.anew = () => { if (!img.complete) left.set(file, (left.get(file) ?? 0) + 1); };
  img.src = url;
  return img;
}

// A picture that did not arrive (a lift, a tunnel) is asked for again (app/tries.js). It is emptied first: told the same address again, WebKit says at
// once that it failed, and asks the net for nothing (measured in Playwright's WebKit, test/browser/picture.shared.js, not on an iPhone). `fails`: how many times it did not come, and `onlost` is called then. It is counted here, by who asks: who
// draws it may begin to look at it later. One that was asked for ahead is that one, for the first who asks.
// `first`: see ask().
export function loadPicture(file, first = false) { const img = ahead.get(file) ?? ask(file, first); ahead.delete(file); return img; }
export const isHere = (img) => img.complete && img.naturalWidth > 0;

// Pictures asked for before the code that draws them is here, which takes them with loadPicture. Those asked for so before, and not taken, are given up.
export function loadAhead(files) {
  for (const img of ahead.values()) img.leave();
  ahead.clear(); for (const file of files) ahead.set(file, ask(file, true));
}
