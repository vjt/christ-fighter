// What is said under a film, a line for each scene: a WebVTT beside it. It is read and drawn here, and not by the player: that of Safari shows it as it likes, in the middle of the picture too.
const secondsOf = (time) => time.trim().split(' ')[0].split(':').reduce((sum, part) => 60 * sum + Number(part), 0);

// [{ from, to, text }], in seconds, as they come. What is no cue (the head of the file, a note) is left out.
export function linesOf(vtt) {
  return vtt.replace(/\r/g, '').split(/\n\n+/).flatMap((block) => {
    const rows = block.split('\n'), at = rows.findIndex((r) => r.includes('-->')); if (at < 0) return [];
    const [from, to] = rows[at].split('-->').map(secondsOf); return [{ from, to, text: rows.slice(at + 1).join(' ').trim() }];
  });
}
export const lineAt = (lines, t) => lines.find(({ from, to }) => t >= from && t < to)?.text ?? '';
