const all = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], seeds = 500;
const every = all.flatMap((a, i) => all.slice(i + 1).map((b) => `${a}-${b}`)), ai = { armor: true, close: true };
const set = ({ babbo = 130, gesu, giuseppe = 145, l }) => (c) => {
  c.giuseppe.ai.melee = giuseppe; c.gesu.ai = { ...c.gesu.ai, melee: gesu }; c.babbo.ai = { ...c.babbo.ai, melee: babbo }; c.bue.ai.nearSpecial = ['b', 'n'];
  const rest = 100 - l; c.madonna.ai.close = [72, [['L', l], ['K', rest * 0.5], ['KH', rest * 0.3], ['H', rest * 0.2]]];
};
const line = (what) => ({ name: Object.entries(what).map((x) => x.join(' ')).join(', '), pairs: every, seeds, ai, change: set(what) });
export const VARIANTS = [{ gesu: 134, l: 50 }, { gesu: 136, l: 50 }, { gesu: 134, l: 50, babbo: 132 }, { gesu: 136, l: 60, babbo: 132 }].map(line);
