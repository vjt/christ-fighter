// What a fight has and the title has not is not in the first page: it comes when the title stands, and a fight waits for the part of it that it cannot be without (renderer.js). Nor is what only some pages need.
// Each file of it, by its name from here, with those that it cannot start without and that are not in the first page either. One more is one more line.
export const LATE = {
  // the things of a fight, which no fight begins without (fight.js)
  lighting: [], blood: [], effects: ['blood'], chimney: ['effects'], glory: ['effects'], grab: [], 'in-croce': ['lighting'], stars: [],
  'skin-dummy': [], 'figures/shadows': ['lighting'], 'figures/painted': ['figures/shadows', 'skin-dummy'],
  fight: ['chimney', 'effects', 'figures/painted', 'glory', 'grab', 'in-croce', 'stars'],
  // its look, which is ornament (look.js)
  impact: [], supers: [], words: [], comic: ['words'], director: ['words'], loaves: ['effects'],
  look: ['comic', 'director', 'finishers', 'impact', 'loaves', 'supers'],
  // the finishers that are a scene (finishers.js)
  'finisher-kit': ['supers', 'words'], conversione: ['finisher-kit', 'supers'], 'fuga-egitto': ['finisher-kit', 'supers'], 'pacco-regalo': ['finisher-kit', 'lighting', 'words'],
  'regola-arte': ['finisher-kit'], seminatore: ['finisher-kit', 'supers'], 'ultima-cena': ['finisher-kit', 'supers'],
  finishers: ['conversione', 'fuga-egitto', 'pacco-regalo', 'regola-arte', 'seminatore', 'ultima-cena'],
  // the places away from the stable (arenas/door.js), and each of them, which the door asks for when a match is made there. What draws a place is in the
  // first page, with the stable
  'arenas/door': [], 'arenas/workshop': [], 'arenas/grotto': [], 'arenas/pole': [], 'arenas/golgotha': [],
  // what no page waits for (main.js): the map, the end of the ladder, the pages that come at the press that opens them; and those who speak (audio/player.js)
  '../app/map': [], '../app/feedback': [], '../app/ending': ['../app/lines', '../app/won', '../data/endings', '../data/finals'], '../app/lines': [], '../app/won': [], '../data/endings': [], '../data/finals': [],
  '../app/radio': ['../audio/radio', '../data/radio'], '../audio/radio': [], '../data/radio': [],
  '../audio/speech': ['../audio/herald', '../audio/shouts', '../data/voices'], '../audio/herald': [], '../audio/shouts': [], '../data/voices': [],
};

// Whose home each place is: one goes there to fight him. Who is not here lives in the stable.
export const HOME = { asinello: 'stable', bue: 'stable', babbo: 'pole', gesu: 'golgotha', giuseppe: 'workshop', madonna: 'grotto' };
// Where these two fight: in the place that was `chosen` for their match, if one was (app/map.js), or else at the home of the second.
export const placeOf = (ids, chosen = null) => chosen ?? HOME[ids[1]] ?? 'stable';
// The pictures of each place (assets/arenas/<place>/), as its file names them: here too, so that they are asked for beside the code of the place, not after it.
export const PICTURES = {
  workshop: ['out', 'yard', 'floor', 'wall', 'front', 'lantern'], grotto: ['deep', 'mid', 'floor', 'wall', 'front'],
  pole: ['sky', 'mid', 'floor', 'wall', 'front'], golgotha: ['sky', 'mid', 'floor', 'wall', 'front'],
};

// Asks for them. A file is asked for when those that it needs are here: so one that does not come is the only one that fails. It is forgotten then, and who asks again
// asks for it and for those that waited for it, and for no other. Asked all at once, a file that fails because another did not come is not asked for again by WebKit in
// that visit, only the one that did not come itself is (measured in CI).
export function createLate(get = (name) => import(`./${name}.js`), needs = LATE) {
  const asked = new Map(), here = new Set();
  // A promise of the file.
  function ask(name) {
    if (!asked.has(name)) {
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
