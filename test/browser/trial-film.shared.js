import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';

// The page that asks an iPhone whether a film may be heard long after the last touch (trial/film.html). Here nobody waits for a minute.
export function trialFilm(name) {
  test('the trial of the film: one touch, then it starts by itself, and the page asks whether it was heard', async ({ page }) => {
    const errors = []; page.on('pageerror', (e) => errors.push(String(e))); await page.setViewportSize({ width: 390, height: 844 }); await page.goto('./trial/film.html#seconds=7');
    if (!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001E, mp4a.40.2"')))) { await expect(page.getByText('Questo browser non sa mostrare il film.')).toBeVisible(); return; }
    await shot(page, `${name}-begin`); await page.getByRole('button', { name: 'INIZIA' }).tap(); await expect(page.getByText('Il film parte tra')).toBeVisible(); await shot(page, `${name}-wait`);
    await expect.poll(() => page.evaluate(() => document.querySelector('video')?.currentTime ?? 0), { timeout: 30_000 }).toBeGreaterThan(0.5); await page.touchscreen.tap(195, 420);
    await shot(page, `${name}-ask`); await page.getByRole('button', { name: 'SÌ, SI SENTIVA' }).tap(); const said = await page.locator('#bench pre').textContent(); console.log('TRIAL FILM', name, JSON.stringify(said));
    expect(said).toMatch(/^sentito: sì\nfilm: con l’audio, volume 1, muto no, visto \d/); await shot(page, `${name}-end`);
    await page.getByRole('button', { name: 'RIFAI' }).tap(); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await expect(page.getByText('La pagina è andata in secondo piano: così la prova non vale.')).toBeVisible({ timeout: 15_000 }); expect(errors).toEqual([]);
  });
}
