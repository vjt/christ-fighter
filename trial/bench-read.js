// What the measuring page (bench.js) reads out of the frames it has seen, and how it says it. Pure: the clock is given.

const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const gapsOf = (stamps) => stamps.slice(1).map((t, i) => t - stamps[i]);

// `stamps`: when each frame of the page began, ms. A screen shows a picture for whole periods of its own: one, or more when the next was not ready.
export const periodOf = (stamps) => middle(gapsOf(stamps));

// A fight as it ran. `stamps`: the frames of the page while it was looked at, `period`: of the screen, `work`: what the game says each picture took it, ms.
// `late`: of 100 frames, how many stayed on the screen for more than one period.
export function tally(stamps, period, work) {
  const gaps = gapsOf(stamps), n = gaps.length;
  return {
    frames: n, seconds: n ? (stamps.at(-1) - stamps[0]) / 1000 : 0, aSecond: n ? (1000 * n) / (stamps.at(-1) - stamps[0]) : null,
    late: n ? (100 * gaps.filter((g) => Math.round(g / period) > 1).length) / n : null, longest: n ? Math.max(...gaps) : null,
    middle: middle(work), worst: work.length ? Math.max(...work) : null,
  };
}

const NONE = '—', comma = (v, digits) => v.toFixed(digits).replace(/[.,]0+$/, '').replace('.', ',');
const ms = (v) => (v == null ? NONE : `${comma(v, v < 10 ? 1 : 0)} ms`), count = (v, digits = 0) => (v == null ? NONE : comma(v, digits));

// The table: what, painted, in 3D.
export const HEAD = ['', 'disegno', '3D'];
export function rowsOf({ painted = {}, solid = {} }) {
  const row = (name, say) => [name, say(painted), say(solid)];
  return [
    row('primo fotogramma', (r) => ms(r.first)), row('lavoro, il primo', (r) => ms(r.firstWork)), row('lavoro, medio', (r) => ms(r.middle)), row('lavoro, peggiore', (r) => ms(r.worst)),
    row('in ritardo su 100', (r) => count(r.late, 1)), row('il più lungo', (r) => ms(r.longest)), row('al secondo', (r) => count(r.aSecond)),
  ];
}
// Where the first picture falls: the page before the fight is still there until it is made, and the clock of the fight begins after it.
const UNDER = 'il primo fotogramma si fa sotto la pagina che aspetta, non nel combattimento';
// What is one number, or one word, and what went wrong.
export function linesOf({ screen = {}, model = {}, painted = {}, solid = {} }) {
  const size = (wh) => (wh ? `${wh[0]}×${wh[1]}` : NONE), out = [`leggere il modello: ${ms(model.read)}`, `due in piedi: ${ms(model.stand)}`, `chip: ${model.chip ?? solid.chip ?? NONE}`];
  out.push(`schermo: ${size(screen.size)} ×${screen.dpr ?? NONE}, ${screen.period ? count(1000 / screen.period) : NONE} al secondo`);
  out.push(`immagine: ${size(painted.canvas ?? solid.canvas)}${solid.sheet ? `, 3D ${size(solid.sheet)}` : ''}`);
  if (solid.first != null) out.push(UNDER);
  for (const [name, r] of [['gioco', screen], ['modello', model], ['disegno', painted], ['3D', solid]]) {
    if (r.error) out.push(`${name}: ${r.error}`);
    else if (r.cut) out.push(`${name}: misurati solo ${count(r.seconds, 1)} s`);
  }
  return out;
}
// All of it as text, to send: the columns stand under each other in letters of one width.
export function textOf(out, about = []) {
  const rows = [HEAD, ...rowsOf(out)], wide = [0, 1, 2].map((i) => Math.max(...rows.map((r) => r[i].length)));
  return [...about, ...rows.map((r) => `${r[0].padEnd(wide[0])}  ${r[1].padStart(wide[1])}  ${r[2].padStart(wide[2])}`.trimEnd()), ...linesOf(out)].join('\n');
}
