import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isPortraitPhone } from '../../src/app/shell.js';
import { T } from '../../src/data/strings.js';

test('isPortraitPhone', () => {
  assert.equal(isPortraitPhone(390, 844, true), true);
  assert.equal(isPortraitPhone(844, 390, true), false);
  assert.equal(isPortraitPhone(600, 900, false), false);
});

test('the poster is in the page itself, with its words, and the picture that the style asks for is asked for at once', () => {
  const html = fs.readFileSync('index.html', 'utf8'), poster = html.match(/<div id="rotate">([\s\S]*?)<\/div>/)[1], says = (tag) => poster.match(new RegExp(`<${tag}>(.*)</${tag}>`))[1].replace(/<br>/g, ' ').replace(/<.*?>/g, '');
  assert.equal(says('h1'), T.title); assert.equal(says('p'), 'GIRA IL TELEFONO PORCO DIO!'); assert.match(says('small'), /blocco della rotazione/);
  const [, soon, when] = html.match(/<link rel="preload" as="image" href="([^"]+)" media="([^"]+)">/), css = fs.readFileSync('css/style.css', 'utf8');
  assert.ok(css.includes(`url("../${soon}")`)); assert.ok(css.includes(`@media ${when} { #rotate`), 'by the same phones'); assert.ok(html.indexOf('id="rotate"') < html.indexOf('src/main.js'));
});

// One file of the first page that does not come, and no line of the game runs: only the page itself can say so.
test('the page has in itself what it says when a file of the game does not come, in the words of the page that waits, and it is not seen before', () => {
  const html = fs.readFileSync('index.html', 'utf8'), ui = html.match(/<div id="ui">(.*)<\/div>/)[1];
  assert.match(ui, /^<section class="panel" hidden>/); assert.equal(ui.match(/<h1[^>]*>(.*)<\/h1>/)[1], T.building); assert.match(ui, new RegExp(`<button [^>]*onclick="location\\.reload\\(\\)">${T.notComing}</button>`));
  assert.match(html, /<script type="module" src="src\/main\.js" onerror="[^"]+">/); assert.match(fs.readFileSync('css/style.css', 'utf8'), /\.panel\[hidden\] \{ display: none; \}/);
});
