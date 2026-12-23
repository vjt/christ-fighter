import { CLOTHES } from '../data/clothes.js';
import { getChar, ROSTER_ORDER } from '../data/roster.js';
import { ATLAS } from '../data/atlas/index.js';
import { FONT } from '../data/font.js';
import { T } from '../data/strings.js';
import { isHere, loadPicture } from './picture.js';

const faces = new Map(); // the file of a portrait -> its picture, loaded once

function portrait(id, set = 0) {
  const file = set ? `assets/clothes/${id}-face-${set}.webp` : ATLAS[id].face; if (!faces.has(file)) faces.set(file, loadPicture(file));
  return faces.get(file);
}
// Once the title stands: who goes on finds them where he chooses.
export function loadFaces() { for (const id of ROSTER_ORDER) if (ATLAS[id]) portrait(id); }

// The portrait of a fighter on a square canvas, looking right, in one of his sets of clothes: his name on its colour until the picture has loaded. The canvas may be given to another meanwhile.
const last = new WeakMap(); // by canvas, whose portrait it was asked for last
export function paintFace(cv, id, set = 0) {
  const g = cv.getContext('2d'), s = cv.width, img = ATLAS[id] && portrait(id, set); last.set(cv, img);
  const show = () => { if (last.get(cv) !== img) return; g.clearRect(0, 0, s, s); g.drawImage(img, 0, 0, s, s); };
  if (img && isHere(img)) { show(); return; }
  const words = T.chars[id].name.split(' '), font = (px) => `900 ${px}px ${FONT}`; g.font = font(100);
  const px = Math.min(0.4 * s, (88 * s) / Math.max(...words.map((w) => g.measureText(w).width))); // of the widest word, and of two lines
  g.fillStyle = CLOTHES[id][set]; g.fillRect(0, 0, s, s);
  Object.assign(g, { fillStyle: getChar(id).skin.accent, strokeStyle: '#10142e', lineWidth: px / 8, lineJoin: 'round', font: font(px), textAlign: 'center', textBaseline: 'middle' });
  words.forEach((w, i) => { const at = [w, s / 2, s / 2 + (i - (words.length - 1) / 2) * px]; g.strokeText(...at); g.fillText(...at); });
  img?.addEventListener('load', show, { once: true });
}
