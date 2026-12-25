// How many play is counted, not who: when a match against the computer begins, and once when the page has started, an address is asked for that has nothing behind it. It says which match it is, and nothing of who plays it.
// Nobody waits for it, nobody reads what comes back, and nobody is told if it does not go. The server counts how often each address was asked for.
//   /conta/apre                                  the page has started
//   /conta/<sfida or scala>/<level>/<his saint>-<the other>      a match has begun
// `on`: only at the address of the game and from a build that was published: what is played at home, and by the tests, is not counted.
export function createCount({ on, ask = (...a) => fetch(...a) }) {
  const say = (what) => { if (on) Promise.resolve().then(() => ask(`/conta/${what}`, { method: 'GET', cache: 'no-store', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' })).catch(() => {}); };
  return {
    opened() { say('apre'); },
    // After every step: a match counts from its first tick, so not one that never begins; nor two people, nor the computer alone, nor a lesson.
    match({ tick, config: { chars, cpu } }, ladder) { if (tick === 1 && !cpu[0] && cpu[1]) say(`${ladder ? 'scala' : 'sfida'}/${cpu[1]}/${chars.join('-')}`); },
  };
}
