import { test } from '@playwright/test';
import { carved } from './lessons.shared.js';

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });
carved(1920, 1080, '');
