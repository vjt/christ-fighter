import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';
import { browser, settle } from '../helpers/audio.js';

// The notice before everything (index.html): what the game is like, and two ways. In the page it works by itself; under it the game comes, and waits.
const html = fs.readFileSync('index.html', 'utf8'), body = html.split('<body>')[1], notice = body.match(/<section id="notice"[\s\S]*?<\/section>/)[0];
const buttons = [...notice.matchAll(/<button ([^>]*)>([^<]*)<\/button>/g)].map(([, how, says]) => ({ says, how, does: how.match(/onclick="([^"]*)"/)[1] }));
const YES = 'ACCETTO', NO = 'NO GRAZIE';
const newPad = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const press = (e, pad, i) => { for (const on of [true, false]) { pad.buttons[i] = { pressed: on, value: +on }; e.frame(2); } };
const by = (e, name) => e.notice.children.find((b) => b.textContent === name), lit = (e) => e.doc.activeElement?.textContent;
const opened = async (opts = {}) => { const e = await boot({ hash: 'seed=1', asked: true, ...opts }); await e.settle(); e.frame(2); await e.settle(); return e; };

test('it is the first thing of the page, in words of its own; nothing is asked for to show it', () => {
  assert.equal(body.replace(/<!--[\s\S]*?-->/g, '').trim().indexOf('<section id="notice"'), 0);
  const words = (id) => notice.match(new RegExp(`id="${id}">(.*)</`))[1].replace(/<[^>]*>/g, '');
  assert.equal(words('notice-is'), 'QUESTO GIOCO È BLASFEMO'); assert.equal(words('notice-says'), 'I santi se le danno, e si bestemmia forte. Se ti offende, gira al largo.');
  assert.deepEqual(buttons.map((b) => b.says), [YES, NO]); assert.match(buttons[0].how, /data-main="1"/); assert.doesNotMatch(buttons[1].how, /data-main/);
  assert.doesNotMatch(notice, /src=|url\(|<img|<video/); assert.doesNotMatch(fs.readFileSync('css/style.css', 'utf8').split('\n').filter((l) => l.includes('#notice')).join(), /url\(/);
});

// The script of the page itself, on a device that keeps `kept`, or nothing if it is null.
function device(kept) {
  const store = { getItem(k) { if (!kept) throw new Error('SecurityError'); return kept.get(k) ?? null; }, setItem(k, v) { if (!kept) throw new Error('SecurityError'); kept.set(k, v); } };
  const doc = { documentElement: { dataset: {} } }, location = { href: 'here' }, run = (code) => new Function('document', 'localStorage', 'location', code)(doc, store, location);
  run(html.match(/<head>[\s\S]*?<script>(.*?)<\/script>/)[1]); return { run, location, said: () => doc.documentElement.dataset.notice };
}
test('who has said yes is not asked again on that device; who has not, or has a browser that keeps nothing, is', () => {
  const kept = new Map(), first = device(kept); assert.equal(first.said(), undefined); first.run(buttons[0].does); assert.equal(first.said(), 'yes'); assert.equal(device(kept).said(), 'yes');
  const none = device(null); assert.equal(none.said(), undefined); none.run(buttons[0].does); assert.equal(none.said(), 'yes', 'until the page is closed'); assert.equal(device(null).said(), undefined);
  const other = device(new Map()); other.run(buttons[1].does); assert.equal(other.location.href, 'https://www.disney.it/'); assert.equal(other.said(), undefined);
  assert.ok(html.indexOf('<script>') < html.indexOf('<link rel="stylesheet"'), 'it is known before anything is painted');
});

test('who has said yes finds the title, and the notice is not in the page any more', async () => {
  const e = await boot({ hash: 'seed=1' }); assert.equal(e.notice.gone, true); assert.equal(e.ui.inert, false); e.key('Enter'); assert.equal(e.sb.screen, 'select');
});
test('by the keyboard: no key gets to the title under it, the arrows go from one button to the other, INVIO on ACCETTO goes on, once', async () => {
  const e = await opened({ coarse: false }); let left = 0; by(e, NO).addEventListener('click', () => { left += 1; });
  assert.ok(e.buttons().length > 3, 'the title is there already'); assert.equal(e.ui.inert, true); assert.equal(lit(e), YES);
  for (const code of ['Escape', 'KeyP', 'KeyJ', 'Tab']) e.key(code); assert.equal(e.sb.screen, 'title'); assert.equal(e.notice.gone, undefined);
  e.key('ArrowRight'); assert.equal(lit(e), NO); e.key('Enter'); assert.deepEqual([left, e.sb.screen, e.notice.gone], [1, 'title', undefined]); e.key('ArrowDown'); assert.equal(lit(e), YES);
  e.key('Enter'); e.key('Enter', true); assert.deepEqual([e.notice.gone, e.ui.inert, e.sb.screen, lit(e)], [true, false, 'title', T.pressAny]); e.key('Enter'); assert.equal(e.sb.screen, 'select');
});
test('by the pad: the button that goes back does nothing, the cross moves the light, another goes on; the same press does not go on from the title', async () => {
  const pad = newPad(), e = await opened({ coarse: false, pads: () => [pad] }), [A, B, START, RIGHT, LEFT] = [0, 1, 9, 15, 14]; let left = 0; by(e, NO).addEventListener('click', () => { left += 1; });
  press(e, pad, B); assert.equal(e.notice.gone, undefined); assert.equal(e.notice.dataset.way, 'pad', 'the light is seen'); press(e, pad, RIGHT); assert.equal(lit(e), NO); press(e, pad, A); assert.equal(left, 1); assert.equal(e.notice.gone, undefined);
  press(e, pad, LEFT); assert.equal(lit(e), YES); press(e, pad, A); assert.deepEqual([e.notice.gone, e.sb.screen], [true, 'title']); press(e, pad, A); assert.equal(e.sb.screen, 'select');
  const f = await opened({ coarse: false, pads: () => [pad] }); press(f, pad, START); assert.deepEqual([f.notice.gone, f.sb.screen], [true, 'title']);
});
test('nothing is heard under it, whatever is touched; ACCETTO is a touch, and the title has its music', async () => {
  const env = browser(), e = await opened({ audio: env.Audio, fetch: async (url) => (/\.m4a$/.test(url) ? env.get(url) : { ok: true, text: async () => '' }) }), go = async () => { for (let i = 0; i < 5; i++) { e.frame(3); await e.settle(); await settle(); } };
  e.win.fire('pointerdown', { pointerType: 'touch' }); e.win.fire('click'); await go(); assert.equal(env.state, 'suspended');
  by(e, YES).click(); await go(); assert.equal(env.state, 'running'); assert.equal(e.sb.sound.music?.piece, 'menu');
});

const film = (opts) => opened({ film: 'plays', w: 390, h: 844, fetch: async (url) => ({ ok: true, text: async () => '', arrayBuffer: async () => new ArrayBuffer(String(url).endsWith('.mp4') ? 8 : 0) }), ...opts });
const turn = (e, w = 844, h = 390) => { Object.assign(e, { w, h }); e.win.fire('resize'); e.frame(2); };
test('a phone that opens upright: the film comes meanwhile; turned before ACCETTO, it begins with that; turned after it, then, and it may be heard', async () => {
  const e = await film(); assert.equal(e.sb.filmReady, true, 'all of it is here'); turn(e); e.frame(5); assert.equal(e.sb.screen, 'title'); by(e, YES).click(); assert.equal(e.sb.screen, 'film'); assert.equal(e.videos.at(-1).running, true); assert.equal(e.videos.at(-1).touched, true);
  const f = await film(); by(f, YES).click(); f.frame(5); assert.equal(f.rotate.dataset.up, 'yes'); assert.equal(f.sb.screen, 'title', 'the poster is there'); assert.equal(f.ui.inert, true); turn(f); assert.equal(f.sb.screen, 'film'); assert.equal(f.videos.at(-1).touched, true); assert.equal(f.ui.inert, false);
  const g = await film({ w: 844, h: 390 }); by(g, YES).click(); g.frame(5); assert.equal(g.sb.screen, 'title', 'who opens it flat has the film at his first touch on the title, as ever');
});
test('a link that begins with a fight: it stands still until ACCETTO', async () => {
  const e = await opened({ hash: 'seed=1,cpu=off,autostart' }); e.frame(60); assert.equal(e.sb.state.tick, 0); by(e, YES).click(); e.until(() => e.sb.state.phase === 'fight'); assert.ok(e.sb.state.tick > 0);
});
