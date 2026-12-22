// What the player chooses once and finds again: yes or no, kept on the device. Everything starts from yes.
export function createOptions(store) {
  const on = new Map(), key = (name) => `sb-${name}`;
  const read = (name) => { try { return store?.getItem(key(name)) !== 'no'; } catch { return true; } };
  return {
    get(name) { if (!on.has(name)) on.set(name, read(name)); return on.get(name); },
    toggle(name) {
      on.set(name, !this.get(name));
      try { store?.setItem(key(name), on.get(name) ? 'yes' : 'no'); } catch { /* not kept: until the page is closed */ }
      return on.get(name);
    },
  };
}
