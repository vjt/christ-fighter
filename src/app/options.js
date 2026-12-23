// What the player chooses once and finds again, kept on the device. A button goes round the values of an option, which are yes and no if `rounds` does not say others.
// Everything starts from the first, or from what `starts` says, and what was kept and is not among them does too. `changed(name)`: called after each change.
const YES_NO = ['yes', 'no'];
export function createOptions(store, changed = () => {}, rounds = {}, starts = {}) {
  const kept = new Map(), key = (name) => `sb-${name}`, round = (name) => rounds[name] ?? YES_NO;
  const read = (name) => { let v = null; try { v = store?.getItem(key(name)); } catch { /* the first */ } return round(name).includes(v) ? v : starts[name] ?? round(name)[0]; };
  return {
    value(name) { if (!kept.has(name)) kept.set(name, read(name)); return kept.get(name); },
    get(name) { return this.value(name) !== 'no'; },
    at(name) { return round(name).indexOf(this.value(name)); }, // the place of its value in the round
    toggle(name) {
      kept.set(name, round(name)[(this.at(name) + 1) % round(name).length]);
      try { store?.setItem(key(name), kept.get(name)); } catch { /* not kept: until the page is closed */ }
      changed(name);
      return this.get(name);
    },
  };
}
