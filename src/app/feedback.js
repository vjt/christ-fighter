import { T } from '../data/strings.js';
import { button, el } from './elements.js';

// What a player writes to us, and the page where he writes it. It is not in the first page: main.js asks for it at the press that opens it.
export const LIMITS = { least: 3, text: 500, nick: 24 };
const WAIT = 10_000; // ms: after that it has not gone
// The words of the page, which come with it. `what`: all that is kept of what he sends (`about` in main.js, server/feedback.py).
export const WORDS = {
  text: 'Cosa fa schifo? Cosa manca?',
  nick: 'Nick, se vuoi',
  what: 'Salviamo il testo, il nick, l’ora, i dati della partita e la misura dello schermo.',
  send: 'INVIA',
  sending: 'PARTE…',
  sent: 'Arrivato. Dio te ne renda merito.',
  many: 'Troppi, riprova fra un po’.',
  failed: 'Non è partito.',
};
// Its style too: it is in the page, and goes away with it.
const STYLE = `
.panel .write { display: grid; grid-template-columns: 1fr auto; gap: 0.5rem 1.25rem; width: min(100vw - 3rem - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px), 47.5rem); }
.panel .side { grid-row: span 2; display: flex; flex-direction: column; gap: 0.75rem; }
.panel textarea, .panel input {
  box-sizing: border-box; width: 100%; padding: 0.5rem 0.75rem;
  border: 0.125rem solid rgba(242, 230, 192, 0.55); border-radius: 0.75rem;
  background: rgba(242, 230, 192, 0.08); color: #f2e6c0;
  font: 500 var(--small)/1.3 var(--font); /* under 16 px an iPhone enlarges the page */
  user-select: text; -webkit-user-select: text; -webkit-touch-callout: default; touch-action: manipulation; resize: none;
}
.panel textarea { height: 26vh; }
.panel input { height: 2.75rem; }
.panel .said { min-height: 1.2em; font-weight: 900; opacity: 1; }
@media (max-height: 460px) {
  .panel.feedback { padding-top: 0.75rem; }
  .panel.feedback::before { display: none; } /* at the top, over the keyboard */
  .panel.feedback h1 { display: none; }
  .panel textarea { height: 5rem; }
}`;

// What is written is kept until it has arrived, and sent with `about()`, and with nothing that the page does not say. `gone(say)`: it has arrived, and this is to be said.
export function createFeedback({ about, gone = () => {}, post = (...a) => fetch(...a) }) {
  let busy = false;
  const f = {
    text: '', nick: '',
    get ready() { return f.text.trim().length >= LIMITS.least; },
    // 'sent', 'many' (too many of them, later) or 'failed'; null when there is nothing to send, or one is on its way.
    async send() {
      if (busy || !f.ready) return null;
      busy = true;
      const text = f.text.trim(), nick = f.nick.trim(), stop = new AbortController(), late = setTimeout(() => stop.abort(), WAIT);
      try {
        const { status } = await post('/feedback', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal,
          body: JSON.stringify({ text, ...(nick && { nick }), ctx: about() }),
        });
        if (status !== 204) return status === 429 ? 'many' : 'failed';
        if (f.text.trim() === text) f.text = '';
        return 'sent';
      } catch { return 'failed'; } finally { clearTimeout(late); busy = false; }
    },
    // On a phone the keyboard takes more than half of the screen: what is needed stands at the top.
    page(s, { open }) {
      const text = el('textarea'), nick = el('input'), said = el('p', 'said'), write = el('div', 'write'), side = el('div', 'side');
      for (const [field, key] of [[text, 'text'], [nick, 'nick']]) {
        field.value = f[key]; field.maxLength = LIMITS[key]; field.placeholder = WORDS[key];
        field.setAttribute('aria-label', WORDS[key]); field.setAttribute('autocomplete', 'off');
        field.addEventListener('input', () => { f[key] = field.value; });
        // what is typed is no command; a key that comes up is let through, it may have gone down in the fight
        field.addEventListener('keydown', (e) => { e.stopPropagation(); if (field === nick && e.key === 'Enter' && !e.isComposing) go.click(); });
      }
      const go = button(WORDS.send, async () => {
        if (!f.ready) { text.focus(); return; }
        go.focus(); go.textContent = WORDS.sending; said.textContent = ''; // the focus leaves the field, and the keyboard the screen
        const how = await f.send();
        if (how === 'sent') gone(WORDS.sent); else if (how) { go.textContent = WORDS.send; said.textContent = WORDS[how]; }
      });
      said.setAttribute('role', 'status');
      side.append(go, button(T.back, () => open(null)));
      write.append(text, side, nick);
      s.className += ' feedback'; s.append(el('style', '', STYLE), el('h1', 'compact', T.feedback), write, said, el('p', 'hint', WORDS.what));
      return go;
    },
  };
  return f;
}
