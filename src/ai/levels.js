// What the pages say of the computer that plays, and of how a fighter is played: the choice of the difficulty, and the combo of a card. Who plays by it is cpu.js, which comes late.

// The parameters of each level. `punishPct`: how often he strikes who can do nothing at the end of a move. `room`: for how many ticks he gives room (roomOf), before he presses again. `wakePct`: how often he presses something, on each tick, while he is dizzy. `fooledPct`: how often he takes a double for the true one. `closesPct`: how often who has no answer to a thing thrown at him, neither a move of his own that is still in time nor a jump, goes at who throws it, and guards only when it gets to him; and how often who has a second body behind him goes away from it, at who has called it.
export const CPU_LEVELS = {
  chierichetto: { thinkEvery: 24, blockPct: 15, attackPct: 35, chainPct: 5, specialPct: 5,
                  antiAirPct: 0, superPct: 10, jumpPct: 5, finishPct: 60, punishPct: 0, throwPct: 2, techPct: 0, wakePct: 4, gloryPct: 3, fooledPct: 60, closesPct: 0, room: 120 },
  parroco:      { thinkEvery: 14, blockPct: 38, attackPct: 60, chainPct: 60, specialPct: 15,
                  antiAirPct: 30, superPct: 50, jumpPct: 8, finishPct: 80, punishPct: 10, throwPct: 15, techPct: 25, wakePct: 8, gloryPct: 10, fooledPct: 40, closesPct: 0, room: 45 },
  inquisitore:  { thinkEvery: 7, blockPct: 80, attackPct: 80, chainPct: 90, specialPct: 25,
                  antiAirPct: 70, superPct: 90, jumpPct: 10, finishPct: 97, punishPct: 60, throwPct: 35, techPct: 60, wakePct: 12, gloryPct: 20, fooledPct: 20, closesPct: 100, room: 20 },
};

// How a fighter is played, for who does not say otherwise in his `ai`. What to press is written in tokens: see
// `press` (cpu.js). `melee`: what counts as near; `antiAir`; `route`: after a hit, the next hits; `flurry`: the button of his Raffica, if he has one: he goes on with it, as often as with the route; `far` and `nearSpecial`:
// specials, one of the list; `near`: normals and how often, out of 100; `close` (nobody has it by default): { within, near }, other normals for when he is
// nearer than that; `vsProjectile` (nobody has it by default): the answer to a projectile that it gets by; 'go': none, but for a super it is as if it were not there, or, where he goes at who throws it (`closesPct`), he walks through it, or jumps over what runs along the floor if he is in time, and begins nothing else; `superWithin`: from how near he does his super; `stays`: how far he likes to be, he goes no nearer, and
// steps back from who comes `STEP_BACK` (cpu.js) nearer than that; `throws`: how much more often than others he does a special from far, times.
export const AI_DEFAULT = {
  melee: 130, antiAir: 'u', route: ['L', 'H', 'f'], far: ['n'], near: [['L', 70], ['H', 20], ['KH', 10]], nearSpecial: ['f'], superWithin: 200, stays: 0, throws: 1,
};
