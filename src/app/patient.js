// Brings the files that nobody waits for: the voices and the music, and the film at the top of the ladder. They wait for what a match waits for: if that begins while one of them is on its way it
// is given up, and goes on later from where it was, if it is wanted still. So no byte comes twice, and it does not matter how much of it was here.
// `get(url, how)`: a promise of the answer of the server. `free(begun)`: whether the line is, to begin with a file, or to go on with one that has `begun`. `may()`: whether anything is asked for at all.
// `broke()`: the net has broken one off. What is here of it stays, for who asks for it again. It may give a promise: then the file goes on by itself, once that is kept, if it is so with true.
export function createPatient({ get = (url, how) => fetch(url, how), free, may = () => true, broke = () => false }) {
  const begun = new Map(), queue = [], onWay = new Map(); // what is here of a file that was given up, who waits for the line, and what gives up a file that is on its way, with whether that is to be done
  let due = 0, closed = false; // how many files are wanted and not here
  const go = () => { for (const one of queue.splice(0)) one(); };
  async function inTime(url, wanted, how, keeps) {
    for (;;) {
      while (!closed && !free(begun.has(url))) await new Promise((r) => { queue.push(r); });
      if (closed || !may() || !wanted()) return null;
      const parts = begun.get(url) ?? [], long = () => parts.reduce((n, p) => n + p.length, 0), size = long(), stop = new AbortController(); begun.delete(url); onWay.set(stop, () => (due > 1 || !keeps) && !wanted());
      try {
        const r = await get(url, { ...how, signal: stop.signal, headers: size ? { Range: `bytes=${size}-` } : {} });
        if (r.status !== 416) { // or there was no more of it
          if (!r.ok || !r.body) return null;
          if (r.status !== 206) parts.length = 0;
          for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); }
        }
        const all = new Uint8Array(long()); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
        return all.buffer;
      } catch { begun.set(url, parts); } finally { onWay.delete(stop); }
      if (!stop.signal.aborted && !(await broke())) return null;
    }
  }
  return {
    get due() { return due; },
    // A promise of what is in the file, null if it did not come or is not wanted any more. `how`: what the browser is told of it. Without `keeps` it is given up as soon as
    // nobody wants it any more, and nothing of it stays.
    async bring(url, wanted = () => true, how = {}, keeps = true) { due += 1; try { return await inTime(url, wanted, how, keeps); } finally { due -= 1; if (!keeps) begun.delete(url); } },
    // At every frame: who waits for the line has it, once it is free for him; if it is for nobody, what is on its way is given up. What nobody wants any more, as the music of a place that he has left,
    // gives way to what is wanted now, and goes on alone if nothing is: he may come back.
    line() { const open = free(true); if (open) go(); for (const [stop, idle] of onWay) if (!open || idle()) stop.abort(); },
    // It is over: nothing more comes.
    close() { closed = true; go(); for (const stop of onWay.keys()) stop.abort(); },
  };
}
