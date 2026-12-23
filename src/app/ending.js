import { ENDINGS } from '../data/finals.js';
import { urlOf } from '../data/url.js';
import { el } from './elements.js';
import { createFilm } from './film.js';
import { lineAt, linesOf } from './lines.js';
import { createPatient } from './patient.js';
import { createTries } from './tries.js';
import { keepWon } from './won.js';

// The film at the top of the Scala Santa: each fighter has his own. Only that of who climbs is asked for, from the last rung but one on, so that who loses before it pays for nothing; and as the last
// of all that comes. When he leaves the ladder it is given up. This file is not in the first page: it comes when somebody is on the ladder (main.js), and without it he is at the top at once.
const RUNGS = 2; // how many matches there are still to win when it begins to come
// What is said in it has the lowest fifth: the word that skips it goes to the top. Here and not in css/style.css, which is in the first page.
const edge = (side, rem) => `calc(${rem}rem + env(safe-area-inset-${side}, 0px))`;
const SAID = { position: 'absolute', left: edge('left', 1), right: edge('right', 1), bottom: edge('bottom', 0.5), margin: 0, color: '#fff', fontSize: 'var(--small)', fontWeight: 900, lineHeight: 1.15, textAlign: 'center', textWrap: 'balance', paintOrder: 'stroke', webkitTextStroke: '0.2em #000' };
const SKIPS = { bottom: 'auto', top: edge('top', 0.75) };

// What is said in it, a line for each scene, is in a file beside it, a thousand bytes: that one waits for nothing, and if it does not come the film is shown without.
// `game`: who climbs, and where he is. `store`: what lasts on the device, or null. `free()`: whether nothing else is on its way. `spare`, `rate`: see film.js.
export function createEnding({ game, spare, rate, free, store = null, films = ENDINGS }) {
  let film = null, patient = null, lines = null, asked = false, shown = null, last = null; // `lines`: what is said, once it is here; `shown`: { video, says } of the film that was on the screen last; `last`: the ladder that was won last
  const listen = (id) => {
    if (asked) return;
    asked = true; const mine = film;
    fetch(urlOf(`assets/endings/${id}.vtt`), { priority: 'low' }).then(async (r) => { const vtt = r.ok ? await r.text() : ''; if (film === mine) lines = linesOf(vtt); }).catch(() => { if (film === mine) asked = false; }); // it is asked for again when the film is shown again
  };
  return {
    get film() { return film; }, // null: he is not there yet, or there is none for him
    says: (id) => films[id]?.says, // of who has no film the same is said as of everybody (T.summitLine), and so it is when this file has not come
    // At every frame.
    frame() {
      const { ladder, config: { chars: [id] } } = game, near = !!ladder && ladder.at >= ladder.rungs.length - RUNGS && !!films[id]?.bytes;
      if (ladder && ladder !== last && ladder.at === ladder.rungs.length) { last = ladder; keepWon(store, id); }
      if (near && !film) {
        let go = null; const tries = createTries(() => go(true)); // the net broke it off: it goes on from there
        patient = createPatient({ free, broke: () => new Promise((r) => { go = r; tries.failed(); }) }); const { bring, close } = patient, stop = () => { close(); tries.end(); go?.(false); };
        const dress = (s, video, hint) => { const says = el('p'); Object.assign(says.style, SAID); Object.assign(hint.style, SKIPS); s.append(says); shown = { video, says }; listen(id); };
        lines = null; asked = false;
        film = createFilm({ file: `endings/${id}.mp4`, is: films[id], spare, rate, dress, bring: (url) => ({ file: bring(url, undefined, { priority: 'low' }), stop }) }); film.load();
        if (film.can && !spare) listen(id);
      } else if (!near && film) { film.leave(); film = patient = shown = null; }
      patient?.line();
      if (shown && lines) { const line = shown.video.readyState < 2 ? '' : lineAt(lines, shown.video.currentTime); if (shown.says.textContent !== line) shown.says.textContent = line; } // by the time of the film: it may wait, or begin late, and before it has a picture (2) nothing is said
    },
  };
}
