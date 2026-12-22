const all = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], seeds = 800, of = (id) => all.filter((x) => x !== id).map((x) => `${id}-${x}`);
const ai = { armor: true, close: true };
const base = (more = () => {}) => (c) => {
  c.giuseppe.ai.melee = 145; c.gesu.ai = { ...c.gesu.ai, melee: 134 }; c.bue.ai.nearSpecial = ['b', 'n'];
  c.madonna.ai.close = [72, [['L', 50], ['K', 25], ['KH', 15], ['H', 10]]]; more(c);
};
const far = (...list) => ({ name: `babbo, from afar ${list.join(' ')}`, pairs: of('babbo'), seeds, ai, change: base((c) => { c.babbo.ai = { ...c.babbo.ai, far: list }; }) });
export const VARIANTS = [
  far('n', 'n', 'b'), far('n', 'f', 'b'), far('n', 'n', 'f', 'b'), far('n', 'f'),
  { name: 'madonna, strisciata 64', pairs: of('madonna'), seeds, ai, change: base((c) => { c.madonna.moves.strisciata.damage = 64; }) },
];
