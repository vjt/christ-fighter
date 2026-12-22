// Input word: direction bits are levels, action bits are one-tick pulses.
export const IN = {
  LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8,
  LIGHT: 16, HEAVY: 32, SPECIAL: 64, SUPER: 128,
  SW_LEFT: 256, SW_RIGHT: 512, SW_UP: 1024, SW_DOWN: 2048,
  LOW_LIGHT: 4096, LOW_HEAVY: 8192, // LIGHT and HEAVY are the high ones
};
export const IN_DIRS = IN.LEFT | IN.RIGHT | IN.UP | IN.DOWN;
export const IN_ACTIONS = IN.LIGHT | IN.HEAVY | IN.SPECIAL | IN.SUPER |
  IN.SW_LEFT | IN.SW_RIGHT | IN.SW_UP | IN.SW_DOWN | IN.LOW_LIGHT | IN.LOW_HEAVY;
export const IN_SWIPES = IN.SW_LEFT | IN.SW_RIGHT | IN.SW_UP | IN.SW_DOWN;

export const TICK_HZ = 60;
export const TICK_MS = 1000 / 60;

// A swipe is recognised up to SWIPE_MS after the finger went down. On an attack button that is up to
// SWIPE_TICKS after the press of the button.
export const SWIPE_MS = 220;
export const SWIPE_TICKS = Math.floor(SWIPE_MS / TICK_MS) + 1;

// FLOOR_Y is the screen height of the floor line in view units; only the renderer uses it. APART: the farthest the two can be from each other. The stage is wider than
// that and than the picture (render/view.js): the camera follows them.
export const STAGE = { W: 1600, H: 540, FLOOR_Y: 440, WALL_L: 50, WALL_R: 1550, START_X: [650, 950], APART: 1150 };

export const RULES = {
  ROUND_TICKS: 3600, ROUNDS_TO_WIN: 2, MAX_ROUNDS: 5, INTRO_TICKS: 90, KO_TICKS: 90,
  BUFFER_TICKS: 8, SCALING: [100, 100, 80, 70, 60, 50, 40],
  METER_MAX: 1000, BREAKER_COST: 500, METER_TAKEN_PCT: 60, METER_BLOCK: 8, FLASH_TICKS: 40,
  THROW_WINDOW: 3, HOLD_TICKS: 10, LET_GO: 8, // the throw: ticks between its two buttons, how long he can still get free, how fast they part if he does
  DIZZY_PCT: 40, DIZZY_TICKS: 120, DIZZY_PRESS: 5, // dizzy: from how much of his whole health in a short time, how long, and how much sooner a pressed button ends it
  KD_VY: 9, KD_VX: 4, DOWN_TICKS: 24, GETUP_TICKS: 14,
  FINISH_BEATS: [90, 180, 270], FINISH_WINDOW: 40,
  FATALITY_TICKS: 150, FINISH_FAIL_TICKS: 60,
};
