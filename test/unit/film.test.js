import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { rateOf } from '../../src/app/line.js';
import { FILM } from '../../src/data/film.js';
import { ENDINGS } from '../../src/data/finals.js';
import { T } from '../../src/data/strings.js';
import { endingsOf, filmOf } from '../../tools/film.mjs';
import { boot } from '../helpers/dom.js';

// The film before the game: once on a device, never waited for, and what skips it presses nothing else.
const page = (film, opts = {}) => {
  const asked = [], local = opts.local || new Map();
  const fetch = async (url, o) => { opts.urls?.push(String(url));
    if (!String(url).endsWith('.mp4')) return { ok: true, text: async () => '' };
    asked.push(url); if (opts.answer) return opts.answer(o);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  return boot({ hash: 'seed=1', film, local, fetch, ...opts.page }).then(async (e) => {
    e.asked = asked; e.local = local;
    e.sees = () => (e.sb.screen === 'film' ? e.film() && 'film' : e.sb.screen);
    await e.settle(); e.frame(2); await e.settle();
    return e;
  });
};
const start = (e) => { e.button('TOCCA PER INIZIARE').click(); return e; };
const last = (e) => e.videos[e.videos.length - 1];

test('the first touch on the title shows it, the next one skips it, and that is all for this device', async () => {
  const e = start(await page('plays'));
  assert.equal(e.sees(), 'film'); assert.equal(e.asked.length, 1);
  const video = last(e);
  assert.equal(video.plays, 1); assert.match(video.src, /^blob:/); assert.equal(video.getAttribute('playsinline'), '');
  assert.deepEqual(e.buttons(), []);
  const touch = e.film().fire('touchend');
  assert.equal(touch.defaultPrevented, true, 'or a click would follow, on the button that is under it now');
  assert.equal(e.sees(), 'select'); assert.equal(video.running, false);

  const again = start(await page('plays', { local: e.local }));
  assert.equal(again.sees(), 'select'); assert.deepEqual(again.asked, []);
});
test('it goes on to the menu by itself at the end', async () => {
  const e = start(await page('plays'));
  last(e).fire('ended'); assert.equal(e.sees(), 'select');
  last(e).fire('ended'); e.film(); assert.equal(e.sees(), 'select');
});
test('the game does not wait: not here yet, not found, broken or refused, it is the menu', async () => {
  const late = start(await page('plays', { answer: () => new Promise(() => {}) }));
  assert.equal(late.sees(), 'select'); assert.equal(late.asked.length, 1);
  assert.equal(start(await page('plays', { answer: async () => ({ ok: false }) })).sees(), 'select');
  assert.equal(start(await page('plays', { answer: async () => { throw new Error('no network'); } })).sees(), 'select');
  for (const how of ['refuses', 'breaks']) {
    const e = start(await page(how));
    await e.settle(); assert.equal(e.sees(), 'select', how); assert.ok(!e.local.has('sb-film'), 'nobody has seen it');
  }
});
test('who goes on before it is here has the line: the download stops, and a page later it is not asked for again', async () => {
  const signals = [], e = await page('plays', { answer: (o) => { signals.push(o.signal); return new Promise((r, no) => { o.signal.addEventListener('abort', () => no(new Error('stopped'))); }); } });
  e.frame(5); assert.equal(signals[0].aborted, false, 'on the title it comes'); start(e); assert.equal(e.sees(), 'select'); e.frame(2); await e.settle(); assert.equal(signals[0].aborted, true);
  e.button('SFIDA').click(); e.frame(5); await e.settle(); assert.equal(signals.length, 1);
});
test('a player that refuses it from memory has it from the server', async () => {
  const e = start(await page('no blob')), video = last(e);
  await e.settle(); assert.equal(e.sees(), 'film'); assert.match(video.src, /\/assets\/intro\.mp4$/); assert.equal(video.running, true);
  video.fire('stalled'); assert.equal(e.sees(), 'film', 'the line is slow, but there is a picture: it goes on');
});
test('no data from memory: the server; there a slow line is waited for, until a touch or an error', async () => {
  const e = start(await page('waits')), video = last(e);
  assert.match(video.src, /^blob:/); video.fire('stalled'); assert.equal(e.sees(), 'film'); assert.match(video.src, /\/assets\/intro\.mp4$/);
  const from = video.src;
  for (let i = 0; i < 3; i++) video.fire('stalled');
  assert.equal(e.sees(), 'film'); assert.equal(video.src, from, 'it does not begin again'); assert.ok(!e.local.has('sb-film'), 'nobody has seen it yet');
  video.readyState = 4; video.fire('playing'); // the data come
  assert.equal(e.sees(), 'film'); assert.equal(e.local.get('sb-film'), 'seen');
  video.fire('ended'); assert.equal(e.sees(), 'select');

  const touched = start(await page('waits'));
  touched.film().fire('touchend'); assert.equal(touched.sees(), 'select');
  const broken = start(await page('waits'));
  last(broken).fire('stalled'); last(broken).fire('error'); assert.equal(broken.sees(), 'select');
});
test('its button, on a slow line: it waits, and the touch brings back the title', async () => {
  const e = await page('waits', { local: new Map([['sb-film', 'seen']]) });
  e.button('VIDEO').click(); last(e).fire('stalled'); assert.equal(e.sees(), 'film');
  e.film().fire('touchend'); assert.equal(e.sees(), 'title');
});
test('a browser that cannot play it does not ask for it, and has no button for it', async () => {
  const e = await page('');
  assert.deepEqual(e.asked, []); assert.ok(!e.buttons().includes('VIDEO'));
  assert.equal(start(e).sees(), 'select');
});
test('a browser that keeps nothing shows it once for each page', async () => {
  const closed = () => { throw new Error('SecurityError'); };
  const e = start(await page('plays', { page: { storage: closed } }));
  assert.equal(e.sees(), 'film'); e.key('KeyA'); assert.equal(e.sees(), 'select');
});
test('any key that writes something skips it, but not the one that started it, and no button is pressed by it', async () => {
  const e = await page('plays', { page: { coarse: false } });
  e.key('Enter'); assert.equal(e.sees(), 'film');
  e.key('Enter', true); e.key('Enter', true); assert.equal(e.sees(), 'film', 'held');
  const enter = e.win.fire('keydown', { code: 'Enter', repeat: false });
  assert.equal(enter.defaultPrevented, true); assert.equal(e.sees(), 'select');
  for (const code of ['Escape', 'KeyP', 'NumpadEnter', 'Space']) {
    const g = await page('plays', { page: { coarse: false } });
    g.key('Enter'); for (const other of ['Tab', 'ShiftLeft', 'AudioVolumeUp', 'ArrowLeft']) { g.key(other); assert.equal(g.sees(), 'film', other); } g.key(code); assert.equal(g.sees(), 'select', code);
  }
});
test('the pad skips it with any button', async () => {
  const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const e = await page('plays', { page: { pads: () => [pad] } });
  start(e); e.frame(3); assert.equal(e.sees(), 'film');
  pad.buttons[0] = { pressed: true, value: 1 }; e.frame(3); assert.equal(e.sees(), 'select');
});
test('its button on the title shows it again, and comes back to the title', async () => {
  const e = await page('plays', { local: new Map([['sb-film', 'seen']]) });
  assert.deepEqual(e.asked, []);
  e.button('VIDEO').click();
  assert.equal(e.sees(), 'film'); assert.match(last(e).src, /\/assets\/intro\.mp4$/); assert.equal(last(e).plays, 1);
  e.film().click(); assert.equal(e.sees(), 'title');
  e.button('VIDEO').click(); last(e).fire('ended'); assert.equal(e.sees(), 'title');
});
test('with the phone upright, or the page away, it waits', async () => {
  const e = start(await page('plays')), video = last(e);
  Object.assign(e, { w: 390, h: 844 }); e.win.fire('resize'); assert.equal(video.running, false);
  Object.assign(e, { w: 844, h: 390 }); e.win.fire('resize'); assert.equal(video.running, true);
  e.doc.visibilityState = 'hidden'; e.doc.fire('visibilitychange'); assert.equal(video.running, false);
  e.doc.visibilityState = 'visible'; e.doc.fire('visibilitychange'); assert.equal(video.running, true);
  assert.equal(e.sees(), 'film');
});
test('it is asked for after the pictures, not among them', async () => {
  for (const how of [page, upright]) { const e = await how('plays', { page: { image: () => 'never' } }); e.frame(30); await e.settle(); assert.deepEqual(e.asked, []); }
});

// A page that opens with the phone upright, and is turned.
const upright = (film, opts = {}) => page(film, { ...opts, page: { w: 390, h: 844, ...opts.page } });
const turn = (e, up = false) => { Object.assign(e, up ? { w: 390, h: 844 } : { w: 844, h: 390 }); e.win.fire('resize'); return e; };
test('a phone that opens upright: turned, it shows the film, then the title; each time that it opens, and once', async () => {
  const local = new Map();
  for (const day of ['the first', 'another']) {
    const e = await upright('plays', { local }); assert.equal(e.rotate.dataset.up, 'yes'); assert.equal(e.sees(), 'title'); assert.equal(e.asked.length, 1, 'before he turns it'); assert.equal(e.videos.length, 1, 'the one that was asked what it can play');
    turn(e); assert.equal(e.rotate.dataset.up, 'no'); assert.equal(e.sees(), 'film', day); const video = last(e); assert.match(video.src, /^blob:/); assert.equal(video.plays, 1); assert.equal(video.running, true);
    turn(e, true); assert.equal(video.running, false, 'it waits'); turn(e); assert.equal(video.running, true); assert.equal(video.plays, 2);
    e.film().fire('touchend'); assert.equal(e.sees(), 'title'); turn(e, true); turn(e); assert.equal(e.sees(), 'title', 'not again'); start(e); assert.equal(e.sees(), 'select'); turn(e, true); turn(e); assert.equal(e.sees(), 'select');
  }
});
test('to who spares his bytes it does not come by itself', async () => {
  for (const how of [upright, page]) { const f = await how('plays', { page: { connection: { saveData: true } } }); f.frame(5); await f.settle(); assert.deepEqual(f.asked, []); turn(f); assert.equal(f.sees(), 'title'); f.button('VIDEO').click(); assert.equal(f.sees(), 'film'); }
});
test('turned before all of it is here: from its address, if the line brings it faster than it is shown, and the download stops', async () => {
  const slow = FILM.bytes / FILM.seconds, signals = []; let come;
  for (const [line, sees] of [[Math.ceil(slow), 'film'], [Math.floor(slow), 'title'], [0, 'title']]) {
    const e = await upright('plays', { answer: (o) => { signals.push(o.signal); return new Promise((r) => { come = r; }); }, page: { line } }); turn(e); assert.equal(e.sees(), sees, `${line} bytes a second`); assert.equal(signals.at(-1).aborted, sees === 'film');
    if (sees === 'title') { turn(e, true); turn(e); e.frame(3); assert.equal(e.sees(), 'title', 'decided once'); continue; }
    const video = last(e); assert.match(video.src, /\/assets\/intro\.mp4$/); assert.equal(video.running, true); video.fire('ended'); assert.equal(e.sees(), 'title'); come(null);
  }
});
test('turned before the pictures are here: the film has its turn when they are, if he is still on the title', async () => {
  for (const leaves of [false, true]) {
    const held = [], e = await upright('plays', { page: { line: 1e6, image: (src, img) => { held.push(img); return 'later'; } } }); turn(e); e.frame(5); assert.equal(e.sees(), 'title'); if (leaves) start(e);
    for (const img of held) { Object.assign(img, { complete: true, naturalWidth: 1000, naturalHeight: 1000 }); img.onload?.(); img.fire('load'); } e.frame(3); await e.settle(); assert.equal(e.sees(), leaves ? 'select' : 'film');
    if (!leaves) { assert.deepEqual(e.asked, [], 'only the player asks for it'); assert.match(last(e).src, /\/assets\/intro\.mp4$/); }
  }
});
test('who goes on and comes back to the title is not shown it by itself, nor is it asked for again; its button has it', async () => {
  const back = (e) => { e.frame(2); e.button(T.back).click(); e.frame(3); assert.equal(e.sees(), 'title'); }, e = start(await page('plays'));
  assert.equal(e.sees(), 'film'); last(e).fire('ended'); back(e); await e.settle(); assert.equal(start(e).sees(), 'select'); assert.equal(e.asked.length, 1);
  for (const how of [page, upright]) { // he had gone on before the pictures were here, and with them the turn of the film
    const held = [], g = turn(await how('plays', { page: { line: 1e6, image: (src, img) => { held.push(img); return 'later'; } } })); g.frame(5); assert.equal(start(g).sees(), 'select'); back(g);
    for (const img of held) { Object.assign(img, { complete: true, naturalWidth: 1000, naturalHeight: 1000 }); img.onload?.(); img.fire('load'); } g.frame(3); await g.settle(); g.frame(3); assert.equal(g.sb.artReady, true);
    assert.equal(g.sees(), 'title'); assert.deepEqual(g.asked, []); assert.equal(start(g).sees(), 'select'); back(g); g.button('VIDEO').click(); assert.equal(g.sees(), 'film'); assert.match(last(g).src, /\/assets\/intro\.mp4$/);
  }
});
test('the sounds leave the line to the film for who opens the page upright, and to nobody else', async () => {
  const urls = [], count = () => urls.filter((u) => /\.(mp3|m4a|ogg|opus)$/.test(u)).length; let come; const answer = () => new Promise((r) => { come = () => r({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }); });
  for (const [how, waits] of [[upright, true], [page, false]]) { urls.length = 0; const e = await how('plays', { answer, urls }); e.frame(5); await e.settle(); assert.equal(count() === 0, waits); come(); await e.settle(); e.frame(2); assert.ok(count() > 0); }
  urls.length = 0; const e = turn(await upright('plays', { answer, urls, page: { line: 1e6 } })); await e.settle(); e.frame(5); assert.equal(e.sees(), 'film'); assert.equal(count(), 0, 'it is shown while it comes'); last(e).fire('ended'); e.frame(2); assert.ok(count() > 0);
});
test('it stops before its first picture: the title, if nobody asked for it', async () => {
  const e = turn(await upright('waits', { answer: () => new Promise(() => {}), page: { line: 1e6 } })); assert.equal(e.sees(), 'film'); last(e).fire('stalled'); assert.equal(e.sees(), 'title');
  e.button('VIDEO').click(); last(e).fire('stalled'); assert.equal(e.sees(), 'film', 'he has asked for it');
});
test('how fast the line is: what came from the network, in the time in which something was coming', () => {
  const file = (transferSize, requestStart, responseEnd) => ({ transferSize, requestStart, responseEnd });
  assert.equal(rateOf([]), 0); assert.equal(rateOf([file(0, 0, 100)]), 0, 'it was kept'); assert.equal(rateOf([file(1000, 0, 500), file(3000, 250, 1000)]), 4000, 'two at once'); assert.equal(rateOf([file(3000, 5000, 5500), file(1000, 0, 500), file(500, 100, 200)]), 4500, 'the pause does not count');
});
test('the numbers of the film are those of the file, and one that has its index at the end is refused', () => {
  assert.deepEqual(filmOf('test/browser/film.mp4'), FILM); const d = fs.readFileSync('test/browser/film.mp4'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), at = path.join(dir, 'a.mp4'), first = d.readUInt32BE(0), moov = d.readUInt32BE(first); assert.equal(d.toString('latin1', first + 4, first + 8), 'moov');
  fs.writeFileSync(at, Buffer.concat([d.subarray(0, first), d.subarray(first + moov), d.subarray(first, first + moov)])); assert.throws(() => filmOf(at), /index/); fs.rmSync(dir, { recursive: true });
});
test('turned before all of it is here: the title, and nothing starts by itself later; VIDEO is there', async () => {
  let come; const e = await upright('plays', { answer: () => new Promise((r) => { come = r; }), local: new Map([['sb-film', 'seen']]) });
  turn(e); assert.equal(e.sees(), 'title'); come({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }); await e.settle(); e.frame(3); assert.equal(e.sees(), 'title'); turn(e, true); turn(e); assert.equal(e.sees(), 'title');
  e.button('VIDEO').click(); assert.match(last(e).src, /^blob:/); e.film().fire('touchend'); start(e); assert.equal(e.sees(), 'select');
});
test('a page that begins with a fight has no film, whatever way the phone was', async () => {
  const e = await upright('plays', { page: { hash: 'autostart,seed=1' } }); assert.deepEqual(e.asked, []); turn(e); assert.equal(e.sees(), 'fight');
});
test('turned and never touched it starts without sound, and says so: the first touch gives it, the second goes on', async () => {
  const e = turn(await upright('wants a touch')), video = last(e), says = () => e.film().children[1].textContent; await e.settle();
  assert.equal(video.muted, true); assert.equal(video.running, true); assert.equal(says(), 'TOCCA PER L’AUDIO'); assert.equal(e.film().dataset.mute, 'yes');
  e.film().fire('touchend'); assert.equal(e.sees(), 'film'); assert.equal(video.muted, false); assert.equal(video.running, true); assert.equal(says(), 'TOCCA PER SALTARE'); e.film().fire('touchend'); assert.equal(e.sees(), 'title');
});
test('a touch on the poster turns the page where it can, and the film has its sound', async () => {
  const e = await upright('wants a touch'); e.rotate.click(); await e.settle(); assert.equal(e.wholes, 1); assert.equal(e.sees(), 'title');
  turn(e); await e.settle(); assert.equal(last(e).muted, false); assert.equal(last(e).running, true); assert.equal(e.film().children[1].textContent, 'TOCCA PER SALTARE');
});
test('who wants no sound has none, and nobody asks him for a touch', async () => {
  const e = turn(await upright('wants a touch', { local: new Map([['sb-sound', 'no']]) })); await e.settle(); assert.equal(last(e).muted, true); assert.equal(last(e).running, true); assert.equal(e.film().children[1].textContent, 'TOCCA PER SALTARE'); e.film().fire('touchend'); assert.equal(e.sees(), 'title');
});
test('the films of the end: all of them, none of nobody, none too heavy, or nothing is published', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'endings-')), one = fs.readFileSync('test/browser/film.mp4'), put = (n, d = one) => fs.writeFileSync(path.join(dir, `${n}.mp4`), d), vtt = fs.readFileSync('test/browser/film.vtt', 'utf8'), say = (n, words = vtt) => fs.writeFileSync(path.join(dir, `${n}.vtt`), words), top = (n, words = 'Una frase.\n') => fs.writeFileSync(path.join(dir, `${n}.txt`), words), { says } = ENDINGS.babbo;
  try {
    assert.throws(() => endingsOf(path.join(dir, 'gone'), ['a']), /a\.mp4 is missing/); put('a'); assert.throws(() => endingsOf(dir, ['a']), /a\.vtt is missing/); say('a'); assert.throws(() => endingsOf(dir, ['a']), /a\.txt is missing/);
    for (const [words, why] of [[' \n', /a\.txt: it is not one sentence/], ['Una frase.\nE due.', /a\.txt: it is not one sentence/], [`${says}!`, /a\.txt: 107 letters, more than 106$/]]) { top('a', words); assert.throws(() => endingsOf(dir, ['a']), why); }
    top('a', `${says}\n`); assert.equal(endingsOf(dir, ['a']).a.says, says); top('a'); fs.writeFileSync(path.join(dir, 'notes.txt'), 'x');
    assert.deepEqual(endingsOf(dir, ['a']), { a: { ...FILM, says: 'Una frase.' } }); assert.throws(() => endingsOf(dir, ['a', 'b']), /b\.mp4 is missing/);
    for (const [words, why] of [['WEBVTT\n', /no line/], [vtt.replace('00:03.000 --> 00:06.000', '00:02.000 --> 00:06.000'), /from 2 to 6, after 3/], [vtt.replace('00:09.417', '00:11.000'), /to 11, .*in 9\.417/], [vtt.replace('00:06.000 --> 00:09.417', 'six --> 00:09.417'), /from NaN/], [vtt.replace('cento lettere', 'cento e una lettera'), /106 letters in the line at 3/]]) { say('a', words); assert.throws(() => endingsOf(dir, ['a']), why); } say('a');
    top('b'); assert.deepEqual(endingsOf(dir, ['a', 'b'], ['b']).b, { says: 'Una frase.' }, 'the sentence alone'); assert.throws(() => endingsOf(dir, ['a', 'c'], ['c']), /c\.txt is missing/); put('b'); say('b'); assert.throws(() => endingsOf(dir, ['a']), /b\.mp4 is of nobody/); assert.throws(() => endingsOf(dir, ['a', 'b'], ['b']), /b\.mp4 is of nobody/); const free = Buffer.alloc(3e6); free.writeUInt32BE(free.length, 0); free.write('free', 4); put('b', Buffer.concat([one, free])); assert.throws(() => endingsOf(dir, ['a', 'b']), /b\.mp4: 3094514 bytes, more than 3000000/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
