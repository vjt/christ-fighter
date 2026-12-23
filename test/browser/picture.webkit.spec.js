import { test } from '@playwright/test';
import { lostOnce, lostTwice } from './picture.shared.js';

test('the picture of a saint that is lost once comes by itself, in WebKit', async ({ page }) => { await lostOnce(page); });
test('a picture that is lost twice is asked for three times, and each loss is counted once, in WebKit', async ({ page }) => { await lostTwice(page); });
