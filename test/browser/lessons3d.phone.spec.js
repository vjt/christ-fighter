import { test } from '@playwright/test';
import { carved } from './lessons.shared.js';

// No graphics card here: how it looks, not how fast it is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
for (const size of [[568, 320], [844, 390]]) carved(...size, 'touch');
