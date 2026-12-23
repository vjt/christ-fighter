import { test } from '@playwright/test';
import { lostOnce, lostTwice } from './picture.shared.js';

test('the picture of a saint that is lost once comes by itself, in Chromium', async ({ page }) => { await lostOnce(page); });
test('a picture that is lost twice is asked for three times, and each loss is counted once, in Chromium', async ({ page }) => { await lostTwice(page); });
