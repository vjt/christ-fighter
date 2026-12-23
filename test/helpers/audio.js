// A browser that writes down what it is asked to play, with a clock that the test moves: it stands still while the context is suspended, as that of a browser does.

// A number that changes in time, as an AudioParam does: `at(t)` is what it will be.
class Param {
  constructor(value = 1) { this.first = value; this.events = []; }
  get value() { return this.at(this.clock?.() ?? 0); }
  set value(v) { this.first = v; this.events = []; }
  add(e) { if (![e.v, e.t].every(Number.isFinite)) throw new TypeError(`not a number: ${JSON.stringify(e)}`); this.events.push(e); this.events.sort((a, b) => a.t - b.t); }
  setValueAtTime(v, t) { this.add({ kind: 'set', v, t }); }
  linearRampToValueAtTime(v, t) { this.add({ kind: 'line', v, t }); }
  setTargetAtTime(v, t, tau) { this.add({ kind: 'to', v, t, tau }); }
  cancelScheduledValues(t) { this.events = this.events.filter((e) => e.t < t); }
  at(t) {
    let v = this.first, since = 0, to = null; const now = (x) => (to ? to.v + (v - to.v) * Math.exp(-(x - to.t) / to.tau) : v);
    for (const e of this.events) {
      if (e.kind === 'line') { if (e.t > t) return e.t > since ? v + ((e.v - v) * (t - since)) / (e.t - since) : e.v; v = e.v; to = null; }
      else if (e.t > t) break;
      else if (e.kind === 'set') { v = e.v; to = null; } else { v = now(e.t); to = e; }
      since = e.t;
    }
    return now(t);
  }
}

// What is in the pretended file of a sound: its name, and how many frames it has.
export const fileOf = (name, frames = 48) => Uint8Array.from(new TextEncoder().encode(JSON.stringify({ name, frames })));
// `reads(frames, name)`: how many frames it finds in a file that has so many, or an error. `frames`: of each file, by name. `state`: that of the context at the beginning.
export function browser({ state = 'running', reads = (frames) => frames - 1, frames = {} } = {}) {
  let now = 0; const ending = new Set();
  // Who has been stopped has ended, once time has gone that far: it does not go on while the context is not running.
  const pass = () => { if (env.state === 'running') for (const n of ending) if (n.stopped <= now) { ending.delete(n); queueMicrotask(() => n.onended?.()); } };
  const env = { made: 0, played: [], state, asked: [], read: [], out: [], suspended: 0, resumed: 0, get now() { return now; }, set now(t) { if (env.state !== 'suspended') now = t; pass(); } };
  const param = (v) => Object.assign(new Param(v), { clock: () => env.now });
  const node = () => ({ gain: param(1), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, playbackRate: { value: 1 }, connect(to) { this.to = to; } });
  env.Audio = class {
    constructor() { env.made += 1; env.ctx = this; }
    get state() { return env.state; }
    get currentTime() { return env.now; }
    get sampleRate() { return 48000; }
    async resume() { env.resumed += 1; if (env.state === 'suspended') env.state = 'running'; pass(); }
    async suspend() { env.suspended += 1; env.state = 'suspended'; }
    createGain() { const g = node(); env.out.push(g); return g; }
    createDynamicsCompressor() { return node(); }
    createBiquadFilter() { return (env.veil = Object.assign(node(), { frequency: param(350) })); }
    createBufferSource() {
      const n = Object.assign(node(), { loop: false });
      n.start = (when, from) => env.played.push({ name: n.buffer.name, rate: n.playbackRate.value, from, at: Math.max(when, env.now), node: n });
      n.stop = (when = 0) => { n.stopped = when; ending.add(n); pass(); };
      return n;
    }
    // What it reads it takes away, as a browser does: the same bytes cannot be read twice. `env.read`: the names, in the order in which they were read.
    async decodeAudioData(data) { if (!data.byteLength) throw new TypeError('read already'); const { name, frames: many } = JSON.parse(new TextDecoder().decode(data)), n = reads(many, name); structuredClone(data, { transfer: [data] }); if (n instanceof Error) throw n; env.read.push(name); return { name, duration: (n * 1024) / 48000 }; }
  };
  env.get = async (url) => {
    // an effect that is of one fighter has his folder in its name
    const [, dir, name] = url.match(/assets\/(sfx|.+(?=\/))\/([\w/-]+)\.m4a$/); env.asked.push(name); (env.dirs ??= new Set()).add(dir); await env.slow?.(name);
    if (env.missing?.includes(name)) return { ok: false, status: 404 };
    const bytes = fileOf(name, frames[name]), left = [bytes]; return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer, body: { getReader: () => ({ read: async () => ({ done: !left.length, value: left.pop() }) }) } };
  };
  env.names = () => env.played.map((p) => p.name);
  return env;
}
export const settle = () => new Promise((r) => setImmediate(r));
