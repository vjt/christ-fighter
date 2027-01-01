import { test } from '@playwright/test';
import { twoPads } from './versus.shared.js';

test('two people with a pad each, from the title to the end of a match, in WebKit', async ({ page }) => { test.setTimeout(150_000); await twoPads(page, [[568, 320], [844, 390]]); });
