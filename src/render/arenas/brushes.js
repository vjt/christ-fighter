// What the painters of the places paint with (arenas/<id>.js). `g`: the canvas of a plane, in view units.
export const gradient = (g, x0, y0, x1, y1, stops) => {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, c]) => f.addColorStop(at, c));
  return f;
};
export const glow = (g, x, y, r, stops) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, c]) => f.addColorStop(at, c));
  g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
};

// What is written in a place is on a board, in this hand: the text is of the game (data/strings.js), never of a picture.
export const FONT = 'Georgia, "Times New Roman", serif';
// The lines of what a board says: its words, as many to a line as have no more than `most` letters.
export const lines = (text, most) => text.split(' ').reduce((rows, word) => {
  if (rows.length && `${rows.at(-1)} ${word}`.length <= most) rows[rows.length - 1] += ` ${word}`; else rows.push(word);
  return rows;
}, []);

// The line of a row of hills at `x`.
export const ridge = (base, amp, seed, x) => base - amp * (0.5 + 0.3 * Math.sin(x / 97 + seed) + 0.2 * Math.sin(x / 41 + seed * 2.3));

// One piece of wood from (x, y): base colour, a rounded light across it, grain along it, a few knots.
export function wood(g, rnd, x, y, w, h, tone, along) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const [r, gr, b] = tone;
  const c = (k) => `rgb(${Math.round(r * k)}, ${Math.round(gr * k)}, ${Math.round(b * k)})`;
  g.fillStyle = along === 'y' ? gradient(g, x, 0, x + w, 0, [[0, c(0.55)], [0.35, c(1.12)], [0.7, c(0.9)], [1, c(0.45)]])
    : gradient(g, 0, y, 0, y + h, [[0, c(1.15)], [0.5, c(0.9)], [1, c(0.42)]]);
  g.fillRect(x, y, w, h);
  const long = along === 'y' ? h : w, wide = along === 'y' ? w : h;
  for (let i = 0; i < wide * 0.9; i++) {
    const p = rnd() * wide, from = rnd() * long * 0.7, len = long * (0.15 + 0.5 * rnd()), bend = (rnd() - 0.5) * 5;
    g.strokeStyle = rnd() > 0.35 ? `rgba(0, 0, 0, ${0.08 + 0.2 * rnd()})` : `rgba(255, 214, 160, ${0.03 + 0.07 * rnd()})`;
    g.lineWidth = 0.4 + rnd();
    g.beginPath();
    if (along === 'y') { g.moveTo(x + p, y + from); g.quadraticCurveTo(x + p + bend, y + from + len / 2, x + p, y + from + len); }
    else { g.moveTo(x + from, y + p); g.quadraticCurveTo(x + from + len / 2, y + p + bend, x + from + len, y + p); }
    g.stroke();
  }
  for (let i = 0; i < long / 160; i++) {
    const kx = along === 'y' ? x + w * (0.25 + 0.5 * rnd()) : x + rnd() * w, ky = along === 'y' ? y + rnd() * h : y + h * (0.3 + 0.4 * rnd());
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    g.beginPath(); g.ellipse(kx, ky, along === 'y' ? 2 : 4, along === 'y' ? 4 : 2, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

export function straw(g, rnd, x, y, n, w, h, bright = 1) {
  for (let i = 0; i < n; i++) {
    const sx = x + rnd() * w, sy = y + rnd() * h, a = (rnd() - 0.5) * 1.3, len = 6 + 16 * rnd(), v = bright * (0.55 + 0.45 * rnd());
    g.strokeStyle = `rgba(${Math.round(222 * v)}, ${Math.round(178 * v)}, ${Math.round(92 * v)}, ${0.35 + 0.5 * rnd()})`;
    g.lineWidth = 0.7 + rnd() * 0.9;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len * 0.45); g.stroke();
  }
}

// A board with words on it, round (x, y): the pale wood and the dark letters of the one on the manger. `rows`: what it says, a line each; `size`: of its letters;
// `wide`: no wider than this; `turn`: how crooked it is; `tone`: its wood, darker where the night is.
export function board(g, rnd, x, y, rows, { size = 14, wide = 104, turn = -0.05, tone = [190, 160, 112] } = {}) {
  g.save(); g.translate(x, y); g.rotate(turn);
  g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(wide, Math.max(...rows.map((row) => g.measureText(row).width)) + size), h = (rows.length * 1.1 + 0.6) * size;
  wood(g, rnd, -w / 2, -h / 2, w, h, tone, 'x');
  g.fillStyle = '#2a1608';
  rows.forEach((row, i) => g.fillText(row, 0, (i - (rows.length - 1) / 2) * 1.1 * size + 0.5, w - size / 2));
  g.restore();
}
// The string a board hangs by, from a nail over its middle.
export function hung(g, x, y, half, up) {
  g.strokeStyle = 'rgba(24, 14, 8, 0.85)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - half, y); g.lineTo(x, y - up); g.lineTo(x + half, y); g.stroke();
  g.fillStyle = '#0c0806'; g.fillRect(x - 0.8, y - up - 0.8, 1.6, 1.6);
}
