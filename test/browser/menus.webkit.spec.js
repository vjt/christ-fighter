import { test } from '@playwright/test';
import { twoRows } from './menus.shared.js';

test('fifteen saints stand in two rows on an iPhone, by the finger', async ({ page }) => { await twoRows(page, 15, 'touch,seed=3', [[568, 320], [844, 343], [844, 390]], { tag: 'webkit' }); });
