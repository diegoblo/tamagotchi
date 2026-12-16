import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4389';
export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  retries: 0,
  reporter: process.env.NOLAN_REPORT_DIR ? [
    ['list'],
    ['json', { outputFile: process.env.NOLAN_REPORT_DIR + '/browser.json' }]
  ] : 'list',
  use: {
    baseURL,
    channel: process.env.BROWSER_CHANNEL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: {
    command: 'node scripts/preview.mjs',
    env: { PORT: '4389', NOLAN_TEST_DB: '1' },
    url: baseURL
  }
});
