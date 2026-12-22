const SECOND = 1000;

// How smooth a fight runs, for the flag `fps`: the frames of the last whole second, and over the fight their mean and the worst second. Pure: the
// clock is given. Time in which the fight stands still (a pause, a menu, a page in the background) is not counted.
export function createFps() {
  let last, from, count, frames, time, worst, now;
  const meter = {
    // another fight begins
    reset() { last = null; count = 0; frames = 0; time = 0; worst = Infinity; now = null; },
    // A frame at `t` ms.
    frame(t, running) {
      if (!running) { last = null; return; }
      if (last === null) { last = from = t; count = 0; return; }
      frames += 1; count += 1; time += t - last; last = t;
      if (t - from < SECOND) return;
      now = (SECOND * count) / (t - from); worst = Math.min(worst, now); from = t; count = 0;
    },
    // null until a second has passed
    get now() { return now === null ? null : Math.round(now); },
    get fight() { return now === null ? null : { mean: Math.round((SECOND * frames) / time), worst: Math.round(worst) }; },
  };
  meter.reset();
  return meter;
}
