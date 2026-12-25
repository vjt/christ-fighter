// What a player pressed in a match, one word a tick, as a line of text: each word and for how many ticks it was the same, in base 36, `2*1e`; the times are left out when it was one.
// A hand changes little: a minute of a fight is a few hundred of these and not 3600.
const ITEM = /^([0-9a-z]{1,3})(?:\*([0-9a-z]{1,4}))?$/, SPACE = ' ';
const WORDS = 1 << 14; // sim/constants.js: the input word has fourteen bits

// Written while the match goes on.
export function createWords() {
  const done = []; let word = null, times = 0;
  const item = () => word.toString(36) + (times > 1 ? `*${times.toString(36)}` : '');
  return {
    add(next) { if (next === word && times < 36 ** 4 - 1) { times += 1; return; } if (word !== null) done.push(item()); word = next; times = 1; },
    get text() { return (word === null ? done : [...done, item()]).join(SPACE); },
  };
}

// The words again, one a tick; null if this is not such a text, or if it is of more than `most` ticks: it may come from anybody, and nothing is made of what is too long.
export function wordsOf(text, most) {
  const all = [];
  for (const one of String(text).split(SPACE)) {
    const [, word, times = '1'] = ITEM.exec(one) ?? [], n = parseInt(times, 36), w = parseInt(word, 36);
    if (!(w < WORDS) || n < 1 || all.length + n > most) return null;
    for (let i = 0; i < n; i++) all.push(w);
  }
  return all;
}
