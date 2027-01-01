import { test } from '@playwright/test';
import { twoPads } from './versus.shared.js';

test('two people with a pad each, from the title to the end of a match, on a computer and on a television', async ({ page }) => { test.setTimeout(150_000); await twoPads(page, [[1280, 720], [1920, 1080]]); });
