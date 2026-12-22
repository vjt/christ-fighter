// The words of a fight, as in a comic. It reads the match and never touches it.
const SLAM = { from: 3, ticks: 6 }; // times its size a big word is when it comes; ticks it takes to be its own size

// `calm` says whether less motion was asked for: then a word is there at its size, at once.
export function createComic({ calm = () => false } = {}) {
  let match = null, round = 0, stop = 0; // the stop of the blow of the last K.O., and the round it ended: the state does not tell how long it was, once it is over
  return {
    note(ev, state) { if (ev.type === 'ko') { match = state; round = state.round; stop = state.hitstop + 1; } },
    // How large a big word of the screen is now, in times its size: it comes in larger. `age`: ticks since it came (hud.js). `waits`: it is the word of a K.O., which is
    // not said as long as the game stands still for the blow; 0: not yet.
    slam(state, age, waits = false) {
      if (waits && match === state && round === state.round) age -= stop;
      if (age < 0) return 0;
      return calm() || age >= SLAM.ticks ? 1 : 1 + (SLAM.from - 1) * (1 - age / SLAM.ticks) ** 2;
    },
  };
}
