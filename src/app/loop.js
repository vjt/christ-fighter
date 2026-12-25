import { TICK_MS } from '../sim/constants.js';

// Fixed-timestep accumulator (pure). A long gap (hidden tab, locked phone) is cut to
// maxFrameMs so the game never fast-forwards. `rate()`: how fast the time of the game goes
// against that of the screen, asked at each frame. The ticks are the same, only further apart.
export function createAccumulator({ tickMs = TICK_MS, maxFrameMs = 250, rate = () => 1 } = {}) {
  let acc = 0;
  let clamped = 0;
  return {
    advance(dtMs) {
      if (dtMs > maxFrameMs) { dtMs = maxFrameMs; clamped += 1; }
      if (dtMs < 0) dtMs = 0;
      acc += dtMs * rate();
      const steps = Math.floor(acc / tickMs);
      acc -= steps * tickMs;
      return steps;
    },
    get clamped() { return clamped; },
    reset() { acc = 0; },
  };
}

// requestAnimationFrame driver. While paused it only redraws; on resume it forgets the
// pause so no time is replayed.
export function startLoop({ onTick, onFrame, acc }) {
  let last = null;
  let paused = false;
  let raf = 0;
  let stopped = false;
  function frame(now) {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    const dt = last === null ? 0 : now - last;
    last = now;
    if (!paused) {
      const n = acc.advance(dt);
      for (let i = 0; i < n && !paused; i++) onTick(); // a tick that stops the game is the last one, also in a frame as long as many: the page that it has opened is not opened again
    }
    onFrame();
  }
  raf = requestAnimationFrame(frame);
  return {
    stop() { stopped = true; cancelAnimationFrame(raf); },
    setPaused(p) {
      if (paused && !p) { acc.reset(); last = null; }
      paused = p;
    },
  };
}
