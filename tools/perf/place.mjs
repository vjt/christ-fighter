// What a person sees of the place of a match when its pictures come late: the game as it is published, over the slow line of tools/perf/line.sh, by a browser that has
// nothing of it. Three persons, each from the title on: one presses as soon as a page is there, loses his first match, fights it again, wins and goes to the next;
// one stays half a second on the page of the commands; one reads it until the place has come. Prints `PERF place | ...`: when each page, each file of a place and each change of place was there,
// and on the slowest line pictures of what stood on the screen, as `===JPG <name> BEGIN===` and base64.
//   gh workflow run perf.yml -f pages='https://.../' -f script=tools/perf/place.mjs        two pages: both on the same line, one after the other
import { chromium } from '@playwright/test';
import { LATE, PICTURES as OF_PLACES } from '../../src/render/late.js';

const [line, ...urls] = process.argv.slice(2), PICTURES = line.startsWith('1.6 '); // more pages than one: each person walks each of them, and is called quick2, reader2 on the second
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const say = (name, data) => console.log(`PERF place | ${line} | ${name} ${JSON.stringify(data)}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), seconds = (ms) => Math.round(ms / 10) / 100;

// In the page, at every frame: which page of the game stands, in which place the match is drawn (src/render/arenas/door.js says it; nothing said: the stable of the
// title), the phase of the match, whether it has begun, whether the pictures of the title are all here (then the game asks for what comes late), and whether the
// page has its button. Each change with its time. It reads nothing that asks for a file.
function watch() {
  const seen = []; let last = '';
  const look = () => {
    const sb = window.__sb, s = sb?.state, now = [sb?.screen ?? '-', document.documentElement?.dataset.place ?? '-', s?.phase ?? '-', s ? (s.tick > 0 ? 'begun' : 'not begun') : '-', sb?.artReady ? 'title whole' : 'title not whole', document.querySelector('#ui [data-main]') ? 'button' : 'no button'].join(', ');
    if (now !== last) { last = now; seen.push([Math.round(performance.now()), now]); }
    requestAnimationFrame(look);
  };
  window.__seen = seen; requestAnimationFrame(look);
}

async function person(browser, who, url, act) {
  const context = await browser.newContext(PHONE), page = await context.newPage(), files = [], errors = [], marks = []; let origin = 0, n = 0;
  await page.addInitScript(watch); await page.addInitScript(() => localStorage.setItem('sb-notice', 'yes')); // the notice before the game was accepted
  // Each file, as the browser says it: when the page asked for it (`from`), when the browser put it on the line (`sent`: it holds back what is not urgent while
  // other things come), when the last of it was here (`to`), how heavy it was on the line and how urgent the browser called it. Playwright's own times will not
  // do: its end of a file is counted from the asking and added to the sending, so a file that waited in the browser seems to arrive later than it did.
  const cdp = await context.newCDPSession(page), asked = new Map(); let clock = null; await cdp.send('Network.enable');
  const wall = (seconds) => (seconds + clock) * 1000;
  cdp.on('Network.requestWillBeSent', (e) => {
    if (e.redirectResponse || !/^https?:/.test(e.request.url)) return;
    clock ??= e.wallTime - e.timestamp;
    const file = { path: new URL(e.request.url).pathname, from: wall(e.timestamp), sent: null, to: null, bytes: 0, urgent: e.request.initialPriority }; asked.set(e.requestId, file); files.push(file);
  });
  cdp.on('Network.responseReceived', (e) => { const file = asked.get(e.requestId), t = e.response.timing; if (file && t) file.sent = wall(t.requestTime); });
  cdp.on('Network.loadingFinished', (e) => { const file = asked.get(e.requestId); if (file) { file.to = wall(e.timestamp); file.bytes = e.encodedDataLength; } });
  cdp.on('Network.loadingFailed', (e) => { const file = asked.get(e.requestId); if (file) file.lost = e.errorText || 'lost'; });
  page.on('pageerror', (e) => errors.push(String(e)));
  const now = () => page.evaluate(() => Math.round(performance.now()));
  const state = () => page.evaluate(() => ({ screen: window.__sb?.screen ?? null, place: document.documentElement?.dataset.place ?? '-', button: !!document.querySelector('#ui [data-main]'), chars: window.__sb?.game?.config?.chars ?? null }));
  const me = {
    page, state,
    mark: async (what) => { marks.push([await now(), what]); },
    async picture(what, kept) {
      if (!PICTURES) return null;
      const jpg = kept ?? await page.screenshot({ type: 'jpeg', quality: 55, scale: 'css' }); if (what === null) return jpg;
      const name = `${who}-${String(++n).padStart(2, '0')}-${what}`; console.log(`===JPG ${name} BEGIN===\n${jpg.toString('base64').replace(/(.{120})/g, '$1\n')}\n===JPG ${name} END===`);
      await me.mark(`picture ${name}`); return jpg;
    },
    // From the page that stands to the next fight, a press at each page as soon as it is there. `at`: what to do on a page before the press, by its name, once.
    async toFight(at = {}) {
      let last = null, since = 0, pressed = 0;
      for (const end = Date.now() + 120_000; Date.now() < end; await sleep(50)) {
        const s = await state();
        if (s.screen === 'fight') return s;
        if (s.screen === null) continue;
        if (s.screen !== last) { last = s.screen; since = Date.now(); pressed = 0; await me.mark(`the page ${s.screen}, in ${s.place}`); await at[s.screen]?.(s); }
        if (pressed ? Date.now() - pressed < 3000 : !s.button && Date.now() - since < 1500) continue; // a press that did nothing is made again after a while
        pressed = Date.now(); await page.keyboard.press('Enter');
      }
      throw new Error('no fight in two minutes');
    },
    // The match that is fought ends now, for `winner` (as the tests end one): the page of the result comes.
    async end(winner) {
      await page.evaluate((w) => { const s = window.__sb.state; s.phase = 'matchEnd'; s.phaseTicks = 119; s.result = { winner: w, fatality: null, forgiven: false }; }, winner);
      await page.waitForFunction(() => window.__sb.screen !== 'fight', null, { timeout: 60_000 });
    },
  };
  try {
    await page.goto(url, { waitUntil: 'commit', timeout: 120_000 }); origin = await page.evaluate(() => performance.timeOrigin);
    await act(me);
  } catch (e) { errors.push(String(e).split('\n')[0]); }
  const seen = await page.evaluate(() => window.__seen).catch(() => []), at = (t) => (t === null ? null : seconds(t - origin));
  // The files of the places are those that late.js says, the door and what the first page has not. Code keeps its name when the game is published; the pictures do not
  // say whose they are, but no other picture of the game has their names.
  files.sort((a, b) => a.from - b.from); const short = (f) => f.path.split('/').slice(-2).join('/');
  const late = [...Object.keys(LATE).filter((name) => name.startsWith('arenas/')).map((name) => `/${name}.js`), ...new Set(Object.values(OF_PLACES).flat().map((name) => `/${name}.webp`))];
  const place = files.filter((f) => late.some((end) => f.path.endsWith(end))), door = place[0];
  const beside = door ? files.filter((f) => !place.includes(f) && f.from < door.from && (f.to === null || f.to > door.from)).sort((a, b) => b.bytes - a.bytes) : [];
  say(who, {
    build: await page.evaluate(() => document.querySelector('meta[name="sb-build"]')?.content).catch(() => null),
    painted: await page.evaluate(() => Math.round(performance.getEntriesByType('paint')[0]?.startTime ?? 0) / 1000).catch(() => null), // the first thing on the screen
    seen: seen.map(([t, what]) => `${seconds(t)} ${what}`), marks: marks.map(([t, what]) => `${seconds(t)} ${what}`),
    ofAPlace: place.map((f) => `${short(f)}: asked ${at(f.from)}, here ${at(f.to)}${f.lost ? ` (${f.lost})` : `, ${Math.round(f.bytes / 1000)} kB`}`),
    onTheLineWhenTheFirstOfThemWasAsked: { files: beside.length, kB: Math.round(beside.reduce((sum, f) => sum + f.bytes, 0) / 1000), largest: beside.slice(0, 8).map((f) => `${short(f)} ${Math.round(f.bytes / 1000)} kB, here ${at(f.to)}`) },
    errors,
  });
  // The whole line, in the order of the asking: when each file was asked for, was sent for and was here, how heavy, and how urgent.
  say(`${who} | every file`, files.map((f) => [at(f.from), at(f.sent), at(f.to), Math.round(f.bytes / 100) / 10, f.urgent ?? '', short(f)].join(' ')));
  await context.close();
}

const browser = await chromium.launch();
for (const [i, url] of urls.entries()) {
const n = i ? String(i + 1) : '';
// He presses as soon as he can. His first match: pictures of it as it goes. He loses, fights again; wins, and fights the next one.
await person(browser, `quick${n}`, url, async (me) => {
  await me.toFight({ guide: () => me.picture('match-1-commands') });
  await me.mark('match 1'); for (const [ms, what] of [[300, 'begins'], [1700, '2s'], [4000, '6s'], [8000, '14s']]) { await sleep(ms); await me.picture(`match-1-${what}`); }
  await me.end(1); await me.toFight({ guide: () => me.picture('match-2-commands') }); await me.mark('match 2, the same again'); await sleep(1500); await me.picture('match-2');
  await me.end(0); await me.toFight({ guide: () => me.picture('match-3-commands') }); await me.mark(`match 3, of ${(await me.state()).chars}`); await sleep(1500); await me.picture('match-3');
  await sleep(6000); await me.picture('match-3-8s');
});
// He stays half a second on the commands, as one who knows them.
await person(browser, `half${n}`, url, async (me) => { await me.toFight({ guide: () => sleep(500) }); await me.mark('match 1'); await sleep(1500); await me.picture('match-1'); });
// He reads the commands until the place of his match has come, at most a minute and a half: what stands behind the page before it comes and after, and the match.
await person(browser, `reader${n}`, url, async (me) => {
  await me.toFight({
    async guide(s) {
      let before = await me.picture(null); await me.picture('commands-first', before);
      for (const end = Date.now() + 90_000; Date.now() < end; await sleep(200)) {
        const now = await me.picture(null);
        if ((await me.state()).place !== s.place) { await me.mark('the place has come'); await me.picture('commands-before', before); await me.picture('commands-after', now); return; }
        before = now;
      }
      await me.mark('no place in a minute and a half');
    },
  });
  await me.mark('match 1'); await sleep(1500); await me.picture('match-1');
});
}
await browser.close();
