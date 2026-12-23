// Is a touch before the last match of the ladder enough for the film after it to be heard, though nobody touches the phone any more? One touch, twenty seconds of nothing, and the film before the game
// starts by itself: the page asks who holds the phone whether he heard it, and says what the browser answered. It does with the player what src/app/film.js does (touched(), then show()), and
// meanwhile a sound is played as the game plays its own, which on an iPhone may change what a player is allowed.
// Twenty seconds, because a phone that nobody touches may lock itself after thirty; a touch counts for much less than that, unless it counts for good.
//   #seconds=<n>   how long nobody touches it (the tests wait for less)
import { urlOf } from '../src/data/url.js';

const SECONDS = Number(/seconds=(\d+)/.exec(location.hash)?.[1] ?? 20), TYPE = 'video/mp4', T = {
  title: 'Prova del film', start: 'INIZIA', again: 'RIFAI', yes: 'SÌ, SI SENTIVA', no: 'NO, ERA MUTO', copy: 'COPIA', copied: 'COPIATO',
  what: 'Alza il volume. Tocca INIZIA, poi non toccare più lo schermo: tra venti secondi parte da solo un film, a tutto schermo. Serve sapere se si sente.',
  away: 'La pagina è andata in secondo piano: così la prova non vale.',
  wait: (s) => `Non toccare lo schermo.\nIl film parte tra ${s} s`, cannot: 'Questo browser non sa mostrare il film.', lost: 'Il film non è arrivato. Riprova.', heard: 'Il film si sentiva?',
};
const main = document.getElementById('bench'), el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
const show = (...what) => main.replaceChildren(el('h1', T.title), ...what);
const button = (text, onclick, className = '') => el('button', text, { onclick, className });

// What the game does all the time: a context that a touch has started, with something in it that is played.
function sound() {
  const ctx = new AudioContext(), tone = ctx.createOscillator(), low = ctx.createGain(); low.gain.value = 0.02; tone.connect(low).connect(ctx.destination); tone.start(); ctx.resume(); return { ctx, hush: () => tone.stop() };
}
async function run() {
  const video = document.createElement('video'); video.load(); const { ctx, hush } = sound(); // both in the touch
  const now = el('p', '', { className: 'now' }), from = performance.now(); show(now);
  let away = false; const left = () => { away = true; }; document.addEventListener('visibilitychange', left);
  const file = fetch(urlOf('assets/intro.mp4')).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  for (let s = SECONDS; s > 0; s = SECONDS - Math.floor((performance.now() - from) / 1000)) { now.textContent = T.wait(s); await new Promise((r) => { setTimeout(r, 250); }); }
  hush(); document.removeEventListener('visibilitychange', left); if (away) { show(el('p', T.away), button(T.again, run)); return; }
  const data = await file; if (!data) { show(el('p', T.lost), button(T.again, run)); return; }
  Object.assign(video, { src: URL.createObjectURL(new Blob([data], { type: TYPE })) }); video.setAttribute('playsinline', ''); video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000';
  let said = 'con l’audio', best = 0; document.body.append(video); video.addEventListener('timeupdate', () => { best = Math.max(best, video.currentTime); });
  const over = new Promise((r) => { for (const e of ['ended', 'error', 'click']) video.addEventListener(e, () => r(e)); });
  try { await video.play(); } catch (e) { said = `rifiutato (${e.name}), poi senza audio`; video.muted = true; await video.play().catch((f) => { said = `rifiutato due volte (${e.name}, ${f.name})`; video.dispatchEvent(new Event('error')); }); }
  const end = await over; video.pause(); video.remove(); URL.revokeObjectURL(video.src);
  ask(`film: ${said}, volume ${video.volume}, muto ${video.muted ? 'sì' : 'no'}, visto ${best.toFixed(1)} s, fine: ${end}, suoni: ${ctx.state}, attesa ${SECONDS} s\n${navigator.userAgent}`);
}
function ask(found) {
  const answer = (text) => () => { const all = `${text}\n${found}`, copy = button(T.copy, () => navigator.clipboard.writeText(all).then(() => { copy.textContent = T.copied; }, () => { /* it can be selected by hand */ })); show(el('pre', all), copy, button(T.again, run, 'second')); };
  show(el('p', T.heard, { className: 'now' }), button(T.yes, answer('sentito: sì')), button(T.no, answer('sentito: no')));
}
if (document.createElement('video').canPlayType(`${TYPE}; codecs="avc1.64001E, mp4a.40.2"`)) show(el('p', T.what), button(T.start, run)); else show(el('p', T.cannot));
