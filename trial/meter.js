// How the page runs, for each way of showing it: what the owner reads, and copies. Pure: the clock is given.
const WARM = 500, WINDOW = 5000; // ms: not counted after a change, and how far back it looks

const share = (sorted, p) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? 0;

export function createMeter() {
  let key = null, last = null, from = 0, rows = [];
  const seen = new Map();
  function summary() {
    const all = rows.reduce((s, r) => s + r.gap, 0), gaps = rows.map((r) => r.gap).sort((a, b) => a - b), work = rows.map((r) => r.work).sort((a, b) => a - b);
    return { frames: rows.length, seconds: all / 1000, fps: all ? (1000 * rows.length) / all : 0, p95: share(gaps, 0.95), work: share(work, 0.95) };
  }
  return {
    // A frame drawn at `now` in the mode `mode`, that took `work` ms of ours.
    frame(mode, now, work) {
      if (mode !== key) { key = mode; rows = []; last = null; from = now; }
      const gap = last === null ? 0 : now - last; last = now;
      if (!gap || now - from < WARM) return;
      rows.push({ gap, work, now });
      while (rows[0].now < now - WINDOW) rows.shift();
      seen.set(key, summary());
    },
    // the page was away: what passed meanwhile is not a frame
    pause() { last = null; },
    get now() { return seen.get(key) ?? summary(); },
    get all() { return [...seen]; },
  };
}
