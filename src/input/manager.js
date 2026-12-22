import { IN } from '../sim/constants.js';

const DIRS = IN.LEFT | IN.RIGHT | IN.UP | IN.DOWN;

// Merges every source into one input integer per tick.
export function createInputManager(sources) {
  let lastHeld = 0;
  return {
    sample(t) {
      let held = 0, pulses = 0;
      for (const s of sources) {
        const r = s.poll(t);
        held |= r.held; pulses |= r.pulses;
      }
      lastHeld = held & DIRS;
      return held | pulses;
    },
    held() { return lastHeld; },
    releaseAll() {
      for (const s of sources) s.releaseAll?.();
      lastHeld = 0;
    },
  };
}
