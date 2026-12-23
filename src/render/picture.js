import { urlOf } from '../data/url.js';

const ahead = new Map(); // the pictures asked for before who draws them was here to ask: by file

// `first`: the browser is told so. Untold, it holds a picture back behind those asked for before it, and behind all else that comes.
function ask(file, first) {
  const img = new Image(), url = urlOf(file);
  let wait = 1000;
  if (first) img.fetchPriority = 'high';
  img.onerror = () => { setTimeout(() => { img.src = url; }, wait); wait *= 2; };
  img.src = url;
  return img;
}

// A picture that did not arrive (a lift, a tunnel) is asked for again, each time after twice the wait. One that was asked for ahead is that one, for the first who asks.
export function loadPicture(file) { const img = ahead.get(file) ?? ask(file, false); ahead.delete(file); return img; }

// Pictures asked for before the code that draws them is here, which takes them with loadPicture. Those asked for so before, and not taken, are given up.
export function loadAhead(files) {
  for (const img of ahead.values()) img.onerror = null;
  ahead.clear(); for (const file of files) ahead.set(file, ask(file, true));
}
