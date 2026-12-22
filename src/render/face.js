import { getChar } from '../data/roster.js';
import { ATLAS } from '../data/atlas/index.js';
import { loadPicture } from './picture.js';
import { drawDummyHead } from './skin-dummy.js';

const faces = new Map(); // character id -> the picture of his portrait, loaded once

function portrait(id) {
  if (!faces.has(id)) faces.set(id, loadPicture(ATLAS[id].face));
  return faces.get(id);
}

// The portrait of a fighter on a square canvas, looking right: the mannequin's head until the picture has loaded.
export function paintFace(cv, id) {
  const g = cv.getContext('2d'), s = cv.width;
  const show = () => { g.clearRect(0, 0, s, s); g.drawImage(portrait(id), 0, 0, s, s); };
  const ready = !!ATLAS[id] && portrait(id).complete && portrait(id).naturalWidth > 0;
  if (ready) { show(); return; }
  drawDummyHead(g, getChar(id), { sx: s / 2, sy: s * 0.6, r: s * 0.24, facing: 1, k: s / 60 });
  if (ATLAS[id]) portrait(id).addEventListener('load', show, { once: true });
}
