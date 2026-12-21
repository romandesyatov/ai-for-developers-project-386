import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RUN_ID = process.env.E2E_RUN_ID ?? `${Date.now()}-${process.pid}`;

if (process.env.E2E_RUN_ID === undefined) {
  process.env.E2E_RUN_ID = RUN_ID;
}

export const E2E_RUN_ID = RUN_ID;
export const E2E_FRONTEND_PORT = Number(process.env.E2E_FRONTEND_PORT ?? '3100');
export const E2E_API_PORT = Number(process.env.E2E_API_PORT ?? '3101');

export const E2E_BASE_URL = `http://127.0.0.1:${E2E_FRONTEND_PORT}`;
export const E2E_API_URL = `http://127.0.0.1:${E2E_API_PORT}`;

export const E2E_DATABASE_PREFIX = 'call-calendar-e2e-';
export const E2E_DATABASE_PATH = join(tmpdir(), `${E2E_DATABASE_PREFIX}${E2E_RUN_ID}.sqlite`);
export const E2E_OWNER_TIMEZONE = 'America/New_York';
export const E2E_BROWSER_TIMEZONE = 'Europe/Moscow';
