import { defineConfig, devices } from '@playwright/test';

const external = process.env.SB_BASE_URL || '', baseURL = external || 'http://127.0.0.1:8137';

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/pw',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: 'list',
  // every page is opened as on a device where the notice before the game was accepted; notice.shared.js has the others
  use: { baseURL, storageState: { cookies: [], origins: [{ origin: new URL(baseURL).origin, localStorage: [{ name: 'sb-notice', value: 'yes' }] }] } },
  webServer: external ? undefined : {
    command: 'node tools/serve.mjs 8137',
    cwd: '../..',
    url: 'http://127.0.0.1:8137/',
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'desktop',
      testMatch: '*.desktop.spec.js',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'phone',
      testMatch: '*.phone.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 844, height: 390 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'phone-webkit',
      testMatch: '*.webkit.spec.js',
      use: { ...devices['iPhone 13 landscape'] },
    },
  ],
});
