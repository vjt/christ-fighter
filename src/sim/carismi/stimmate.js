// Padre Pio's: he pays for his light with his own health, on the tick on which it leaves; who has no more to give throws a weak one, for nothing.
export default {
  formOf(state, f, { projectile: { cost } }) {
    if (!cost) return null;
    if (f.hp <= cost) return 'weak';
    f.hp -= cost; return null;
  },
};
