import { defineConfig } from '@playwright/test';

const MS_EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3849',
    headless: true,
    actionTimeout: 10000,
    launchOptions: {
      executablePath: MS_EDGE,
    },
  },
  webServer: {
    command: 'node server/index.js',
    url: 'http://127.0.0.1:3849/api/health',
    reuseExistingServer: false,
    env: {
      PORT: '3849',
      STUDIO_FAKE_PROVIDERS: '1',
    },
    timeout: 30000,
  },
});
