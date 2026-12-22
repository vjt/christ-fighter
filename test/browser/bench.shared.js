import { expect } from '@playwright/test';

// The measuring page (trial/bench.html), from its one button to what it found: the page is loaded anew some times on the way. It looks at each fight for a second.
// Gives the text that its button copies. What the device keeps for the game is as it was, and so is the address.
async function run(page) {
  await page.goto('./trial/bench.html#seconds=1'); await page.evaluate(() => localStorage.setItem('sb-of-his', 'yes'));
  await page.getByRole('button', { name: 'INIZIA' }).click();
  await expect(page.getByRole('button', { name: 'COPIA I NUMERI' })).toBeVisible({ timeout: 200_000 });
  const text = await page.locator('#bench pre').textContent();
  expect(text.split('\n')[1]).toMatch(/^build dev · \d\d\/\d\d, \d\d:\d\d · prova n\. 1 da quando la pagina è aperta$/); await expect(page.locator('#bench .about')).toHaveText(text.split('\n')[1]);
  expect(text).toMatch(/^schermo: \d+×\d+ ×[\d.]+, \d+ al secondo$/m);
  expect(await page.evaluate(() => ({ ...localStorage })), 'what the device keeps for the game').toEqual({ 'sb-of-his': 'yes' }); expect(new URL(page.url()).hash).toBe('');
  return text;
}

export async function theBench(page) {
  const text = await run(page);
  for (const row of ['primo fotogramma', 'lavoro, il primo', 'lavoro, medio', 'lavoro, peggiore', 'il più lungo']) expect(text).toMatch(new RegExp(`^${row} +\\d[\\d,]* ms`, 'm'));
  expect(text).toMatch(/^in ritardo su 100 +\d/m); expect(text).toMatch(/^al secondo +\d+/m); expect(text).toMatch(/^immagine: \d+×\d+/m); expect(text).not.toMatch(/^(gioco|disegno): /m);
  return text;
}

// The script of the game does not come: the page says so by the step it was at, and ends with what it has, at once and not when its patience is over.
export async function theGameAway(page) {
  await page.route('**/src/main.js', (r) => r.abort()); const from = Date.now(), text = await run(page);
  expect(text).toMatch(/^disegno: il gioco non è partito \(un pezzo del gioco non è arrivato\)$/m); expect(text).not.toMatch(/^3D: /m); expect(text).toMatch(/^primo fotogramma +— +—$/m);
  expect(Date.now() - from).toBeLessThan(50_000);
}
