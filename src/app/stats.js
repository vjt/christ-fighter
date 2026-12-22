const N = 600;

function ring() {
  const a = [];
  return { push(v) { a.push(v); if (a.length > N) a.shift(); }, values: () => a.slice() };
}

function sorted(vals) { return vals.sort((x, y) => x - y); }

function timing(vals) {
  if (!vals.length) return { avg: 0, p95: 0, max: 0 };
  const v = sorted(vals);
  const sum = v.reduce((a, b) => a + b, 0);
  return { avg: sum / v.length, p95: v[Math.ceil(0.95 * v.length) - 1], max: v[v.length - 1] };
}

function median(v) {
  const n = v.length;
  return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
}

export function createStats() {
  const step = ring(), render = ring(), frame = ring(), input = ring();
  let ticks = 0, frames = 0, clamped = 0;
  return {
    addStep: (ms) => step.push(ms),
    addRender: (ms) => render.push(ms),
    addFrame: (ms) => frame.push(ms),
    addInput: (ms) => input.push(ms),
    tick() { ticks += 1; },
    frame() { frames += 1; },
    clamp() { clamped += 1; },
    frameTimes: () => frame.values(), // in order, for the tests: the first ones are cold
    summary() {
      const iv = sorted(input.values());
      return {
        ticks, frames, clamped,
        stepMs: timing(step.values()), renderMs: timing(render.values()), frameMs: timing(frame.values()),
        inputMs: { count: iv.length, median: iv.length ? median(iv) : 0, max: iv.length ? iv[iv.length - 1] : 0 },
      };
    },
  };
}
