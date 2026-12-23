import { expect, test } from '@playwright/test';
import { NAMES } from '../../src/app/wardrobe.js';
import { boot, press, shot } from './helpers.js';
import { begin, learn } from './lessons.shared.js';
import { asks, control, here, portrait, said, saints, wear, wears, worn } from './wardrobe.shared.js';

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });
for (const [w, h] of [[568, 320], [844, 390]]) control(w, h, (b) => b.tap(), ',touch');

const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 30_000 });
test('the control of the clothes: what is chosen is worn in the match, by both', async ({ page }) => {
  await boot(page, 'seed=1,cpu=off'); await saints(page); await wear(page).tap(); await wear(page).tap(); await press(page, 'SFIDA', 'IL BUE'); await wear(page).tap(); await press(page, 'BOTTE!', 'BOTTE!'); await inFight(page);
  expect(await worn(page)).toEqual([2, 1]); await shot(page, 'wardrobe-fight');
});
test('the control of the clothes, for who only wants to fight: it is asked for, with the portrait that a press would show, and nothing else of the clothes', async ({ page }) => {
  const asked = asks(page); await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await saints(page); await press(page, 'SFIDA'); await expect(wear(page)).toBeVisible(); await press(page, 'BOTTE!', 'BOTTE!'); await inFight(page);
  expect(asked.sort()).toEqual(['clothes/babbo-face-1.webp', 'clothes/gesu-face-1.webp', 'wardrobe.js']);
});
test('the control of the clothes with less data: nothing of them is asked for before a press, and then what was chosen alone', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } })); const asked = asks(page); await boot(page, 'seed=1,cpu=off'); await saints(page); await page.waitForTimeout(500);
  expect(asked).toEqual(['wardrobe.js']); await wear(page).tap(); await wears(page, 'babbo', 1); await expect.poll(() => [...asked]).toEqual(['wardrobe.js', 'clothes/babbo-face-1.webp']); await page.waitForTimeout(300); expect(asked.length).toBe(2);
});
test('the control of the clothes does not come: its place is empty, one fights as ever, and at another press it is there', async ({ page }) => {
  let away = true; await page.route('**/src/app/wardrobe.js', (r) => (away ? r.abort() : r.continue())); await boot(page, 'seed=1,cpu=off'); await page.waitForFunction(() => window.__sb.artReady); await page.waitForTimeout(500); await press(page, 'TOCCA PER INIZIARE');
  await expect(page.locator('.wear')).toHaveCount(1); await expect(wear(page)).toHaveCount(0); await shot(page, 'wardrobe-away'); const at = () => page.locator('.tile, .strip, .plate > button').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().x))), was = await at();
  away = false; await press(page, 'BABBO NATALE'); await expect(wear(page)).toBeVisible(); await page.waitForTimeout(300); expect(await at(), 'it comes in its place').toEqual(was);
});
// What dyes the cloth is asked for by the match, not by the button, which does not wait for it. A portrait is a picture of its own.
test('the control of the clothes, and what dyes them never answers: a press changes the tunic, the portrait and the name as ever; a portrait that never comes leaves the one before', async ({ page }) => {
  for (const file of ['dyed.js', 'dyes.js']) await page.route(`**/src/render/${file}`, () => {}); await page.route('**/babbo-face-2.webp', () => {}); await boot(page, 'seed=1,cpu=off'); await saints(page); const face = () => portrait(page), was = await face();
  await wear(page).tap(); await wears(page, 'babbo', 1); await expect.poll(face).not.toBe(was); const green = await face(); await shot(page, 'wardrobe-no-dyes'); await wear(page).tap(); await wears(page, 'babbo', 2); await expect(said(page)).toHaveText(NAMES.babbo[2]); await page.waitForTimeout(300); expect(await face()).toBe(green); await shot(page, 'wardrobe-no-portrait');
  await wear(page).tap(); await wears(page, 'babbo', 3); await expect.poll(face).not.toBe(green); await press(page, 'SFIDA', 'BOTTE!', 'BOTTE!'); await press(page, 'GIOCA SUBITO, DIPINTI'); await inFight(page); expect(await worn(page)).toEqual([0, 0]);
});
// Giuseppe and the dummy, who is made after him: the wood hides what it wears, and nothing is asked for.
for (const figures of ['painted', '3d']) test(`lessons: Giuseppe and the wooden one, ${figures}: no second set for him`, async ({ page }) => {
  test.setTimeout(120_000); const asked = asks(page), errors = await learn(page, `figures=${figures}`); if (figures === '3d') await page.waitForFunction(() => window.__sb.solid); await here(page); await press(page, 'SAN GIUSEPPE'); await begin(page); await page.waitForTimeout(500);
  expect(await worn(page)).toEqual([0, 0]); expect(asked.filter((a) => !/face|wardrobe/.test(a))).toEqual([]); await shot(page, `wardrobe-wooden-${figures}`); expect(errors).toEqual([]);
});
