import { createMatch } from './match.js';
import { step } from './step.js';
import { cpuInput } from '../ai/cpu.js';

// Plays `frames` (one input word per tick for fighter 0) from `config`; a side the config gives
// to the computer is computed from the state. Returns the final state. `see(state)` is called after every step.
export function runReplay({ config, frames }, see = () => {}) {
  const state = createMatch(config);
  const cpu = state.config.cpu;
  for (const f of frames) {
    step(state, [cpu[0] ? cpuInput(state, 0) : f, cpu[1] ? cpuInput(state, 1) : 0]); see(state);
  }
  return state;
}
