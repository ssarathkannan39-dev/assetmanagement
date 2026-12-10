import { defineConfig } from '@playwright/test';
import crypto from 'node:crypto';

const mongoUri = process.env.TEST_MONGO_URI;
const accessSecret = crypto.randomBytes(32).toString('hex');
const refreshSecret = crypto.randomBytes(32).toString('hex');
if (!mongoUri) {
  throw new Error('TEST_MONGO_URI must point to a dedicated test database before running E2E tests.');
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  globalSetup: './e2e/global-setup.cjs',
  globalTeardown: './e2e/global-teardown.cjs',
  use: {
    baseURL: 'http://127.0.0.1:5174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'node server.js',
      cwd: '../server',
      url: 'http://127.0.0.1:5510/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        MONGO_URI: mongoUri,
        PORT: '5510',
        CLIENT_URL: 'http://127.0.0.1:5174',
        NODE_ENV: 'test',
        JWT_ACCESS_SECRET: accessSecret,
        JWT_REFRESH_SECRET: refreshSecret,
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5174',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_TARGET: 'http://127.0.0.1:5510' },
    },
  ],
});
