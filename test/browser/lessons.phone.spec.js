import { test } from '@playwright/test';
import { looks, lost } from './lessons.shared.js';

// The letters as wide as a phone makes them: see tv.desktop.spec.js.
test.use({ launchOptions: { args: ['--font-render-hinting=none'] } });
for (const size of [[568, 320], [844, 390]]) looks(...size, 'touch');
for (const file of ['app/lessons', 'data/lessons']) lost(file);
