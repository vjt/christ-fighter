const THREE = '../vendor/three', SOLID = 'figures/solid', solid = (name) => (name.startsWith('../') || ['body', 'props', 'rig', 'tail'].includes(name) ? name : `${SOLID}/${name}`);

// What a fight has and the title has not is not in the first page: it comes when the title stands, and a fight waits for the part of it that it cannot be without (renderer.js). Nor is what only some pages need.
// Each file of it, by its name from here, with those that it cannot start without and that are not in the first page either. One more is one more line.
export const LATE = {
  // the things of a fight, which no fight begins without (fight.js)
  lighting: [], blood: [], props: [], effects: ['blood', 'props', 'rig', '../data/rigs/index'], chimney: ['../sim/fighter', 'effects', 'props'], glory: ['effects'], grab: ['../data/rigs/index', 'poses', 'rig'], 'in-croce': ['../data/rigs/index', 'body', 'lighting', 'props'], rosary: [], stars: ['../data/rigs/index', 'poses', 'rig'],
  'own/poses': [], 'own/germano': ['props', 'tools'], 'own/mario': ['props', 'tools'], 'own/kit': ['props'], 'own/margherita': ['own/kit', 'props', 'tools'], 'own/padrepio': ['own/kit', 'props'], 'own/index': ['../sim/bodies', '../data/rigs/humanoid', '../data/rigs/index', '../sim/boxes', '../sim/hazards', '../sim/projectiles', 'own/germano', 'own/margherita', 'own/mario', 'own/padrepio', 'own/poses', 'props'],
  tools: ['props'], 'figures/cutout': ['../data/rigs/index', 'props'], 'skin-dummy': ['../data/rigs/index', '../sim/boxes', 'body', 'figures/cutout', 'props', 'rig', 'tools'], 'figures/shadows': ['body', 'lighting'], loose: [], 'figures/painted': ['figures/shadows', 'loose', 'skin-dummy'],
  fight: ['chimney', 'crown', 'effects', 'figures/cast', 'figures/painted', 'glory', 'grab', 'in-croce', 'motion', 'own/index', 'props', 'rosary', 'stars'],
  // the bodies: their skeletons, how they stand and move, and where they are struck. The title has a picture of the two (figures/still.js)
  '../data/rigs/poses': [], '../data/rigs/serpent-poses': [], '../data/rigs/humanoid': ['../data/rigs/poses'], '../data/rigs/serpent': ['../data/rigs/humanoid', '../data/rigs/serpent-poses'], '../data/rigs/index': ['../data/rigs/humanoid', '../data/rigs/serpent'],
  rig: [], tail: ['../data/rigs/serpent-poses'], rigs: ['rig', 'tail'], body: ['../data/rigs/index', 'rig', 'rigs'], poses: ['../data/rigs/index', 'body', 'rig', 'rigs', 'tail'], motion: ['../data/rigs/index', 'poses', 'rigs'],
  '../sim/rng': [], '../sim/boxes': [], '../sim/doubles': ['../sim/boxes', '../sim/rng'], 'figures/cast': ['../data/rigs/index', '../sim/doubles', 'body', 'poses'], crown: ['../data/rigs/index', 'poses', 'rig'],
  // what moves a match and who plays it, which no fight begins without either (main.js)
  '../sim/step': ['../sim/bodies', '../sim/combat', '../sim/doubles', '../sim/fighter', '../sim/hazards', '../sim/projectiles', '../sim/round'], '../sim/combat': ['../sim/bodies', '../sim/boxes', '../sim/doubles', '../sim/fighter', '../sim/hazards', '../sim/projectiles'],
  '../sim/round': ['../sim/bodies', '../sim/doubles', '../sim/fighter', '../sim/finish', '../sim/hazards', '../sim/projectiles'], '../sim/hazards': ['../sim/boxes'], '../sim/bodies': [], '../sim/fighter': ['../sim/boxes', '../sim/hazards'], '../sim/finish': [], '../sim/projectiles': ['../sim/boxes', '../sim/hazards'], '../ai/cpu': ['../sim/bodies', '../sim/doubles', '../sim/fighter', '../sim/hazards', '../sim/rng'],
  // and who keeps what is played, for the board
  '../app/tape': ['../sim/score', '../sim/words'], '../sim/score': [], '../sim/words': [],
  // its look, which is ornament (look.js)
  impact: [], supers: ['props'], words: [], comic: ['words'], director: ['grab', 'words'], loaves: ['effects', 'props'], arts: ['props', 'supers', 'tools'], wares: ['props', 'supers'],
  look: ['arts', 'comic', 'director', 'finishers', 'impact', 'loaves', 'supers', 'wares'],
  // the finishers that are a scene (finishers.js)
  'finisher-kit': ['../data/rigs/index', 'poses', 'rig', 'rigs', 'supers', 'words'], conversione: ['finisher-kit', 'supers'], 'fuga-egitto': ['finisher-kit', 'supers'], 'pacco-regalo': ['finisher-kit', 'lighting', 'words'], porta: ['finisher-kit', 'props', 'words'], centrifuga: ['finisher-kit'], costellazione: ['../data/rigs/index', 'finisher-kit', 'poses', 'rig', 'rigs'], penitenza: ['../data/rigs/index', 'finisher-kit', 'poses', 'rig', 'rigs'],
  'regola-arte': ['finisher-kit'], seminatore: ['finisher-kit', 'supers'], 'ultima-cena': ['finisher-kit', 'props', 'supers'],
  finishers: ['../sim/finish', 'centrifuga', 'conversione', 'costellazione', 'fuga-egitto', 'pacco-regalo', 'penitenza', 'porta', 'regola-arte', 'seminatore', 'ultima-cena'],
  // the other clothes, which who wears them asks for
  dyes: [], dyed: ['dyes'],
  // the places away from the stable (arenas/door.js), and each of them, which the door asks for when a match is made there. What draws a place is in the
  // first page, with the stable
  'arenas/door': [], 'arenas/boards': [], ...Object.fromEntries(['workshop', 'grotto', 'pole', 'golgotha', 'square'].map((id) => [`arenas/${id}`, ['arenas/boards']])), 'arenas/newsroom': [], 'arenas/school': [], 'arenas/observatory': [], 'arenas/convent': [],
  // the bodies in 3D (figures/solid.js), asked for when the page opens: no fight waits for them, but for the models that they read
  [THREE]: [], [SOLID]: ['models/index', 'scene'].map(solid),
  ...Object.fromEntries(Object.entries({
    mesh: [THREE], drape: [THREE], things: [THREE, 'props'], search: [], serpent: ['../data/rigs/serpent', '../data/rigs/serpent-poses', 'tail'], head: [THREE, 'mesh', 'search'], skirt: [THREE, 'mesh'], springs: [THREE, 'drape', 'mesh', 'skirt'],
    puppet: [THREE, '../data/rigs/humanoid', 'head', 'mesh', 'rig', 'search', 'serpent'], scene: [THREE, '../data/rigs/index', 'body', 'mesh', 'props', 'puppet', 'springs', 'things'], 'models/parts': [],
    'models/babbo': ['models/parts'], 'models/gesu': ['models/parts'], 'models/bue': ['models/parts'], 'models/asinello': ['models/parts'], 'models/giuseppe': ['models/parts'], 'models/madonna': ['models/parts'], 'models/germano': ['models/parts'], 'models/mario': ['models/parts'], 'models/margherita': ['models/parts'], 'models/padrepio': ['models/parts'],
    'models/index': ['models/babbo', 'models/gesu', 'models/bue', 'models/asinello', 'models/giuseppe', 'models/madonna', 'models/germano', 'models/mario', 'models/margherita', 'models/padrepio'],
  }).map(([name, needs]) => [solid(name), needs.map(solid)])),
  // what no page waits for (main.js): the map, the clothes, the end of the ladder, the pages that come at the press that opens them; and those who speak (audio/player.js)
  '../app/map': ['../app/flight', '../app/roads'], '../app/flight': ['../app/roads'], '../app/roads': [], '../app/wardrobe': [], '../app/feedback': [], '../app/ending': ['../app/lines', '../app/won', '../data/finals'], '../app/lines': [], '../app/won': [], '../data/finals': [],
  '../app/lessons': ['../app/course', '../data/lessons'], '../app/course': ['../data/lessons', '../sim/fighter'], '../data/lessons': [],
  '../app/board': [], '../app/offline': [],
  '../app/radio': ['../audio/radio', '../data/radio'], '../audio/radio': [], '../data/radio': [],
  '../audio/speech': ['../audio/herald', '../audio/shouts', '../data/voices'], '../audio/herald': ['../ai/cpu'], '../audio/shouts': [], '../data/voices': [],
};

// Whose home each place is: one goes there to fight him. Who is not here lives in the stable. A place where nobody lives is not on the map (app/map.js), and no match is made there.
export const HOME = { asinello: 'stable', bue: 'stable', babbo: 'pole', gesu: 'golgotha', giuseppe: 'workshop', madonna: 'grotto', germano: 'newsroom', mario: 'school', margherita: 'observatory', padrepio: 'convent' };
// Where these two fight: in the place that was `chosen` for their match, if one was (app/map.js), or else at the home of the second.
export const placeOf = (ids, chosen = null) => chosen ?? HOME[ids[1]] ?? 'stable';
const OPEN = ['sky', 'mid', 'floor', 'wall', 'front']; // the places under the open sky
// The pictures of each place (assets/arenas/<place>/), as its file names them: here too, so that they are asked for beside the code of the place, not after it.
export const PICTURES = {
  workshop: ['out', 'yard', 'floor', 'wall', 'front', 'lantern'], grotto: ['deep', 'mid', 'floor', 'wall', 'front'],
  pole: OPEN, golgotha: OPEN, square: [...OPEN, 'wash', 'stall'],
  newsroom: ['out', 'floor', 'wall', 'door', 'desk', 'front', 'spot'], school: ['view', 'van', 'floor', 'wall', 'phone', 'front', 'lamp'],
  observatory: ['sky', 'star', 'floor', 'wall', 'black', 'tux', 'ginger', 'ginger-up', 'white', 'calico', 'cream', 'tortie', 'front', 'lamp'],
  convent: ['out', 'yard', 'floor', 'bell', 'rope', 'rings', 'sweeps', 'turns', 'wall', 'front', 'lamp'],
};

// The file on its way, only to be kept by the browser until it is run: a promise that it is here. Each is asked for once, whoever wants it; one that did not come is forgotten, and may be asked for again.
// Not so by a plain `preload` in Chromium, which never asks again for one that failed (measured): that is for who does not know the other word, as Safari before 17. Who knows neither brings a file when it is run.
const kept = new Map();
function bring(name) {
  const link = globalThis.document?.createElement('link'), rel = ['modulepreload', 'preload'].find((word) => link?.relList?.supports(word)); if (!rel) return null;
  if (!kept.has(name)) {
    kept.set(name, new Promise((onload, lost) => {
      Object.assign(link, { rel, as: 'script', crossOrigin: 'anonymous', href: new URL(`./${name}.js`, import.meta.url).href, onload, onerror: () => { kept.delete(name); link.remove(); lost(new Error(`${name}.js did not come`)); } });
    })); document.head.append(link);
  }
  return kept.get(name);
}

// Asks for them. A file and all that it needs are on their way at once (`ahead`): a line that answers late is waited for once, however long the chain is. But each is run (`get`) when those that it needs have
// been: so one that does not come is the only one that fails. It is forgotten then, and who asks again asks for it and for those that waited for it, and for no other. Run all at once, a file that fails
// because another did not come is not asked for again by WebKit in that visit, only the one that did not come itself is (measured in CI).
export function createLate(get = (name) => import(`./${name}.js`), needs = LATE, ahead = bring) {
  const asked = new Map(), here = new Set();
  // A promise of the file.
  function ask(name) {
    if (!asked.has(name)) {
      const file = Promise.all([ahead(name), ...needs[name].map(ask)]).then(() => get(name));
      asked.set(name, file); file.then(() => here.add(name), () => asked.delete(name));
    }
    return asked.get(name);
  }
  const withAll = (name, into) => { if (!into.has(name)) { into.add(name); for (const need of needs[name]) withAll(need, into); } return into; };
  // Of these files and all that they need, how much is here: from 0 to 1.
  function part(names) { const all = names.reduce((into, name) => withAll(name, into), new Set()); return [...all].filter((name) => here.has(name)).length / all.size; }
  return { ask, part };
}
export const late = createLate(); // that of the page: whoever asks, a file is asked for once
