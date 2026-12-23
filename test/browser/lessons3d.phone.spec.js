import { test } from '@playwright/test';
import { carved } from './lessons.shared.js';

// No graphics card here: how it looks, not how fast it is. The letters as wide as a phone makes them: see tv.desktop.spec.js.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader', '--font-render-hinting=none'] }, deviceScaleFactor: 1 });
for (const size of [[568, 320], [844, 390]]) carved(...size, 'touch');
