const all = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], of = (id) => all.filter((x) => x !== id).map((x) => `${id}-${x}`);
const ai = { armor: true, close: true };
const set = (far, giuseppe) => (c) => {
  c.giuseppe.ai.melee = giuseppe; c.gesu.ai = { ...c.gesu.ai, melee: 134 }; c.bue.ai.nearSpecial = ['b', 'n']; c.babbo.ai = { ...c.babbo.ai, far };
  c.madonna.ai.close = [72, [['L', 50], ['K', 25], ['KH', 15], ['H', 10]]];
};
export const VARIANTS = [
  { name: 'giuseppe 147', pairs: of('giuseppe'), seeds: 1000, ai, change: set(['n', 'n', 'n', 'f', 'b'], 147) },
  { name: 'giuseppe 149', pairs: of('giuseppe'), seeds: 1000, ai, change: set(['n', 'n', 'n', 'f', 'b'], 149) },
  { name: 'babbo from afar n n n n f b, giuseppe 147', pairs: of('babbo'), seeds: 1000, ai, change: set(['n', 'n', 'n', 'n', 'f', 'b'], 147) },
];
