// What a player writes to us: kept until it has arrived, and sent with nothing but what the page says is sent.
export const LIMITS = { least: 3, text: 500, nick: 24 };
const WAIT = 10_000; // ms: after that it has not gone

export function createFeedback({ can, post = (...a) => fetch(...a) }) {
  let busy = false;
  const f = {
    can, // the server that takes it is only at the address of the game
    text: '', nick: '',
    get ready() { return f.text.trim().length >= LIMITS.least; },
    // 'sent', 'many' (too many of them, later) or 'failed'; null when there is nothing to send, or one is on its way.
    async send(ctx) {
      if (busy || !f.ready) return null;
      busy = true;
      const text = f.text.trim(), nick = f.nick.trim(), stop = new AbortController(), late = setTimeout(() => stop.abort(), WAIT);
      try {
        const { status } = await post('/feedback', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal,
          body: JSON.stringify({ text, ...(nick && { nick }), ctx }),
        });
        if (status !== 204) return status === 429 ? 'many' : 'failed';
        if (f.text.trim() === text) f.text = '';
        return 'sent';
      } catch { return 'failed'; } finally { clearTimeout(late); busy = false; }
    },
  };
  return f;
}
