import { defineConfig, devices } from '@playwright/test';

// What a release gives, on the servers of serve.sh, which are up already.
export default defineConfig({
  testDir: '.', outputDir: '../../test-results/pw', timeout: 240_000, retries: 0, workers: 1, reporter: 'list',
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, launchOptions: { args: ['--enable-unsafe-swiftshader'] } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 720 } } },
  ],
});
