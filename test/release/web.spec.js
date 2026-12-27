import { expect, test } from '@playwright/test';
import { WORDS } from '../../src/app/offline.js';
import { endMatch, press, sb } from '../browser/helpers.js';

// The game out of a release, where somebody else may put it: at the root, in a folder, on a server that knows nothing of it.
const AT = 'http://127.0.0.1:', PLACES = [['nginx', `${AT}8141/`, false], ['a folder of nginx, with a board', `${AT}8142/christ-fighter/`, true], ['the server of Python', `${AT}8143/`, false]];
const button = (page, name) => page.getByRole('button', { name, exact: true });

// The page as who opens it for the first time sees it, and what it asks for from then on.
async function open(page, url, flags = 'seed=1') {
  const seen = { errors: [], refused: [], asked: [] };
  page.on('pageerror', (e) => seen.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) seen.errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url())) seen.asked.push(`${r.method() === 'GET' ? '' : `${r.method()} `}${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) seen.refused.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.goto(`${url}#${flags}`); await button(page, 'ACCETTO').click(); await page.waitForFunction(() => window.__sb?.artReady);
  return seen;
}
// Nothing went wrong, nothing was asked for elsewhere, nor what only the site of the game has. Without a board its address is the only one that is refused.
function clean({ errors, refused, asked }, url, board) {
  expect(errors).toEqual([]); expect([...new Set(refused.filter((r) => !/^(404|405|501) \/scores$/.test(r)))]).toEqual([]); expect(refused.length > 0).toBe(!board);
  const root = new URL(url), strange = asked.filter((u) => !u.startsWith(url) && u.replace(/^POST /, '') !== `${root.origin}/scores`); expect(strange).toEqual([]);
}

for (const [name, url, board] of PLACES) {
  test(`${name}: the title, the board, a match in 3D and its result`, async ({ page, request }) => {
    const seen = await open(page, url), build = await page.evaluate(() => document.querySelector('meta[name="sb-build"]').content); expect(build).toMatch(/^[0-9a-f]{12}$/);
    for (const no of ['VIDEO', 'FEEDBACK']) await expect(button(page, no)).toHaveCount(0);
    await button(page, 'TABELLONE').click(); await expect(page.getByText(board ? 'Ancora nessuno. Il primo posto è libero.' : 'Il tabellone non arriva.')).toBeVisible(); await button(page, 'INDIETRO').click();
    if (board) expect((await request.get(`http://127.0.0.1:8097/scores/${build}`)).status(), 'the board can play again what is played here').toBe(204);
    await press(page, 'PREMI UN TASTO', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 180_000 });
    expect(await sb(page, () => window.__sb.solid?.on), 'the models came').toBe(true);
    const tick = () => sb(page, () => window.__sb.state.tick), from = await tick(); await expect.poll(tick).toBeGreaterThan(from + 60);
    // he wins as one wins, or there would be no points for the board: the other one is hurt, and then has nothing left
    await sb(page, () => { const s = window.__sb.state, [, him] = s.fighters; him.carisma.used = true; s.wins = [1, 0]; him.hp -= 300; }); const hurt = await tick(); await expect.poll(tick).toBeGreaterThan(hurt); await sb(page, () => { window.__sb.state.fighters[1].hp = 0; });
    if (board) { await expect(page.getByRole('textbox', { name: 'Il tuo nome' })).toBeVisible({ timeout: 60_000 }); await button(page, 'INDIETRO').click(); } // where there is a board he is asked for his name
    await expect(button(page, 'RIVINCITA')).toBeVisible({ timeout: 60_000 }); await expect(button(page, 'FEEDBACK')).toHaveCount(0);
    if (!board) { // he sends his name: it is said that there is no board, and it is not tried again
      const sent = () => seen.asked.filter((u) => u.startsWith('POST ')).length; await button(page, 'SUL TABELLONE').click(); await page.getByRole('textbox', { name: 'Il tuo nome' }).fill('Gino'); await button(page, 'INVIA').click();
      await expect(page.getByText('Il tabellone non arriva.')).toBeVisible(); await page.waitForTimeout(5000); expect(sent()).toBe(1);
    }
    clean(seen, url, board);
  });
}

test('the top of the Scala Santa without a film: he is there at once, with the sentence of everybody', async ({ page }) => {
  const [, url, board] = PLACES[1], seen = await open(page, url, 'seed=1,figures=painted'); await press(page, 'PREMI UN TASTO'); await page.waitForFunction(() => window.__sb.map === 'here'); await press(page, 'SCALA SANTA');
  const rungs = await sb(page, () => window.__sb.game.ladder.rungs.length);
  for (let i = 0; i < rungs; i++) { await press(page, 'AVANTI', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight'); await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen !== 'fight'); }
  expect(await sb(page, () => window.__sb.screen)).toBe('summit'); await expect(page.getByText('Il presepe è tuo. Per ora.')).toBeVisible(); clean(seen, url, board);
});

test('a folder of nginx: all of it brought into the browser, and a match without the server; the other two have the button too, as they are on this machine', async ({ context, page }) => {
  const [, url] = PLACES[1], root = new URL(url).pathname, seen = await open(page, url), text = (what) => expect(page.locator('.offline [role=status]')).toHaveText(what, { timeout: 120_000 });
  await button(page, 'SENZA RETE').click(); await text(WORDS.none); await page.locator('.offline [data-main]').click(); await text(WORDS.ready); clean(seen, url, true);
  const kept = await page.evaluate(async () => { const [name] = await caches.keys(); return [name, (await (await caches.open(name)).keys()).length]; }); expect(kept[0]).toBe(`christ-fighter ${root}`); expect(kept[1]).toBeGreaterThan(500);
  // the page comes from the cache, and so does all that it asks for: nothing goes to the server any more, which is as good as not there
  const asked = []; await context.setOffline(true); page.on('requestfailed', (r) => asked.push(new URL(r.url()).pathname)); await page.reload(); await page.waitForFunction(() => window.__sb?.artReady);
  await press(page, 'PREMI UN TASTO', 'SFIDA', 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 180_000 }); expect(await sb(page, () => window.__sb.solid?.on)).toBe(true);
  expect(asked.filter((f) => f.startsWith(`${root}b/`) || f.startsWith(`${root}m/`))).toEqual([]); await context.setOffline(false);
  for (const [, there] of [PLACES[0], PLACES[2]]) { await page.goto(there); await expect(button(page, 'ACCETTO')).toBeVisible(); await button(page, 'ACCETTO').click(); await expect(button(page, 'SENZA RETE')).toBeVisible(); }
});
