// L'Asinello's Carisma: a guard costs him nothing, neither health nor ground.
export default {
  onBlock(state, f, cost) { cost.chip = 0; cost.push = 0; },
};
