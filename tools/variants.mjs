const GB = 'giuseppe-bue', AM = 'asinello-madonna', EG = 'gesu-giuseppe', all = [GB, AM, EG];
const noArmor = (c) => { for (const m of Object.values(c.giuseppe.moves)) delete m.armor; };
export const VARIANTS = [
  { name: 'as it is', pairs: all },
  { name: 'giuseppe without armor', pairs: [GB, EG], change: noArmor },
  { name: 'who hits armor goes on', pairs: [GB, EG], ai: { armor: true } },
  { name: 'the throw knows who walks back', pairs: all, ai: { walks: true } },
  { name: 'nobody jumps away from a grab', pairs: [GB, AM], ai: { nojump: true } },
  { name: 'bue never uses scornata', pairs: [GB], change: (c) => { c.bue.ai.nearSpecial = ['n']; } },
  { name: 'bue: 1000 health', pairs: [GB], change: (c) => { c.bue.stats.hp = 1000; } },
  { name: 'giuseppe: H at 9 ticks', pairs: [GB, EG], change: (c) => { c.giuseppe.moves.H.startup = 9; } },
  { name: 'giuseppe: L1 at 5 ticks', pairs: [GB, EG], change: (c) => { c.giuseppe.moves.L1.startup = 5; } },
  { name: 'madonna close: quick blows under 110', pairs: [AM], ai: { close: true }, change: (c) => { c.madonna.ai.close = [110, [['L', 100]]]; } },
  { name: 'madonna close: quick blows and coda', pairs: [AM], ai: { close: true }, change: (c) => { c.madonna.ai.close = [110, [['L', 75], ['u', 25]]]; } },
  { name: 'madonna: melee 130', pairs: [AM], change: (c) => { c.madonna.ai.melee = 130; } },
  { name: 'asinello: a guard costs him what it costs all', pairs: [AM], change: (c) => { c.asinello.carisma.id = 'none'; } },
  { name: 'asinello: no rotolata', pairs: [AM], change: (c) => { c.asinello.moves.rotolata.damage = 0; } },
  { name: 'asinello: no rotolata from afar', pairs: [AM], change: (c) => { c.asinello.ai.far = ['b']; } },
  { name: 'gesu: 1000 health', pairs: [EG], change: (c) => { c.gesu.stats.hp = 1000; } },
];
