import { LACKS } from './dom.js';

// A canvas that keeps its matrix and says what a real one keeps quiet about. A browser takes a call with a number that is
// not one for no call at all: a transform is left out and the picture lands at 0,0, in the corner of the screen.
const mul = ([a, b, c, d, e, f], [A, B, C, D, E, F]) => [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f];
const START = [1, 0, 0, 1, 0, 0];
// the radii of the calls that have them: below zero they throw
const RADII = { arc: [2], arcTo: [4], ellipse: [2, 3], createRadialGradient: [2, 5] };

// `fault(text)`: what is wrong. `drawn(source, box)`: a picture, and where on the canvas it lands: { l, r, t, b }.
export function strictContext(canvas, { fault, drawn = () => {} }) {
  let m = START;
  const stack = [], own = { canvas, get depth() { return stack.length; } };
  const say = (k, a) => fault(`${String(k)}(${a.map((v) => (typeof v === 'object' && v !== null ? '…' : String(v))).join(', ')})`);
  const fits = (k, a) => {
    const bad = a.some((v) => v === undefined || (typeof v === 'number' && !Number.isFinite(v))) || (RADII[k] || []).some((i) => a[i] < 0);
    if (bad) say(k, a);
    return !bad;
  };
  const gradient = () => ({ addColorStop(at, color) { if (!(at >= 0 && at <= 1) || /NaN|undefined/.test(color)) say('addColorStop', [at, color]); } });
  const act = {
    save() { stack.push(m); },
    restore() { if (stack.length) m = stack.pop(); else fault('restore() without a save()'); },
    transform(...a) { m = mul(m, a); },
    setTransform(...a) { m = a.length === 6 ? a : START; },
    translate(x, y) { m = mul(m, [1, 0, 0, 1, x, y]); },
    scale(x, y) { m = mul(m, [x, 0, 0, y, 0, 0]); },
    rotate(r) { m = mul(m, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]); },
    createLinearGradient: gradient, createRadialGradient: gradient,
    measureText: (s) => ({ width: 10 * String(s).length }),
    getImageData: (x, y, width, height) => ({ width, height, data: new Uint8ClampedArray(4) }), // one point, whatever the size
    drawImage(source, ...a) {
      const [x, y, w, h] = a.length === 8 ? a.slice(4) : a.length === 4 ? a : [...a, source.width || source.naturalWidth, source.height || source.naturalHeight];
      const at = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([p, q]) => [m[0] * p + m[2] * q + m[4], m[1] * p + m[3] * q + m[5]]);
      const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
      drawn(source, { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) });
    },
  };
  return new Proxy(own, {
    get(t, k) {
      if (k in t || LACKS.includes(k)) return t[k];
      return (...a) => (fits(k, a) ? act[k]?.(...a) : k.startsWith('create') ? gradient() : undefined);
    },
    set(t, k, v) {
      if (v === undefined || Number.isNaN(v) || (typeof v === 'string' && /NaN|undefined/.test(v))) say(`${String(k)} =`, [v]);
      t[k] = v;
      return true;
    },
  });
}
