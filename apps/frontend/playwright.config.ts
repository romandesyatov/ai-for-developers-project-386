import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { defineConfig } from '@playwright/test';
import {
  E2E_API_PORT,
  E2E_API_URL,
  E2E_BASE_URL,
  E2E_BROWSER_TIMEZONE,
  E2E_DATABASE_PATH,
  E2E_FRONTEND_PORT,
  E2E_OWNER_TIMEZONE,
} from './e2e/config';

const repoRoot = join(import.meta.dirname, '..', '..');
const frontendDir = join(repoRoot, 'apps', 'frontend');
const frontendRequire = createRequire(join(frontendDir, 'package.json'));
const nextBin = frontendRequire.resolve('next/dist/bin/next');

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  outputDir: join(tmpdir(), 'call-calendar-e2e-results'),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: E2E_BASE_URL,
    timezoneId: E2E_BROWSER_TIMEZONE,
    locale: 'ru-RU',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node apps/backend/dist/index.js',
      cwd: repoRoot,
      url: `${E2E_API_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: String(E2E_API_PORT),
        DATABASE_PATH: E2E_DATABASE_PATH,
        OWNER_TIMEZONE: E2E_OWNER_TIMEZONE,
        WORKING_HOURS_START: '09:00',
        WORKING_HOURS_END: '18:00',
      },
    },
    {
      command: `node ${nextBin} start --port ${E2E_FRONTEND_PORT} --hostname 127.0.0.1`,
      cwd: frontendDir,
      url: `${E2E_BASE_URL}/book`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        NEXT_PUBLIC_API_URL: E2E_API_URL,
        OWNER_TIMEZONE: E2E_OWNER_TIMEZONE,
      },
    },
  ],
});
