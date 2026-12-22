const all = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], of = (id) => all.filter((x) => x !== id).map((x) => `${id}-${x}`);
const every = all.flatMap((a, i) => all.slice(i + 1).map((b) => `${a}-${b}`)), ai = { armor: true, close: true };
const set = (far) => (c) => {
  c.giuseppe.ai.melee = 145; c.gesu.ai = { ...c.gesu.ai, melee: 134 }; c.bue.ai.nearSpecial = ['b', 'n']; c.babbo.ai = { ...c.babbo.ai, far };
  c.madonna.ai.close = [72, [['L', 50], ['K', 25], ['KH', 15], ['H', 10]]];
};
export const VARIANTS = [
  { name: 'all of it, babbo from afar n n n f b', pairs: every, seeds: 1000, ai, change: set(['n', 'n', 'n', 'f', 'b']) },
  { name: 'babbo from afar n n n n f b b', pairs: of('babbo'), seeds: 1000, ai, change: set(['n', 'n', 'n', 'n', 'f', 'b', 'b']) },
];
