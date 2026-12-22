import { T } from '../data/strings.js';

// The film before the game: Babbo Natale and his wave on Gesù. It is shown once on a device, at the first touch on the
// title, and again from its button there. The game never waits for it: by itself it starts only when all of it is here,
// and whatever goes wrong with it goes on to the next screen.
const FILE = 'assets/intro.mp4', TYPE = 'video/mp4', PLAYS = `${TYPE}; codecs="avc1.64001E, mp4a.40.2"`;
const KEY = 'sb-film';

// `store`: what lasts on the device, or null. `get`: a promise of the answer of the server for an address.
export function createFilm({ store, get = (url) => fetch(url) }) {
  const url = new URL(`../../${FILE}`, import.meta.url).href;
  const can = document.createElement('video').canPlayType(PLAYS) !== '';
  let here = null, asked = false, seen = false, on = null; // `on`: { video, over, still } while it is on the screen
  try { seen = store?.getItem(KEY) === 'seen'; } catch { /* not kept: once for each page */ }

  // Refused: no sound without a touch. Every other failure of play() comes as an event of the video too, or is ours
  // (hold() stopped it, another source was given).
  const play = () => on.video.play().catch((e) => { if (e.name === 'NotAllowedError') on?.over(); });
  return {
    can,
    get due() { return !seen && here !== null; },
    load() {
      if (!can || seen || asked) return;
      asked = true;
      get(url).then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((data) => { if (data) here = URL.createObjectURL(new Blob([data], { type: TYPE })); })
        .catch(() => { /* no film today */ });
    },
    // The screen with the film on it, already playing: to be called from the touch that asks for it, or it has no sound. `mute`: the player wants none.
    show({ fine, end, mute = false }) {
      const s = document.createElement('section'), video = document.createElement('video'), hint = document.createElement('span');
      s.className = 'film'; hint.textContent = fine ? T.skipKey : T.skipTouch;
      video.muted = mute; video.setAttribute('playsinline', ''); video.setAttribute('disablepictureinpicture', '');
      const over = () => {
        if (!on) return;
        on = null; video.pause();
        if (here) { URL.revokeObjectURL(here); here = null; }
        end();
      };
      video.addEventListener('playing', () => { seen = true; try { store?.setItem(KEY, 'seen'); } catch { /* as above */ } });
      // From memory, then from its address, then no film. A player may refuse what is in memory, or wait for it forever:
      // the WebKit of Linux does either, one time in two, and never with the address (80 of 80).
      const from = here ? [here, url] : [url];
      const next = () => {
        if (!on) return;
        if (from.length === 0) { over(); return; }
        video.src = from.shift();
        if (!on.still) play();
      };
      video.addEventListener('ended', over); video.addEventListener('error', next);
      // Three seconds without data, and no picture yet. From memory that is a failure; from the address it is a slow line,
      // and the film waits for it, with the word on the screen that says how to skip.
      video.addEventListener('stalled', () => { if (video.readyState < 2 && from.length > 0) next(); });
      // the last event of a touch or of a click, so that nothing of it is left for the button that comes out under it
      s.addEventListener('touchend', (e) => { e.preventDefault(); over(); }, { passive: false });
      s.addEventListener('click', over);
      s.append(video, hint);
      on = { video, over, still: false };
      next();
      return s;
    },
    skip() { on?.over(); },
    // It waits while the phone is upright or the page is away.
    hold(still) { if (on) { on.still = still; if (still) on.video.pause(); else play(); } },
  };
}
