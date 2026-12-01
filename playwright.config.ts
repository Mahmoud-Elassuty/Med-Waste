import { defineConfig, devices } from '@playwright/test';

const databaseUrl = process.env.TEST_DATABASE_URL;
const parsedDatabaseUrl = databaseUrl ? new URL(databaseUrl) : null;
if (!parsedDatabaseUrl || parsedDatabaseUrl.protocol !== 'postgresql:' || !['127.0.0.1', 'localhost'].includes(parsedDatabaseUrl.hostname) || !['/medwaste_test', '/medwaste_demo'].includes(parsedDatabaseUrl.pathname)) {
  throw new Error('B8 browser tests require TEST_DATABASE_URL for a disposable medwaste_test or medwaste_demo database.');
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5178', trace: 'retain-on-failure' },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  webServer: [
    {
      command: 'npx tsx server/src/index.ts',
      url: 'http://127.0.0.1:4200/api/health',
      timeout: 60_000,
      reuseExistingServer: false,
      env: { DATABASE_URL: databaseUrl, NODE_ENV: 'test', PORT: '4200', CLIENT_ORIGIN: 'http://127.0.0.1:5178' },
    },
    {
      command: 'npm --workspace client run dev -- --host 127.0.0.1 --port 5178 --strictPort',
      url: 'http://127.0.0.1:5178',
      timeout: 60_000,
      reuseExistingServer: false,
      env: { VITE_USE_MOCK: 'false', VITE_API_URL: '', VITE_API_PROXY_TARGET: 'http://127.0.0.1:4200' },
    },
  ],
});
