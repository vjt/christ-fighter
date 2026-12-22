const all = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], of = (id) => all.filter((x) => x !== id).map((x) => `${id}-${x}`), seeds = 500;
const every = all.flatMap((a, i) => all.slice(i + 1).map((b) => `${a}-${b}`)), ai = { armor: true, close: true };
// what goes in every line: the computer goes on after a blow taken by the armor, Giuseppe begins from farther, and the ox throws half as often
const base = (more = () => {}) => (c) => { c.giuseppe.ai.melee = 147; c.bue.ai.nearSpecial = ['b', 'n']; more(c); };
const quick = (d, l) => (c) => { const rest = 100 - l; c.madonna.ai.close = [d, [['L', l], ['K', rest * 0.5], ['KH', rest * 0.3], ['H', rest * 0.2]]]; };
export const VARIANTS = [
  { name: 'base', pairs: every, seeds, ai, change: base() },
  { name: 'madonna melee 195', pairs: of('madonna'), seeds, ai, change: base((c) => { c.madonna.ai.melee = 195; }) },
  { name: 'madonna melee 170', pairs: of('madonna'), seeds, ai, change: base((c) => { c.madonna.ai.melee = 170; }) },
  { name: 'madonna, 15 from body to body: L 60', pairs: of('madonna'), seeds, ai, change: base(quick(15, 60)) },
  { name: 'madonna, the same, strisciata 60', pairs: of('madonna'), seeds, ai, change: base((c) => { quick(15, 60)(c); c.madonna.moves.strisciata.damage = 60; }) },
  { name: 'madonna, strisciata 60', pairs: of('madonna'), seeds, ai, change: base((c) => { c.madonna.moves.strisciata.damage = 60; }) },
  { name: 'babbo melee 135', pairs: of('babbo'), seeds, ai, change: base((c) => { c.babbo.ai = { ...c.babbo.ai, melee: 135 }; }) },
  { name: 'asinello, H at 8 ticks', pairs: of('asinello'), seeds, ai, change: base((c) => { c.asinello.moves.H.startup = 8; }) },
];
