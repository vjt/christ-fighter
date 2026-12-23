// What a fight has and the title has not is not in the first page: it comes when the title stands, and a fight waits for the part of it that it cannot be without (renderer.js).
// Each file of it, by its name from here, with those that it cannot start without and that are not in the first page either. One more is one more line.
export const LATE = {
  // the things of a fight, which no fight begins without (fight.js)
  blood: [], effects: ['blood'], chimney: ['effects'], glory: ['effects'], grab: [], 'in-croce': [], stars: [],
  fight: ['chimney', 'effects', 'glory', 'grab', 'in-croce', 'stars'],
  // its look, which is ornament (look.js)
  impact: [], supers: [], words: [], comic: ['words'], director: ['words'], loaves: ['effects'],
  look: ['comic', 'director', 'finishers', 'impact', 'loaves', 'supers'],
  // the finishers that are a scene (finishers.js)
  'finisher-kit': ['supers', 'words'], conversione: ['finisher-kit', 'supers'], 'fuga-egitto': ['finisher-kit', 'supers'], 'pacco-regalo': ['finisher-kit', 'words'],
  'regola-arte': ['finisher-kit'], seminatore: ['finisher-kit', 'supers'], 'ultima-cena': ['finisher-kit', 'supers'],
  finishers: ['conversione', 'fuga-egitto', 'pacco-regalo', 'regola-arte', 'seminatore', 'ultima-cena'],
  // the places away from the stable (arenas/door.js), and each of them, which the door asks for when a match is made there
  'arenas/brushes': [], 'arenas/stage': ['arenas/brushes'], 'arenas/door': ['arenas/stage'],
  'arenas/workshop': ['arenas/brushes', 'arenas/stage'], 'arenas/grotto': ['arenas/brushes', 'arenas/stage'], 'arenas/pole': ['arenas/brushes', 'arenas/stage'], 'arenas/golgotha': ['arenas/brushes', 'arenas/stage'],
};

// Whose home each place is: one goes there to fight him. Who is not here lives in the stable.
export const HOME = { asinello: 'stable', bue: 'stable', babbo: 'pole', gesu: 'golgotha', giuseppe: 'workshop', madonna: 'grotto' };
// The pictures of each place (assets/arenas/<place>/), as its file names them: here too, so that they are asked for beside the code of the place, not after it.
export const PICTURES = {
  workshop: ['out', 'yard', 'floor', 'wall', 'front', 'lantern'], grotto: ['deep', 'mid', 'floor', 'wall', 'front'],
  pole: ['sky', 'mid', 'floor', 'wall', 'front'], golgotha: ['sky', 'mid', 'floor', 'wall', 'front'],
};

// The bytes of a file before its turn: the browser fetches it and reads it, does not start it, and the import that comes in its turn finds it there
// (modulepreload: Chromium 66, Firefox 115, Safari 17). A browser that does not know it does nothing here.
export function ahead(name) {
  const link = document.createElement('link'); if (!link.relList.supports('modulepreload')) return;
  link.rel = 'modulepreload'; link.href = new URL(`./${name}.js`, import.meta.url).href; link.onload = link.onerror = () => link.remove(); document.head.append(link);
}

// Asks for them. A file is asked for when those that it needs are here: so one that does not come is the only one that fails. It is forgotten then, and who asks again
// asks for it and for those that waited for it, and for no other. Asked all at once, a file that fails because another did not come is not asked for again by WebKit in
// that visit, only the one that did not come itself is (measured in CI).
// `bring(name)`: called for a file that must wait for others, when it is asked for: with `ahead` its bytes come meanwhile, so a chain is one trip on the line and
// not one for each of its levels, and it is still started in its order.
export function createLate(get = (name) => import(`./${name}.js`), needs = LATE, bring = () => {}) {
  const asked = new Map(), here = new Set();
  // A promise of the file.
  function ask(name) {
    if (!asked.has(name)) {
      if (needs[name].some((need) => !here.has(need))) bring(name);
      const file = Promise.all(needs[name].map(ask)).then(() => get(name));
      asked.set(name, file); file.then(() => here.add(name), () => asked.delete(name));
    }
    return asked.get(name);
  }
  const withAll = (name, into) => { if (!into.has(name)) { into.add(name); for (const need of needs[name]) withAll(need, into); } return into; };
  // Of these files and all that they need, how much is here: from 0 to 1.
  function part(names) { const all = names.reduce((into, name) => withAll(name, into), new Set()); return [...all].filter((name) => here.has(name)).length / all.size; }
  return { ask, part };
}
