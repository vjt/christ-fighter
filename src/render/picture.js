import { urlOf } from '../data/url.js';

// A picture that did not arrive (a lift, a tunnel) is asked for again, each time after twice the wait.
export function loadPicture(file) {
  const img = new Image(), url = urlOf(file);
  let wait = 1000;
  img.onerror = () => { setTimeout(() => { img.src = url; }, wait); wait *= 2; };
  img.src = url;
  return img;
}
