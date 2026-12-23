// With whom the Scala Santa has been won on this device: their ids, one after the other, with commas. `store`: what lasts on the device, or null.
const KEY = 'sb-won';
export const wonWith = (store) => { try { return (store?.getItem(KEY) ?? '').split(',').filter(Boolean); } catch { return []; } };
export function keepWon(store, id) { const all = wonWith(store); if (!all.includes(id)) try { store?.setItem(KEY, [...all, id].join()); } catch { /* the device keeps nothing */ } }
