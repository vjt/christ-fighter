import { urlOf } from '../data/url.js';
import { T } from '../data/strings.js';

// A film that has the whole screen. There is one before the game, Babbo Natale and his wave on Gesù: it is shown once on a device, at the first touch on the
// title, and again from its button there; to who opened the page with the phone upright, each time, when he turns it. And there is one at the top of the Scala Santa (ending.js).
// The game never waits for a film: by itself it starts only when all of it is here, or, for who turns the phone and at the top, on a line that brings it faster
// than it is shown. Whatever goes wrong with it goes on to the next screen.
const TYPE = 'video/mp4', PLAYS = `${TYPE}; codecs="avc1.64001E, mp4a.40.2"`;
const fetched = (url) => { const c = new AbortController(); return { file: fetch(url, { signal: c.signal }).then((r) => (r.ok ? r.arrayBuffer() : null)), stop: () => c.abort() }; };

// `file`: in assets/. `is`: { bytes, seconds }, or null: there is none (tools/release/pack.sh). `key`: under which name the device remembers that it was seen; `store`: what lasts on the device, or null. `spare`: who holds the device wants no
// bytes that he did not ask for. `rate`: how fast the line is, bytes a second (line.js). `bring(url)`: { file, stop }, a promise of what is in it, or of null, and what gives it up.
// `dress(section, video, hint)`: puts on the screen what is shown over the film.
export function createFilm({ file, is, key = '', store = null, spare = false, rate = () => 0, bring = fetched, dress = () => {} }) {
  const url = urlOf(`assets/${file}`);
  const can = is !== null && document.createElement('video').canPlayType(PLAYS) !== '';
  let here = null, asked = false, seen = false, wanted = false, player = null, on = null; // `on`: { video, over, dumb, still, far } while it is on the screen
  let coming = null, alone = false, left = false; // the download that is going on; whether it starts by itself, and nobody has asked for it; whether he has gone on: it is not to be kept, nor asked for again
  try { seen = store?.getItem(key) === 'seen'; } catch { /* not kept: once for each page */ }

  // Refused: no sound without a touch, and then it starts without; a phone that spares its battery may refuse that too.
  // Every other failure of play() comes as an event of the video too, or is ours (hold() stopped it, another source was given).
  function play() {
    const it = on, { muted } = it.video;
    it.video.play().catch((e) => {
      if (e.name !== 'NotAllowedError' || on !== it) return;
      if (muted) it.over(); else if (!it.video.muted) { it.dumb(true); play(); }
    });
  }
  return {
    can,
    // What it weighs, for who has to ask for it: null if nothing has to come any more.
    get weight() { return can && spare && here === null ? is.bytes : null; },
    get due() { return !seen && here !== null; },
    // Whether it takes the line: it is coming, or shown while it comes.
    get busy() { return coming !== null || !!on?.far; },
    // Whether it starts for who turns the phone now: all of it is here, or all of it would be before its end. What has come of it is not counted: a player cannot take it over.
    rolls() { alone = here !== null || (can && !spare && is.bytes <= is.seconds * rate()); return alone; },
    // To be called before load(): it will be shown also to who has seen it.
    wanted() { wanted = true; },
    load() {
      if (!can || asked || left || spare || (seen && !wanted)) return;
      asked = true;
      coming = bring(url);
      coming.file.then((data) => { if (data && !left) here = URL.createObjectURL(new Blob([data], { type: TYPE })); })
        .catch(() => { /* no film today */ }).finally(() => { coming = null; });
    },
    // He has gone on: the line is for his match, and the memory too, once it is over. Its turn is gone with that: if he comes back to where it is shown it does not start by itself, and who asks for it has it from its address.
    leave() { left = true; coming?.stop(); if (here && !on) { URL.revokeObjectURL(here); here = null; } },
    // From a touch before the film: the player that will show it may be heard then, though nobody touches it. Safari wants that of each player, Chromium of the page.
    touched() { if (!can || on) return; player ??= document.createElement('video'); player.load(); },
    // The screen with the film on it, already playing. Without a touch now or before it has no sound, and the first touch gives it. `mute`: the player wants none.
    // `end(lost)`: it is over; `lost`: somebody asked for it, and it did not come.
    show({ fine, end, mute = false }) {
      const waits = !alone; alone = false; if (!here) coming?.stop(); // the line is for the player
      const s = document.createElement('section'), video = player ?? document.createElement('video'), hint = document.createElement('span'); player = null;
      const dumb = (yes) => { video.muted = yes || mute; s.dataset.mute = yes ? 'yes' : 'no'; hint.textContent = yes ? T.forSound : fine ? T.skipKey : T.skipTouch; };
      s.className = 'film'; dumb(false); video.setAttribute('playsinline', ''); video.setAttribute('disablepictureinpicture', '');
      const over = (lost) => {
        if (!on) return;
        on = null; video.pause(); end(lost === true);
      };
      video.addEventListener('playing', () => { seen = true; try { store?.setItem(key, 'seen'); } catch { /* as above */ } });
      // From memory, then from its address, then no film. A player may refuse what is in memory, or wait for it forever:
      // the WebKit of Linux does either, one time in two, and never with the address (80 of 80).
      const from = here ? [here, url] : [url];
      const next = () => {
        if (!on) return;
        if (from.length === 0) { over(waits); return; }
        on.far = from.length === 1; video.src = from.shift();
        if (!on.still) play();
      };
      video.addEventListener('ended', over); video.addEventListener('error', next);
      // Three seconds without data, and no picture yet. From memory that is a failure; from the address it is a slow line,
      // and the film waits for it, if somebody asked for it, with the word on the screen that says how to skip.
      video.addEventListener('stalled', () => { if (video.readyState < 2 && (from.length > 0 || !waits)) next(); });
      // the last event of a touch or of a click, so that nothing of it is left for the button that comes out under it
      const touched = () => { if (s.dataset.mute === 'yes') dumb(false); else over(); };
      s.addEventListener('touchend', (e) => { e.preventDefault(); touched(); }, { passive: false });
      s.addEventListener('click', touched);
      s.append(video, hint); dress(s, video, hint);
      on = { video, over, dumb, still: false, far: false }; // `still`: it waits; `far`: it is played from its address
      next();
      return s;
    },
    skip() { on?.over(); },
    // It waits while the phone is upright or the page is away.
    hold(still) { if (on && on.still !== still) { on.still = still; if (still) on.video.pause(); else play(); } },
  };
}
