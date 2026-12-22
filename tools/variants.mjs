const all = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], of = (id) => all.filter((x) => x !== id).map((x) => `${id}-${x}`), seeds = 500;
const every = all.flatMap((a, i) => all.slice(i + 1).map((b) => `${a}-${b}`)), ai = { armor: true, close: true };
// what goes in every line: the computer goes on after a blow taken by the armor, and Giuseppe begins from farther
const base = (melee, more = () => {}) => (c) => { c.giuseppe.ai.melee = melee; more(c); };
const half = (c) => { c.bue.ai.nearSpecial = ['b', 'n']; }, roll = (n) => (c) => { c.asinello.moves.rotolata.damage = n; };
const quick = (d, l) => (c) => { const rest = 100 - l; c.madonna.ai.close = [d, [['L', l], ['K', rest * 0.5], ['KH', rest * 0.3], ['H', rest * 0.2]]]; };
export const VARIANTS = [
  { name: 'base 150', pairs: every, seeds, ai, change: base(150) },
  { name: 'base 146', pairs: of('giuseppe'), seeds, ai, change: base(146) },
  { name: 'scornata one time in two', pairs: of('bue'), seeds, ai, change: base(150, half) },
  { name: 'asinello, L1 at 4 ticks', pairs: of('asinello'), seeds, ai, change: base(150, (c) => { c.asinello.moves.L1.startup = 4; }) },
  { name: 'asinello, rotolata 55', pairs: of('asinello'), seeds, ai, change: base(150, roll(55)) },
  { name: 'madonna within 72: L 50', pairs: of('madonna'), seeds, ai, change: base(150, quick(72, 50)) },
  { name: 'madonna, near: L 35', pairs: of('madonna'), seeds, ai, change: base(150, (c) => { c.madonna.ai.near = [['K', 30], ['L', 35], ['KH', 20], ['H', 15]]; }) },
  { name: 'one in two, rotolata 55, within 72: L 50', pairs: every, seeds, ai, change: base(150, (c) => { half(c); roll(55)(c); quick(72, 50)(c); }) },
];
