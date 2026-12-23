// What the net did not bring is asked for again: after a second, and each time after twice the wait; when the device is back on the net, at once, and from a second on again.
const FIRST = 1000; // milliseconds

// `go()`: asks for it.
export function createTries(go) {
  let wait = FIRST, timer = null;
  const now = () => { wait = FIRST; clearTimeout(timer); timer = null; go(); };
  const back = () => { if (timer !== null) now(); else wait = FIRST; }; // what is on its way may still fail for the net that was
  return {
    // It did not come. Said twice before it is asked for again, it is said once.
    failed() {
      if (timer !== null) return;
      timer = setTimeout(() => { timer = null; go(); }, wait); wait *= 2;
      globalThis.window?.addEventListener('online', back, { once: true });
    },
    now,
    // Nobody waits for it any more, or somebody has just asked for it himself.
    end() { wait = FIRST; clearTimeout(timer); timer = null; globalThis.window?.removeEventListener('online', back); },
  };
}
