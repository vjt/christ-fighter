// A small fake browser: enough DOM to run the real src/main.js in node, with a clock and frames driven by hand.
const { setTimeout: later } = globalThis; // the real one, also in a test that moves the clock by hand
let instance = 0;

class Target {
  constructor() { this.l = {}; }
  addEventListener(t, fn, o) { (this.l[t] ??= []).push({ fn, once: !!(o && o.once), capture: o === true || !!o?.capture }); }
  removeEventListener(t, fn) { this.l[t] = (this.l[t] || []).filter((e) => e.fn !== fn); }
  fire(t, e = {}, phase = null) { // it does not bubble; `phase`: only those who listen on the way down (true), or up (false)
    e.type = t; e.stopPropagation ??= () => {}; e.preventDefault ??= function () { this.defaultPrevented = true; }; e.defaultPrevented = false;
    for (const x of [...(this.l[t] || [])]) { if (phase !== null && x.capture !== phase) continue; if (x.once) this.removeEventListener(t, x.fn); x.fn(e); }
    return e;
  }
}

// What a browser keeps for a page, over the map `all`: its keys are those of the object, as in a browser. `room()`: how many letters fit in it.
export function storageOf(all = new Map(), room = () => Infinity) {
  const size = () => [...all].reduce((n, [k, v]) => n + k.length + v.length, 0), own = {
    getItem: (k) => all.get(k) ?? null, removeItem: (k) => { all.delete(k); },
    setItem(k, v) { const was = all.get(k); all.set(k, String(v)); if (size() <= room()) return; if (was === undefined) all.delete(k); else all.set(k, was); throw Object.assign(new Error('no room'), { name: 'QuotaExceededError' }); },
  };
  return new Proxy({}, { get: (t, k) => own[k] ?? all.get(k), ownKeys: () => [...all.keys()], getOwnPropertyDescriptor: (t, k) => (all.has(k) ? { value: all.get(k), enumerable: true, configurable: true } : undefined) });
}

const PASS = new Set(['save', 'restore']);
export const LACKS = ['roundRect']; // what the canvas of Safari 15 has not: no test has it either
export function recorder(canvas, log) {
  const grad = () => ({ addColorStop() {} });
  const own = { canvas };
  return new Proxy(own, {
    get(t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...a) => { log && log.push([k, ...a]); return grad(); };
      if (k === 'measureText') return (s) => { log && log.push([k, s]); return { width: 10 * String(s).length }; };
      if (k === 'getImageData') return (x, y, width, height) => ({ width, height, data: new Uint8ClampedArray(4) }); // one point, whatever the size
      if (k in t || LACKS.includes(k)) return t[k];
      return (...a) => { if (log) log.push([k, ...a]); };
    },
    set(t, k, v) { t[k] = v; if (log) log.push(['=' + String(k), v]); return true; },
  });
}

export async function boot({ hash = '', w = 844, h = 390, dpr = 2, insets = { t: 0, r: 0, b: 0, l: 0 }, coarse = true, storage, build = 'dev',
  fetch: fetcher, image = () => 'load', pads = () => [], context = (canvas, log) => recorder(canvas, log),
  local = new Map(), film = '', canonical = null, release = null, offline = false, alone = {}, pointer = 'auto', audio, full = false, connection, line = 0, fonts = async () => [], asked = false } = {}) { // `pointer`: the style of it, everywhere; `offline`: the page says that one may have all of it; `alone`: { caches, workers } of the browser (test/helpers/shelf.js), if it has them; `local`: what lasts on the device, or null if it is forbidden; `asked`: the notice before everything has had no answer yet; `audio`: a class in place of AudioContext; `line`: bytes a second, as the page has found it
  const env = { now: 1000, frames: [], w, h, dpr, insets, coarse, full, log: [], reloads: 0, canvases: [], images: [], coming: new Set(), videos: [], errors: [] };
  const win = new Target(), doc = new Target();
  env.win = win; env.doc = doc; doc.baseURI = 'http://x/';
  class El extends Target {
    constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attrs = {}; this.style = { setProperty() {} }; this.hidden = false; this.textContent = ''; }
    before() {}
    contains(e) { return this === e || this.all().includes(e); }
    prepend(c) { c.parent = this; this.children = [c, ...this.children.filter((x) => x !== c)]; }
    scrollTo({ left }) { this.scrollLeft = left; }
    get classList() { return { toggle: (c, on) => { this.className = [...(this.className ?? '').split(' ').filter((x) => x && x !== c), ...(on ? [c] : [])].join(' '); } }; }
    getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; } // nothing is laid out here: what goes by where a thing is, test/browser sees
    append(...c) { const all = c.filter(Boolean); for (const x of all) x.parent = this; this.children.push(...all); }
    replaceChildren(...c) { for (const x of c) x.parent = this; this.children = c; if (doc.activeElement && !this.all().includes(doc.activeElement)) doc.activeElement = null; }
    all() { return this.children.flatMap((c) => [c, ...c.all()]); }
    querySelectorAll(sel) { const [, data] = sel.match(/^\[data-(\w+)\]$/) ?? []; return this.all().filter((e) => (data ? e.dataset[data] : sel[0] === '.' ? e.className?.split(' ').includes(sel.slice(1)) : e.tagName === sel.toUpperCase())); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    focus() { doc.activeElement = this; }
    get isConnected() { return env.ui.all().includes(this); }
    remove() { this.gone = true; }
    scrollIntoView() { env.inSight = this; }
    closest(tag) { return this.tagName === tag.toUpperCase() ? this : this.parent?.closest(tag) ?? null; }
    click() { // down to it from the top of the page, and up again, by the way that was there when it began
      const up = [], e = { target: this, stopPropagation() { this.stopped = true; } }; for (let x = this.parent; x; x = x.parent) up.push(x);
      for (const x of [...up].reverse()) x.fire('click', e, true); this.fire('click', e); for (const x of up) if (!e.stopped) x.fire('click', e, false);
    }
  }
  class Canvas extends El {
    constructor() { super('canvas'); this.width = 300; this.height = 150; env.canvases.push(this); }
    get clientWidth() { return env.w; } get clientHeight() { return env.h; }
    getContext(type) { if (type !== '2d') return null; return (this.ctx ??= context(this, this === env.game ? env.log : null)); }
    getBoundingClientRect() { return { left: 0, top: 0, width: env.w, height: env.h }; }
  }
  // `film`: '' for a browser that cannot play it, 'plays', 'refuses' (whatever it is asked), 'wants a touch' (to be heard), 'breaks', 'no blob' (it
  // plays only from an address), 'waits' (for data that never come)
  class Video extends El {
    constructor() { super('video'); this.plays = 0; this.touched = false; this.readyState = 0; this.running = false; env.videos.push(this); }
    canPlayType() { return film && 'probably'; }
    async play() {
      this.plays += 1;
      if (film === 'refuses' || (film === 'wants a touch' && !this.muted && !this.touched)) throw Object.assign(new Error('no touch'), { name: 'NotAllowedError' });
      if (film === 'waits') return new Promise(() => {});
      if (film === 'breaks' || (film === 'no blob' && this.src.startsWith('blob:'))) { queueMicrotask(() => this.fire('error')); return; }
      this.running = true; this.readyState = 4; this.fire('playing');
    }
    pause() { this.running = false; }
    load() { this.touched = true; } // it is called from a touch, or for nothing
  }
  const make = (tag) => (tag === 'canvas' ? new Canvas() : tag === 'video' ? new Video() : new El(tag));
  env.game = make('canvas'); env.ui = make('div'); env.rotate = make('div'); const probe = make('div');
  env.notice = make('section'); env.notice.append(...['ACCETTO', 'NO GRAZIE'].map((textContent) => Object.assign(make('button'), { textContent }))); env.notice.children[0].dataset.main = '1';
  const ids = { game: env.game, ui: env.ui, rotate: env.rotate, notice: env.notice, 'safe-probe': probe };
  doc.getElementById = (id) => ids[id]; doc.createElement = make; doc.visibilityState = 'visible'; doc.activeElement = null; doc.fonts = { load: fonts };
  doc.querySelector = (s) => (s.includes('sb-build') ? { content: build } : s.includes('sb-release') && release ? { content: release } : s.includes('sb-offline') && offline ? { content: 'yes' } : s.includes('canonical') && canonical ? { href: canonical } : null); doc.documentElement = make('html'); if (!asked) doc.documentElement.dataset.notice = 'yes'; doc.head = make('head'); env.wholes = 0; doc.documentElement.requestFullscreen = async () => { env.wholes += 1; };
  win.matchMedia = (q) => ({ get matches() { return q.includes('coarse') ? env.coarse : q.includes('fullscreen') ? env.full : false; } });
  Object.defineProperties(win, { innerWidth: { get: () => env.w }, innerHeight: { get: () => env.h }, devicePixelRatio: { get: () => env.dpr } });
  win.visualViewport = new Target();
  const kept = new Map();
  const store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  class Img extends El {
    constructor() { super('img'); this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; env.images.push(this); }
    set src(v) {
      this._src = v; this.emptied = false;
      const come = () => {
        if (!env.coming.delete(come)) return; // at the next frame, or before it
        const r = image(v, this);
        if (r === 'load') { this.complete = true; this.naturalWidth = this.naturalHeight = 1000; this.onload?.(); this.fire('load'); }
        else if (r === 'error') { this.complete = true; this.onerror?.(); this.fire('error'); }
      };
      env.coming.add(come); queueMicrotask(come);
    }
    get src() { return this._src; }
    removeAttribute(k) { if (k === 'src') this.emptied = true; }
    async decode() {}
  }
  const set = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  set('window', win); set('document', doc); set('Image', Img); set('screen', {});
  if (!/figures=/.test(hash)) hash += `${hash && ','}figures=painted`; // there is no graphics chip here: a test that wants to see what the game does then says `figures=3d`, which the game itself does not read
  set('location', { hash: '#' + hash, href: 'http://x/', reload() { env.reloads += 1; } });
  set('performance', { now: () => env.now, getEntriesByType: () => [{ transferSize: line, requestStart: 0, responseEnd: 1000 }] });
  set('navigator', { getGamepads: () => pads(), standalone: false, connection, ...(alone.workers && { serviceWorker: alone.workers }) }); set('caches', alone.caches); win.caches = alone.caches;
  set('matchMedia', win.matchMedia);
  set('getComputedStyle', () => ({ cursor: pointer, paddingTop: `${env.insets.t}px`, paddingRight: `${env.insets.r}px`, paddingBottom: `${env.insets.b}px`, paddingLeft: `${env.insets.l}px` }));
  set('requestAnimationFrame', (fn) => { env.frames.push(fn); return env.frames.length; });
  set('cancelAnimationFrame', () => {});
  set('AudioContext', audio); set('ResizeObserver', class { observe() {} });
  set('fetch', fetcher || (async () => ({ ok: true, text: async () => '' })));
  for (const o of [globalThis, win]) Object.defineProperty(o, 'sessionStorage', { configurable: true, get: storage || (() => store) });
  const lasts = storageOf(local);
  for (const o of [globalThis, win]) Object.defineProperty(o, 'localStorage', { configurable: true, get: storage || (() => { if (local) return lasts; throw new Error('forbidden'); }) });
  await import(`../../src/main.js?run=${++instance}`);
  env.sb = win.__sb;
  env.settle = () => new Promise((r) => setImmediate(r));
  env.dressed = async () => { for (let i = 0; !env.sb.artReady; i++) { if (i > 500) throw new Error('somebody has no coat'); await new Promise((r) => { setTimeout(r, 2); }); } }; // the second of two of the same: his coat is made a little at a time (render/dyed.js)
  // Until `fn` is so, a frame at a time, with time for what comes late: files and pictures come when the machine has them, not after a number of turns.
  env.comes = async (what, fn) => { for (let i = 0; !fn(); i++) { if (i > 500) throw new Error(`it never came: ${what}`); env.frame(); await new Promise((r) => { later(r, 2); }); } };
  env.frame = (n = 1, ms = 1000 / 60) => {
    for (let i = 0; i < n; i++) { env.now += ms; for (const come of [...env.coming]) come(); const f = env.frames.splice(0); for (const fn of f) fn(env.now); }
  };
  env.ticks = (n) => { const t = env.sb.state.tick; let guard = 0; while (env.sb.state.tick < t + n && guard++ < 10 * n + 60) env.frame(); };
  env.until = (fn, max = 20000) => { let i = 0; while (!fn()) { if (i++ > max) throw new Error('never happened'); env.frame(); } };
  // a finger: pointer events, target is the canvas unless a panel covers it
  const pt = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, timeStamp: env.now });
  env.down = (id, x, y) => { if (env.notice.gone && !env.ui.children.length && env.rotate.dataset.up !== 'yes') env.game.fire('pointerdown', pt(id, x, y)); };
  env.move = (id, x, y) => win.fire('pointermove', pt(id, x, y));
  env.up = (id, x = 0, y = 0) => win.fire('pointerup', pt(id, x, y));
  env.key = (code, repeat = false) => win.fire('keydown', { code, repeat, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code });
  env.keyup = (code) => win.fire('keyup', { code });
  // The map of the places, which comes late: a test that goes through it says so, or it would have it or not by luck. It is asked for in the first frame with the pictures.
  env.map = async (at = 'here') => { for (let i = 0; env.sb.map !== at; i++) { if (i > 500) throw new Error(`the map is '${env.sb.map}'`); env.frame(); await env.settle(); } };
  env.wearHere = async () => { for (let i = 0; !env.sb.clothes; i++) { if (i > 500) throw new Error('no clothes to choose'); env.frame(); await env.settle(); } }; // what chooses the clothes comes late too
  env.film = () => env.ui.children.find((c) => c.className === 'film');
  env.button = (t) => { const b = env.ui.querySelectorAll('button').find((e) => e.textContent === t || e.getAttribute('aria-label') === t); if (!b) throw new Error('no button ' + t); return b; };
  env.buttons = () => env.ui.querySelectorAll('button').map((e) => e.textContent || e.getAttribute('aria-label'));
  await env.sb.things; // what no match begins without is here, as for a player who has seen the title: a test goes to its fight in one breath
  await env.settle();
  return env;
}
