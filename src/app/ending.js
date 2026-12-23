import { SAYS } from '../data/endings.js';
import { ENDINGS } from '../data/film.js';
import { createFilm } from './film.js';
import { createPatient } from './patient.js';

// The film at the top of the Scala Santa: each fighter has his own. Only that of who climbs is asked for, from the last rung but one on, so that who loses before it pays for nothing; and as the last
// of all that comes. When he leaves the ladder it is given up. This file is not in the first page: it comes when somebody is on the ladder (main.js), and without it he is at the top at once.
const RUNGS = 2; // how many matches there are still to win when it begins to come

// `game`: who climbs, and where he is. `free()`: whether nothing else is on its way. `spare`, `rate`: see film.js.
export function createEnding({ game, spare, rate, free, films = ENDINGS }) {
  let film = null, patient = null;
  return {
    get film() { return film; }, // null: he is not there yet, or there is none for him
    says: (id) => SAYS[id],
    // At every frame.
    frame() {
      const { ladder, config: { chars: [id] } } = game, near = !!ladder && ladder.at >= ladder.rungs.length - RUNGS && !!films[id];
      if (near && !film) {
        patient = createPatient({ free }); const { bring, close } = patient;
        film = createFilm({ file: `endings/${id}.mp4`, is: films[id], spare, rate, bring: (url) => ({ file: bring(url, undefined, { priority: 'low' }), stop: close }) }); film.load();
      } else if (!near && film) { film.leave(); film = patient = null; }
      patient?.line();
    },
  };
}
