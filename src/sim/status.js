// What goes on hurting after the blow. `every`: ticks from one loss to the next.
export const STATUS = { poison: { every: 6, damage: 1 } };

// A new dose restarts the clock, it does not add to the old one.
export function setStatus(f, { id, ticks }) { f.status[id] = ticks; }

// On the ticks the timer counts. Poison never takes the last point, and who is beaten has none.
export function tickStatus(state) {
  const { every, damage } = STATUS.poison;
  for (const f of state.fighters) {
    if (f.status.poison === 0) continue;
    if (f.hp === 0) { f.status.poison = 0; continue; }
    f.status.poison -= 1;
    if (f.status.poison % every === 0 && f.hp > 1) f.hp -= damage;
  }
}
