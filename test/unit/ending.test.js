import test from 'node:test';
import assert from 'node:assert/strict';
import { ENDINGS } from '../../src/data/finals.js';
import { ROSTER_ORDER, ladderOf } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { lineAt, linesOf } from '../../src/app/lines.js';
import { wonWith } from '../../src/app/won.js';
import { browser } from '../helpers/audio.js';
import { boot } from '../helpers/dom.js';
import { createEnding } from '../../src/app/ending.js'; // it comes late to the page: read already, it comes there without a wait

// The film at the top of the Scala Santa: whose it is, when it is asked for, and that the top is there with it and without it.
const FILM = ENDINGS.babbo, LAST = ladderOf('babbo').length - 1;
// The page of who has seen the film before the game; `answer(o)`: what the server gives for the film of the end.
const page = async (film, { answer, sounds, said = async () => ({ ok: false, status: 404 }), ...opts } = {}) => {
  const asked = [], heard = [], fetch = async (url, o) => {
    if (String(url).endsWith('.vtt')) { heard.push(String(url).replace(/^.*\/assets\//, '')); return said(heard.length); }
    if (!String(url).endsWith('.mp4')) return sounds && /\.m4a$/.test(url) ? sounds(o) : { ok: true, text: async () => '' };
    asked.push({ url: String(url).replace(/^.*\/assets\//, ''), ...o }); if (answer) return answer(o);
    let more = true; return { ok: true, status: 200, body: { getReader: () => ({ read: async () => (more ? (more = false, { done: false, value: new Uint8Array(8) }) : { done: true }) }) } };
  };
  const e = await boot({ hash: 'seed=1,cpu=off,touch', film, fetch, local: new Map([['sb-film', 'seen'], ...(opts.kept ?? [])]), ...opts }); Object.assign(e, { asked, heard });
  await e.map(); e.win.fire('pointerdown', { pointerId: 9, clientX: 0, clientY: 0 }); e.win.fire('pointerup', { pointerId: 9, clientX: 0, clientY: 0 }); // the touch that opens the sound: what is read before it waits for it
  e.button('TOCCA PER INIZIARE').click(); return e;
};
const calm = async (e) => { for (let i = 0; i < 4; i++) { e.frame(2); await e.settle(); } };
const last = (e) => e.videos[e.videos.length - 1];
// The film is asked for, and not given up since: that waits for the pictures of the match, which the machine reads in its own time. Then what the server has given for it is here.
const coming = async (e) => { await e.comes('the film of the end is asked for', () => e.asked.length && !e.asked.at(-1).signal.aborted); await e.settle(); };
const won = async (e, winner = 0) => { e.until(() => e.sb.screen === 'fight'); await calm(e); Object.assign(e.sb.state, { phase: 'matchEnd', phaseTicks: 119, result: { winner } }); e.until(() => e.sb.screen !== 'fight'); };
const begins = async (e) => { e.button('AVANTI').click(); e.button('BOTTE!').click(); await calm(e); };
// Up to the last rung, which is still to be won, with the film on its way or here; `film`: false where none is to come.
const climb = async (e, film = true) => { e.button('SCALA SANTA').click(); for (let i = 0; i < LAST; i++) { await begins(e); await won(e); } assert.equal(e.sb.game.ladder.at, LAST); await begins(e); if (film) await coming(e); return e; };
const top = async (e, film) => { await climb(e, film); await won(e); return e; };
const LINES = 'WEBVTT\n\nNOTE of nobody\n\n00:00.000 --> 00:02.000\nuno\n\n2\n00:02.000 --> 00:04.500 line:90%\ndue\ne mezzo\n', given = async () => ({ ok: true, text: async () => LINES });
const line = (e) => e.film().children.find((x) => x.tagName === 'P').textContent, at = (e, t) => { last(e).currentTime = t; e.frame(); return line(e); };
// It never comes: at the beginning of a match it is given up, and asked for again after it.
const never = ({ signal }) => new Promise((r, no) => { signal?.addEventListener('abort', () => no(new DOMException('', 'AbortError'))); });
const sees = (e) => (e.sb.screen === 'ending' ? e.film() && 'the film' : e.sb.screen);
const FINALE = T.ending, heavy = `${FINALE} (${(FILM.bytes / 1e6).toFixed(1).replace('.', ',')} MB)`;

test('there is something to say of each of them, and there may be no film yet: then nothing is asked for, there is no button for it, and at the top is his sentence', async () => {
  assert.deepEqual(Object.keys(ENDINGS), ROSTER_ORDER); assert.ok(Object.values(ENDINGS).every(({ says }) => says)); ENDINGS.babbo = { says: 'La sua frase.' };
  try { const e = await top(await page('plays'), false); await calm(e); assert.deepEqual([e.asked, e.heard, sees(e), e.buttons()], [[], [], 'summit', [T.changeSaint]]); assert.ok(e.ui.all().some((x) => x.textContent === 'La sua frase.')); } finally { ENDINGS.babbo = FILM; }
});
test('it is his who climbs, and it is asked for once, from the last rung but one on', async () => {
  const e = await page('plays'); e.button('SCALA SANTA').click();
  for (let i = 0; i < LAST - 1; i++) { await begins(e); assert.deepEqual(e.asked, [], `rung ${i + 1}`); await won(e); }
  await coming(e); assert.deepEqual(e.asked.map((a) => a.url), ['endings/babbo.mp4']); assert.equal(e.asked[0].priority, 'low');
  await begins(e); await won(e); await begins(e); await won(e); await calm(e); assert.equal(e.asked.length, 1); assert.equal(sees(e), 'the film');
});
test('it is the last on the line: nothing of it comes while the voices or the music of the match are on their way', async () => {
  let come; const held = new Promise((r) => { come = r; }), e = await climb(await page('plays', { audio: browser().Audio, sounds: async () => { await held; return { ok: false, status: 404 }; } }), false); assert.deepEqual(e.asked, []);
  come(); await coming(e); assert.equal(e.asked.length, 1);
});
test('at the top it is shown by itself, from memory and with its sound; a touch skips it and presses nothing; from there he may see it again', async () => {
  const e = await top(await page('wants a touch')), video = last(e); await e.settle();
  assert.equal(sees(e), 'the film'); assert.match(video.src, /^blob:/); assert.deepEqual([video.running, video.muted, e.film().dataset.mute], [true, false, 'no'], 'the press before the match counts'); assert.deepEqual(e.buttons(), []);
  assert.equal(e.film().fire('touchend').defaultPrevented, true); assert.equal(sees(e), 'summit'); assert.equal(video.running, false); assert.deepEqual(e.buttons(), [FINALE, T.changeSaint]);
  for (let i = 0; i < 2; i++) { await calm(e); e.button(FINALE).click(); assert.equal(sees(e), 'the film'); assert.match(last(e).src, /^blob:/); last(e).fire('ended'); assert.equal(sees(e), 'summit'); }
  assert.equal(e.asked.length, 1); e.button(T.changeSaint).click(); assert.equal(e.sb.screen, 'select');
});
test('any key that writes something skips it, but not one that was held since the match', async () => {
  const e = await top(await page('plays')); for (const other of ['Tab', 'ShiftLeft', 'AudioVolumeUp', 'ArrowDown']) { e.key(other); assert.equal(sees(e), 'the film', other); } e.key('KeyA', true); assert.equal(sees(e), 'the film'); e.key('KeyA'); assert.equal(sees(e), 'summit');
});
test('it waits while the phone is upright, or the page away', async () => {
  const e = await top(await page('plays')), video = last(e); Object.assign(e, { w: 390, h: 844 }); e.win.fire('resize'); assert.equal(video.running, false); Object.assign(e, { w: 844, h: 390 }); e.win.fire('resize'); assert.equal(video.running, true);
  e.doc.visibilityState = 'hidden'; e.doc.fire('visibilitychange'); assert.equal(video.running, false); e.doc.visibilityState = 'visible'; e.doc.fire('visibilitychange'); assert.equal(video.running, true); assert.equal(sees(e), 'the film');
});
test('who wants no sound sees it without', async () => { const e = await top(await page('plays', { kept: [['sb-sound', 'no']] })); assert.deepEqual([sees(e), last(e).muted], ['the film', true]); });
test('not all here at the top: from its address if the line brings it faster than it is shown, and its download stops; else the top at once, and the button asks for it', async () => {
  const rate = FILM.bytes / FILM.seconds;
  for (const [line, shown] of [[Math.ceil(rate), true], [Math.floor(rate), false], [0, false]]) {
    const e = await top(await page('plays', { answer: never, line })), given = () => e.asked.at(-1).signal.aborted; assert.equal(sees(e), shown ? 'the film' : 'summit', `${line} bytes a second`); await calm(e); assert.equal(given(), shown);
    if (shown) last(e).fire('ended'); else assert.ok(e.buttons().includes(FINALE), 'no weight on it: it is not he who spares');
    e.button(FINALE).click(); assert.equal(sees(e), 'the film'); assert.match(last(e).src, /\/assets\/endings\/babbo\.mp4$/); await calm(e); assert.equal(given(), true, 'the line is for the player');
  }
});
test('a film that he looks at while it comes has the line: the voices that are on their way are given up, and asked for again after it', async () => {
  const signals = [], sounds = async (o) => { if (!o?.signal) return { ok: false, status: 404 }; signals.push(o.signal); return never(o); }, open = () => signals.filter((s) => !s.aborted).length;
  const e = await top(await page('waits', { audio: browser().Audio, sounds }), false); await calm(e); assert.equal(sees(e), 'summit'); assert.ok(open() > 0, 'nobody looks at it yet: they come');
  e.button(FINALE).click(); await calm(e); assert.equal(sees(e), 'the film'); assert.equal(open(), 0); const n = signals.length; await calm(e); assert.equal(signals.length, n, 'and nothing is asked for beside it');
  e.film().fire('touchend'); await calm(e); assert.equal(sees(e), 'summit'); assert.ok(open() > 0, 'he has gone on');
});
test('who spares his bytes has nothing by itself: the top, and a button that says what it weighs', async () => {
  const e = await top(await page('plays', { connection: { saveData: true }, line: 1e9 }), false); assert.deepEqual(e.asked, []); assert.equal(sees(e), 'summit'); assert.deepEqual(e.buttons(), [heavy, T.changeSaint]);
  e.button(heavy).click(); assert.equal(sees(e), 'the film'); assert.match(last(e).src, /\/assets\/endings\/babbo\.mp4$/); last(e).fire('ended'); assert.equal(sees(e), 'summit');
});
test('a browser that cannot play it: nothing is asked for, no button, the top at once', async () => { const e = await top(await page(''), false); assert.deepEqual(e.asked, []); assert.equal(sees(e), 'summit'); assert.deepEqual(e.buttons(), [T.changeSaint]); });
test('it is not there, or it breaks: the top', async () => {
  const lost = await top(await page('plays', { answer: async () => ({ ok: false, status: 404 }) })); assert.equal(sees(lost), 'summit'); assert.equal(lost.asked.length, 1, 'once');
  for (const how of ['breaks', 'refuses']) { const e = await top(await page(how)); await e.settle(); assert.equal(sees(e), 'summit', how); }
});
test('he asks for it and it does not come: the top says so, once, and the button asks for it again; by itself it says nothing, nor does one that he has skipped', async () => {
  const e = await top(await page('breaks')), said = () => e.ui.all().filter((x) => x.className === 'note').map((x) => x.textContent); await e.settle(); assert.deepEqual([sees(e), said()], ['summit', []], 'he has asked for nothing');
  for (let i = 0; i < 2; i++) { const n = e.videos.length; e.button(FINALE).click(); await e.settle(); assert.deepEqual([sees(e), said(), e.videos.length], ['summit', [T.notComing], n + 1]); }
  const w = await top(await page('waits', { answer: never })); w.button(FINALE).click(); w.film().fire('touchend'); assert.deepEqual([sees(w), w.ui.all().some((x) => x.className === 'note')], ['summit', false]);
  const p = await top(await page('plays')); last(p).fire('ended'); p.button(FINALE).click(); last(p).fire('ended'); assert.ok(!p.ui.all().some((x) => x.className === 'note'), 'it came to its end');
});
test('the net breaks it off: what came of it stays, it goes on from there after a second, and it is shown from memory; who has left the ladder has no more of it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const answer = async ({ headers: { Range } }) => { let n = 0; return { ok: true, status: Range ? 206 : 200, body: { getReader: () => ({ read: async () => { if (n++ === 0) return { done: false, value: new Uint8Array(8) }; if (!Range) throw new TypeError('The network connection was lost.'); return { done: true }; } }) } }; };
  const e = await climb(await page('plays', { answer })), asks = () => e.asked.map((a) => a.headers.Range ?? 'whole'); assert.deepEqual(asks(), ['whole']); t.mock.timers.tick(1000); await e.comes('the rest of it is asked for', () => e.asked.length > 1); assert.deepEqual(asks(), ['whole', 'bytes=8-']); await won(e); assert.equal(sees(e), 'the film'); assert.match(last(e).src, /^blob:/);
  const g = await climb(await page('plays', { answer })); g.key('Escape'); g.button(T.quit).click(); await calm(g); t.mock.timers.tick(1e6); await calm(g); assert.equal(g.asked.length, 1);
});
test('who leaves the ladder has no more of it: its download is given up, and what is here is let go', async () => {
  const e = await climb(await page('plays', { answer: never })), given = () => e.asked.at(-1).signal.aborted; assert.equal(given(), false); e.key('Escape'); e.button(T.quit).click(); await calm(e); assert.equal(e.sb.game.ladder, null); assert.equal(given(), true);
  const freed = [], { revokeObjectURL } = URL; URL.revokeObjectURL = (u) => { freed.push(u); };
  try { const g = await top(await page('plays')), { src } = last(g); last(g).fire('ended'); await calm(g); assert.ok(!freed.includes(src), 'the button shows it again'); g.button(T.changeSaint).click(); await calm(g); assert.ok(freed.includes(src)); } finally { URL.revokeObjectURL = revokeObjectURL; }
});
test('a rung that is lost: he keeps what has come, and it is shown when he has won', async () => {
  const e = await climb(await page('plays')); await won(e, 1); assert.equal(e.sb.screen, 'result'); e.button(T.retry).click(); e.button('BOTTE!').click(); await calm(e); await won(e); assert.equal(sees(e), 'the film'); assert.equal(e.asked.length, 1);
});
test('the top says his own sentence, or the one of all if he has none', async () => {
  const words = (e) => e.ui.all().map((x) => x.textContent), e = await top(await page(''), false); assert.ok(words(e).includes(FILM.says)); assert.ok(!words(e).includes(T.summitLine));
  const g = { ladder: null, config: { chars: ['babbo', 'gesu'] } }, { says } = createEnding({ game: g, films: { babbo: { says: 'x' } } }); assert.deepEqual([says('babbo'), says('gesu')], ['x', undefined]);
});
test('the file of the lines: each with its times and all its rows, whoever wrote it; what is no line is left out', () => {
  const two = [{ from: 0, to: 2, text: 'uno' }, { from: 2, to: 4.5, text: 'due e mezzo' }]; assert.deepEqual(linesOf(LINES), two); assert.deepEqual(linesOf(LINES.replace(/\n/g, '\r\n')), two); assert.deepEqual(linesOf(''), []);
  assert.deepEqual(linesOf('01:02:03.500 --> 01:02:04.000\nx'), [{ from: 3723.5, to: 3724, text: 'x' }]); assert.deepEqual([0, 1.99, 2, 4.49, 4.5].map((t) => lineAt(two, t)), ['uno', 'uno', 'due e mezzo', 'due e mezzo', '']);
});
test('what is said in the film changes with its own time: forward, back, while it waits, and when it is shown again; it comes with the film, once', async () => {
  const e = await top(await page('plays', { said: given })); await calm(e); assert.deepEqual(e.heard, ['endings/babbo.vtt']); assert.deepEqual([0.1, 1.9, 2, 4.4, 5, 1].map((t) => at(e, t)), ['uno', 'uno', 'due e mezzo', 'due e mezzo', '', 'uno']);
  Object.assign(e, { w: 390, h: 844 }); e.win.fire('resize'); e.frame(200); assert.equal(line(e), 'uno', 'the phone is upright: the film stands still, and so does what is said'); Object.assign(e, { w: 844, h: 390 }); e.win.fire('resize');
  last(e).fire('ended'); e.button(FINALE).click(); assert.equal(at(e, 3), 'due e mezzo'); assert.equal(e.heard.length, 1);
  const dumb = await top(await page('plays', { said: given, kept: [['sb-sound', 'no']] })); await calm(dumb); assert.equal(at(dumb, 3), 'due e mezzo', 'without sound too');
});
test('nothing is said over a film that has no picture yet', async () => {
  const e = await top(await page('waits', { said: given, line: 1e9 })); await calm(e); assert.equal(sees(e), 'the film'); assert.equal(at(e, 0), ''); last(e).readyState = 4; assert.equal(at(e, 0), 'uno');
});
test('without the file of the lines the film is shown all the same; one that did not come for the net is asked for again when it is shown again', async () => {
  for (const [said, then] of [[undefined, ''], [async (n) => { if (n < 3) throw new TypeError('net'); return given(); }, 'uno']]) {
    const e = await top(await page('plays', { said })); await calm(e); assert.equal(sees(e), 'the film'); assert.equal(at(e, 1), ''); last(e).fire('ended'); assert.equal(sees(e), 'summit');
    e.button(FINALE).click(); await calm(e); assert.equal(at(e, 1), then);
  }
});
test('who spares his bytes, or cannot see it, is not sent its lines; he who asks for the film has them', async () => {
  const e = await top(await page('plays', { said: given, connection: { saveData: true } }), false); assert.deepEqual(e.heard, []); e.button(heavy).click(); await calm(e); assert.equal(at(e, 1), 'uno'); assert.deepEqual((await top(await page('', { said: given }), false)).heard, []);
});
test('the device remembers with whom the ladder was won: each of them once, and only at the top', async () => {
  const local = new Map([['sb-film', 'seen'], ['sb-won', 'gesu']]), store = { getItem: (k) => local.get(k) ?? null }, e = await climb(await page('', { local }), false); assert.deepEqual(wonWith(store), ['gesu']); await won(e, 1); await calm(e); assert.deepEqual(wonWith(store), ['gesu'], 'lost');
  e.button(T.retry).click(); e.button('BOTTE!').click(); await calm(e); await won(e); await calm(e); assert.deepEqual(wonWith(store), ['gesu', 'babbo']); await top(await page('', { local }), false); assert.equal(local.get('sb-won'), 'gesu,babbo');
  assert.deepEqual(wonWith(null), []); assert.deepEqual(wonWith({ getItem() { throw new Error('SecurityError'); } }), []);
});
