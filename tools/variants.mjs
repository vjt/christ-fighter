const of = (id) => ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'].filter((x) => x !== id).map((x) => `${id}-${x}`), seeds = 500;
const every = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'].flatMap((a, i, l) => l.slice(i + 1).map((b) => `${a}-${b}`));
const armor = { armor: true };
export const VARIANTS = [
  { name: 'armor', pairs: of('giuseppe'), seeds, ai: armor },
  ...[125, 155, 170].map((melee) => ({ name: `armor, giuseppe melee ${melee}`, pairs: of('giuseppe'), seeds, ai: armor, change: (c) => { c.giuseppe.ai.melee = melee; } })),
  { name: 'armor, melee by the width of the other', pairs: every, seeds, ai: { armor: true, width: 66 } },
  ...[9, 11, 13].map((n) => ({ name: `armor, scornata at ${n} ticks`, pairs: of('bue'), seeds, ai: armor, change: (c) => { c.bue.moves.scornata.startup = n; } })),
  { name: 'armor, bue: scornata one time in two', pairs: of('bue'), seeds, ai: armor, change: (c) => { c.bue.ai.nearSpecial = ['b', 'n']; } },
  { name: 'armor, bue: scornata one time in three', pairs: of('bue'), seeds, ai: armor, change: (c) => { c.bue.ai.nearSpecial = ['b', 'n', 'n']; } },
  ...[72, 80, 90].map((d) => ({ name: `madonna within ${d}: L`, pairs: of('madonna'), seeds, ai: { close: true }, change: (c) => { c.madonna.ai.close = [d, [['L', 100]]]; } })),
  { name: 'madonna within 90: L 60, H 40', pairs: of('madonna'), seeds, ai: { close: true }, change: (c) => { c.madonna.ai.close = [90, [['L', 60], ['H', 40]]]; } },
];
