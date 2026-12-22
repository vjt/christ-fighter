// How far to go so that something is right. Nothing here knows what it looks for.
const GOLD = (Math.sqrt(5) - 1) / 2;

// The smallest `x` up to `most` for which `ok(x)`, if it is not right at 0. From there on it has to stay right.
export function least(most, ok) {
  if (ok(0)) return 0;
  let a = 0, b = most;
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; }
  return b;
}
// The `x` from `a` to `b` where `f` is lowest, if it goes down and then up there. `f` is never under 0: where it is 0 nothing better is looked for.
export function lowest(f, a, b, tries = 7) {
  let c = b - GOLD * (b - a), d = a + GOLD * (b - a), inC = f(c), inD = f(d);
  for (let i = 0; i < tries && inC && inD; i++) if (inC <= inD) { b = d; d = c; inD = inC; c = b - GOLD * (b - a); inC = f(c); } else { a = c; c = d; inC = inD; d = a + GOLD * (b - a); inD = f(d); }
  return inC <= inD ? c : d;
}
// The bottom of the first valley of `f` from `from` up to `to`, looked for by steps of `step`.
export function valley(f, from, to, step) {
  let x = from, now = f(x), next; if (!now) return x;
  while (x < to && (next = f(Math.min(to, x + step))) < now) { x = Math.min(to, x + step); now = next; }
  return lowest(f, Math.max(from, x - step), Math.min(to, x + step));
}
