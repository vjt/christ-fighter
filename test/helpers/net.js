// A window that has nothing but the news of the net, for what listens to it without a page. `back()`: the device is on the net again. `close()`: the window is gone.
export function page() {
  const heard = new Map(); // who listens, once each, as in a browser
  globalThis.window = { addEventListener: (type, fn, { once = false } = {}) => { if (type === 'online') heard.set(fn, once); }, removeEventListener: (type, fn) => { heard.delete(fn); } };
  return { back() { for (const [fn, once] of [...heard]) { if (once) heard.delete(fn); fn(); } }, get listeners() { return heard.size; }, close() { delete globalThis.window; } };
}
