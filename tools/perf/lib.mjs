// What the measures have in common: to whom a sample of the profiler belongs, what a trace says, and the counters that are put in the page.

// The part of the game a file is. A sample belongs to the part of the innermost of its functions that has one: what is called from many
// places (the vector maths of Three.js, the view, the dice) goes with who called it.
const PARTS = [
  [/\/sim\//, 'simulation'], [/\/ai\//, 'computer opponent'], [/\/audio\//, 'sound'], [/\/input\//, 'input'],
  [/\/render\/stage\.js$/, 'stage'], [/\/render\/(camera|crown)\.js$/, 'camera'],
  [/\/render\/(effects|blood)\.js$/, 'effects'], [/\/render\/(hud|touch-overlay)\.js$/, 'HUD'], [/\/render\/props\.js$/, 'props'],
  [/\/solid\/springs\.js$/, 'springs'], [/\/solid\/(puppet|things)\.js$/, 'bodies 3D: pose'], [/\/figures\/solid\.js$/, 'bodies 3D: pose'],
  [/\/render\/(skin-cutout|skin-dummy|lighting|loose|tail|grab|in-croce|face)\.js$/, 'bodies 2D: drawing'], [/\/figures\/(cutout|painted|shadows)\.js$/, 'bodies 2D: drawing'],
  [/\/render\/(poses|motion|rigs|rig|body)\.js$/, 'pose of the game'], [/\/figures\/cast\.js$/, 'pose of the game'],
  [/\/render\/renderer\.js$/, 'renderer'], [/\/src\/main\.js$/, 'loop'], [/\/app\//, 'pages'], [/\/trial\//, 'trial page'],
];
function partOf({ url = '', functionName }) {
  if (/\/solid\/scene\.js$/.test(url)) return functionName === 'draw' ? 'bodies 3D: render' : functionName === 'aim' ? 'bodies 3D: render' : 'bodies 3D: pose';
  for (const [re, part] of PARTS) if (re.test(url)) return part;
  return null; // goes with the caller
}
// The calls on the canvases and the pixels they cover, by part, for a frame: `from` is what the counters in the page kept (who asked -> [calls, pixels]).
export function callsByPart(from, frames) {
  const parts = {};
  for (const [who, [calls, pixels]] of Object.entries(from)) {
    const part = who.split(' ').map((file) => partOf({ url: `/${file}` })).find(Boolean) || 'other';
    const p = parts[part] || (parts[part] = { calls: 0, pixels: 0 });
    p.calls += calls; p.pixels += pixels;
  }
  for (const p of Object.values(parts)) { p.calls = Math.round((10 * p.calls) / frames) / 10; p.pixels = Math.round(p.pixels / frames); }
  return parts;
}
const NATIVE = { '(garbage collector)': 'garbage collector', '(idle)': 'idle', '(program)': 'browser, not in a function', '(root)': 'browser, not in a function' };

// A CPU profile of the DevTools protocol, by part: ms of each, and the functions that cost most by themselves.
export function byPart(profile, { top = 12 } = {}) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map();
  for (const n of profile.nodes) { if (n.parent !== undefined) parent.set(n.id, n.parent); for (const c of n.children || []) parent.set(c, n.id); }
  const part = new Map();
  const find = (id) => {
    if (part.has(id)) return part.get(id);
    const n = nodes.get(id), { callFrame } = n;
    let p = NATIVE[callFrame.functionName] && !callFrame.url ? NATIVE[callFrame.functionName] : partOf(callFrame);
    if (!p) p = parent.has(id) ? find(parent.get(id)) : 'browser, not in a function';
    part.set(id, p); return p;
  };
  const parts = {}, self = new Map(); let all = 0;
  profile.samples.forEach((id, i) => {
    if (!nodes.has(id)) return;
    const ms = (profile.timeDeltas[i] || 0) / 1000, p = find(id), { callFrame: f } = nodes.get(id);
    parts[p] = (parts[p] || 0) + ms; all += ms;
    const key = `${f.functionName || '(anonymous)'} ${(f.url || '').split('/').slice(-2).join('/')}:${(f.lineNumber ?? -1) + 1}`; self.set(key, (self.get(key) || 0) + ms);
  });
  const round = (v) => Math.round(v * 10) / 10;
  return {
    ms: round(all), busy: round(all - (parts.idle || 0)),
    parts: Object.fromEntries(Object.entries(parts).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, round(v)])),
    top: [...self].filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => [k, round(v)]),
  };
}

// The CPU profiles that a trace holds (category disabled-by-default-v8.cpu_profiler), the one with the most samples first: a trace goes on through the
// loading of a page, which the profiler of the protocol may not.
export function profilesOf(events, pid) {
  const all = new Map();
  for (const e of events) {
    if (e.name !== 'ProfileChunk' || (pid !== undefined && e.pid !== pid)) continue;
    const p = all.get(e.id) || { nodes: [], samples: [], timeDeltas: [] }, d = e.args?.data || {};
    p.nodes.push(...(d.cpuProfile?.nodes || [])); p.samples.push(...(d.cpuProfile?.samples || [])); p.timeDeltas.push(...(d.timeDeltas || []));
    all.set(e.id, p);
  }
  return [...all.values()].sort((a, b) => b.samples.length - a.samples.length);
}

// A sampling heap profile (HeapProfiler.stopSampling), by part: bytes that were asked for, also those that are garbage already.
export function allocatedByPart(profile, { top = 12 } = {}) {
  const parts = {}, self = new Map(); let all = 0;
  const walk = (n, inherited) => {
    const f = n.callFrame, p = partOf(f) || inherited;
    if (n.selfSize) {
      parts[p] = (parts[p] || 0) + n.selfSize; all += n.selfSize;
      const key = `${f.functionName || '(anonymous)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber + 1}`; self.set(key, (self.get(key) || 0) + n.selfSize);
    }
    for (const c of n.children || []) walk(c, p);
  };
  walk(profile.head, 'browser, not in a function');
  return { bytes: all, parts: Object.fromEntries(Object.entries(parts).sort((a, b) => b[1] - a[1])), top: [...self].sort((a, b) => b[1] - a[1]).slice(0, top) };
}

// A trace: for the main thread of the page, the time of each kind of work by itself (what it calls is taken away), the longest task, and what the other threads did with pictures.
export function traceSummary(events, { from = -Infinity, to = Infinity } = {}) {
  const names = new Map(); // pid:tid -> thread name
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name);
  const xs = events.filter((e) => e.ph === 'X' && e.ts >= from && e.ts <= to);
  // the page is the renderer whose main thread ran the most script
  const script = new Map();
  for (const e of xs) if (names.get(`${e.pid}:${e.tid}`) === 'CrRendererMain' && /^(EvaluateScript|v8\.evaluateModule|FunctionCall|v8\.run)$/.test(e.name)) script.set(e.pid, (script.get(e.pid) || 0) + (e.dur || 0));
  const pid = [...script].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (pid === undefined) return { error: 'no renderer found', threads: [...new Set(names.values())] };
  const main = xs.filter((e) => e.pid === pid && names.get(`${e.pid}:${e.tid}`) === 'CrRendererMain').sort((a, b) => a.ts - b.ts || (b.dur || 0) - (a.dur || 0));
  const self = {}, stack = []; let longest = 0, busy = 0; const tasks = [];
  for (const e of main) {
    const end = e.ts + (e.dur || 0);
    while (stack.length && stack.at(-1).end <= e.ts) stack.pop();
    if (stack.length) self[stack.at(-1).name] -= Math.min(e.dur || 0, stack.at(-1).end - e.ts);
    else { busy += e.dur || 0; longest = Math.max(longest, e.dur || 0); if ((e.dur || 0) >= 50000) tasks.push(Math.round((e.dur || 0) / 1000)); }
    self[e.name] = (self[e.name] || 0) + (e.dur || 0);
    stack.push({ name: e.name, end });
  }
  const ms = (us) => Math.round(us / 100) / 10;
  const others = {};
  for (const e of xs) {
    if (!/Decode|Raster|ImageUpload|GPUTask|Compile/i.test(e.name) || (e.pid === pid && names.get(`${e.pid}:${e.tid}`) === 'CrRendererMain')) continue;
    const key = `${e.name} @ ${names.get(`${e.pid}:${e.tid}`) || 'thread'}`.replace(/\d+$/, '').replace(/\/\d+$/, ''); others[key] = (others[key] || 0) + (e.dur || 0);
  }
  const gc = main.filter((e) => /^(MinorGC|MajorGC)$/.test(e.name));
  return {
    pid, mainBusyMs: ms(busy), longestTaskMs: ms(longest), tasksOver50ms: tasks,
    self: Object.fromEntries(Object.entries(self).filter(([, v]) => v >= 500).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, v]) => [k, ms(v)])),
    decodeOnMain: ms(main.filter((e) => /Decode/.test(e.name)).reduce((s, e) => s + (e.dur || 0), 0)),
    otherThreads: Object.fromEntries(Object.entries(others).filter(([, v]) => v >= 500).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, ms(v)])),
    gc: { minor: gc.filter((e) => e.name === 'MinorGC').length, major: gc.filter((e) => e.name === 'MajorGC').length, ms: ms(gc.reduce((s, e) => s + (e.dur || 0), 0)), longestMs: ms(Math.max(0, ...gc.map((e) => e.dur || 0))),
      freed: gc.reduce((s, e) => s + Math.max(0, (e.args?.usedHeapSizeBefore || 0) - (e.args?.usedHeapSizeAfter || 0)), 0) },
    frames: Object.fromEntries(['BeginFrame', 'DrawFrame', 'BeginMainThreadFrame', 'Commit', 'Paint', 'FireAnimationFrame', 'TimerFire', 'Layout', 'UpdateLayoutTree', 'CompositeLayers', 'Layerize', 'PrePaint']
      .map((n) => [n, events.filter((e) => e.name === n && e.ts >= from && e.ts <= to && (e.pid === pid || n === 'DrawFrame' || n === 'BeginFrame')).length]).filter(([, v]) => v)),
  };
}

// Runs in the page before anything of the game: counts what the game asks of the canvases and of WebGL, frame by frame, and keeps a list of every canvas and of every sound that is decoded.
// It slows the page down: the times are measured without it.
export function counters() {
  const P = {
    raf: 0, timers: 0, calls: 0, sets: 0, area: 0, clear: 0, by: {}, areaBy: {}, from: {}, frames: [],
    gl: { draws: 0, tris: 0, uniforms: 0, programs: 0, passes: 0, uploads: 0, uploadBytes: 0, clears: 0, links: 0, shaders: 0, textures: [], renderbuffers: [], bufferBytes: 0, contexts: [] },
    canvases: [], audio: [], pictures: [],
  };
  window.__count = P;
  const where = (cv) => (cv.isConnected ? (cv.id || cv.className || 'canvas') : 'off-screen');
  const C = CanvasRenderingContext2D.prototype, transformOf = C.getTransform;
  const SIZED = { drawImage: 1, fillRect: 1, clearRect: 1 };
  // The pixels of a rectangle as they fall on the canvas: turned and moved as the context does it, and cut where the canvas ends. What is asked for beside the canvas is no
  // work, so it is not counted: counted whole, a picture that the game cut to the screen by itself looked cheaper than the same picture left whole.
  const onCanvas = (m, x, y, w, h, cv) => {
    let q = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);
    for (const [axis, edge, side] of [[0, 0, 1], [0, cv.width, -1], [1, 0, 1], [1, cv.height, -1]]) { // one side of the canvas after the other
      const kept = [];
      q.forEach((p, i) => {
        const o = q[(i + 1) % q.length], a = side * (p[axis] - edge), b = side * (o[axis] - edge);
        if (a >= 0) kept.push(p);
        if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); kept.push([p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]); }
      });
      q = kept;
    }
    let twice = 0; q.forEach((p, i) => { const o = q[(i + 1) % q.length]; twice += p[0] * o[1] - o[0] * p[1]; });
    return Math.abs(twice) / 2 || 0;
  };
  // Who asked: the files of the game in the stack, the nearest first. The part is found from them afterwards (callsByPart).
  const FILE = /\/((?:src|trial)\/[^\s:)]+\.js)/g;
  const asker = () => [...new Set(new Error().stack.match(FILE) || ['/other'])].slice(0, 4).join(' ');
  for (const name of Object.getOwnPropertyNames(C)) {
    const d = Object.getOwnPropertyDescriptor(C, name);
    if (d.set) {
      const { set } = d;
      Object.defineProperty(C, name, { ...d, set(v) { if (this.canvas.isConnected) P.sets += 1; set.call(this, v); } });
      continue;
    }
    if (typeof d.value !== 'function' || name === 'constructor' || name === 'getTransform') continue;
    const real = d.value;
    C[name] = function count(...a) {
      const cv = this.canvas, on = cv.isConnected, key = `${where(cv)} ${name}`;
      P.by[key] = (P.by[key] || 0) + 1;
      if (on) {
        P.calls += 1;
        const who = asker(), f = P.from[who] || (P.from[who] = [0, 0]);
        f[0] += 1;
        if (SIZED[name]) {
          let [x, y, w, h] = a;
          if (name === 'drawImage') { if (a.length >= 9) [, , , , , x, y, w, h] = a; else if (a.length >= 5) [, x, y, w, h] = a; else { [, x, y] = a; w = a[0].naturalWidth || a[0].width; h = a[0].naturalHeight || a[0].height; } }
          const px = onCanvas(transformOf.call(this), x, y, w, h, cv);
          if (name === 'clearRect') P.clear += px; else { P.area += px; f[1] += px; const k = where(cv); P.areaBy[k] = (P.areaBy[k] || 0) + px; }
        }
      }
      return real.apply(this, a);
    };
  }
  const G = (window.WebGL2RenderingContext || {}).prototype, g = P.gl;
  if (G) {
    const wrap = (name, note) => { const real = G[name]; if (typeof real === 'function') G[name] = function counted(...a) { note(a, this); return real.apply(this, a); }; };
    const TRIANGLES = 4;
    wrap('drawElements', (a) => { g.draws += 1; if (a[0] === TRIANGLES) g.tris += a[1] / 3; });
    wrap('drawArrays', (a) => { g.draws += 1; if (a[0] === TRIANGLES) g.tris += a[2] / 3; });
    wrap('drawElementsInstanced', (a) => { g.draws += 1; if (a[0] === TRIANGLES) g.tris += (a[1] / 3) * a[4]; });
    wrap('drawArraysInstanced', (a) => { g.draws += 1; if (a[0] === TRIANGLES) g.tris += (a[2] / 3) * a[3]; });
    wrap('useProgram', () => { g.programs += 1; });
    wrap('bindFramebuffer', () => { g.passes += 1; });
    wrap('clear', () => { g.clears += 1; });
    wrap('linkProgram', () => { g.links += 1; });
    wrap('compileShader', () => { g.shaders += 1; });
    for (const name of Object.getOwnPropertyNames(G)) if (/^uniform/.test(name)) wrap(name, () => { g.uniforms += 1; });
    wrap('texStorage2D', (a) => { g.textures.push(['storage', a[2], a[3], a[4], a[1]]); });
    wrap('texImage2D', (a) => { if (a[1] !== 0) return; const src = a.length >= 9 ? null : a[5]; g.textures.push(['image', a[2], a.length >= 9 ? a[3] : src?.width ?? 0, a.length >= 9 ? a[4] : src?.height ?? 0, 1]); });
    wrap('texSubImage2D', (a) => { g.uploads += 1; const w = a.length >= 9 ? a[4] : a[6]?.width ?? 0, h = a.length >= 9 ? a[5] : a[6]?.height ?? 0; g.uploadBytes += w * h * (a.length >= 9 && a[7] === 0x1406 ? 16 : 4); });
    wrap('renderbufferStorageMultisample', (a) => { g.renderbuffers.push([a[1], a[2], a[3], a[4]]); });
    wrap('renderbufferStorage', (a) => { g.renderbuffers.push([1, a[1], a[2], a[3]]); });
    wrap('bufferData', (a) => { g.bufferBytes += typeof a[1] === 'number' ? a[1] : a[1]?.byteLength ?? 0; });
    wrap('bufferSubData', (a) => { g.uploads += 1; g.uploadBytes += a[2]?.byteLength ?? 0; });
  }
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function got(kind, ...a) {
    const ctx = getContext.call(this, kind, ...a);
    if (ctx && !this.__seen) { this.__seen = true; P.canvases.push(new WeakRef(this)); if (/webgl/.test(kind)) g.contexts.push(new WeakRef(ctx)); }
    return ctx;
  };
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { if (!this.__seen) { this.__seen = true; P.pictures.push(new WeakRef(this)); } src.set.call(this, v); } });
  const decode = (window.BaseAudioContext || {}).prototype?.decodeAudioData;
  if (decode) window.BaseAudioContext.prototype.decodeAudioData = function decoded(...a) { const p = decode.apply(this, a); p?.then?.((b) => P.audio.push([Math.round(b.duration * 100) / 100, b.numberOfChannels, b.sampleRate, b.length * b.numberOfChannels * 4]), () => {}); return p; };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    P.raf += 1;
    const c = P.calls, s = P.sets, d = g.draws, tr = g.tris, ar = P.area, u = g.uniforms, up = g.uploadBytes;
    cb(t);
    if (P.calls > c || g.draws > d) P.frames.push([P.calls - c, P.sets - s, Math.round(P.area - ar), g.draws - d, Math.round(g.tris - tr), g.uniforms - u, g.uploadBytes - up]);
  });
  for (const name of ['setTimeout', 'setInterval']) { const real = window[name].bind(window); window[name] = (f, ...a) => real(typeof f === 'function' ? (...x) => { P.timers += 1; return f(...x); } : f, ...a); }
  // What has been counted since the last reset, and what there is now.
  P.reset = () => { Object.assign(P, { raf: 0, timers: 0, calls: 0, sets: 0, area: 0, clear: 0, by: {}, areaBy: {}, from: {}, frames: [] }); Object.assign(g, { draws: 0, tris: 0, uniforms: 0, programs: 0, passes: 0, uploads: 0, uploadBytes: 0, clears: 0 }); };
  P.report = () => {
    const col = (i) => P.frames.map((f) => f[i]), mean = (v) => (v.length ? Math.round((10 * v.reduce((x, y) => x + y, 0)) / v.length) / 10 : 0), most = (v) => (v.length ? Math.max(...v) : 0);
    const cvs = P.canvases.map((r) => r.deref()).filter(Boolean).map((c) => ({ id: where(c), w: c.width, h: c.height }));
    const ctx = g.contexts.map((r) => r.deref()).filter(Boolean).map((x) => ({
      w: x.drawingBufferWidth, h: x.drawingBufferHeight, samples: x.getParameter(x.SAMPLES), attributes: x.getContextAttributes(),
      chip: (() => { const e = x.getExtension('WEBGL_debug_renderer_info'); return e ? x.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })(),
    }));
    const screen = { w: innerWidth, h: innerHeight, dpr: devicePixelRatio };
    return {
      screen, raf: P.raf, timers: P.timers, drawn: P.frames.length,
      canvas: { calls: mean(col(0)), mostCalls: most(col(0)), settings: mean(col(1)), pixels: mean(col(2)), screens: Math.round((100 * mean(col(2))) / (cvs.find((c) => c.id === 'game')?.w * cvs.find((c) => c.id === 'game')?.h || 1)) / 100,
        by: Object.fromEntries(Object.entries(P.by).sort((a, b) => b[1] - a[1]).slice(0, 40)), areaBy: P.areaBy, from: P.from },
      webgl: { draws: mean(col(3)), triangles: mean(col(4)), mostTriangles: most(col(4)), uniforms: mean(col(5)), uploadBytes: mean(col(6)), programs: g.programs, passes: g.passes, links: g.links, shaders: g.shaders,
        textures: g.textures, renderbuffers: g.renderbuffers, bufferBytes: g.bufferBytes, contexts: ctx },
      canvases: cvs, audio: P.audio,
      pictures: P.pictures.map((r) => r.deref()).filter((i) => i?.naturalWidth).map((i) => [i.src.split('/').at(-1), i.naturalWidth, i.naturalHeight]),
    };
  };
}
