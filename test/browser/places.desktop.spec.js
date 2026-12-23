import { test } from '@playwright/test';
import { HOMES, atHome } from './places.shared.js';

for (const place of Object.keys(HOMES)) test(`a match at the ${place}, in the game, on a television`, async ({ page }) => { await atHome(page, place, 'television', { width: 1920, height: 1080 }); });
