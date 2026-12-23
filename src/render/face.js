import { getChar, ROSTER_ORDER } from '../data/roster.js';
import { ATLAS } from '../data/atlas/index.js';
import { FONT } from '../data/font.js';
import { T } from '../data/strings.js';
import { isHere, loadPicture } from './picture.js';

const faces = new Map(); // character id -> the picture of his portrait, loaded once

function portrait(id) {
  if (!faces.has(id)) faces.set(id, loadPicture(ATLAS[id].face));
  return faces.get(id);
}
// Asks for all of them, once the title stands: who goes on finds them on the page where he chooses.
export function loadFaces() { for (const id of ROSTER_ORDER) if (ATLAS[id]) portrait(id); }

// The portrait of a fighter on a square canvas, looking right: his name on his colour until the picture has loaded, as large as it can be.
export function paintFace(cv, id) {
  const g = cv.getContext('2d'), s = cv.width, img = ATLAS[id] && portrait(id);
  const show = () => { g.clearRect(0, 0, s, s); g.drawImage(img, 0, 0, s, s); };
  if (img && isHere(img)) { show(); return; }
  const words = T.chars[id].name.split(' '), font = (px) => `900 ${px}px ${FONT}`; g.font = font(100);
  const px = Math.min(0.4 * s, (88 * s) / Math.max(...words.map((w) => g.measureText(w).width))); // of the widest word, and of two lines
  const { color, accent } = getChar(id).skin; g.fillStyle = color; g.fillRect(0, 0, s, s);
  Object.assign(g, { fillStyle: accent, strokeStyle: '#10142e', lineWidth: px / 8, lineJoin: 'round', font: font(px), textAlign: 'center', textBaseline: 'middle' });
  words.forEach((w, i) => { const at = [w, s / 2, s / 2 + (i - (words.length - 1) / 2) * px]; g.strokeText(...at); g.fillText(...at); });
  img?.addEventListener('load', show, { once: true });
}
