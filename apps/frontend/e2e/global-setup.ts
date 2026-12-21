import { readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { E2E_DATABASE_PATH, E2E_DATABASE_PREFIX, E2E_RUN_ID } from './config';

const DATABASE_SUFFIX = '.sqlite';

const removeOldDatabases = (): void => {
  const currentDatabaseFile = `${E2E_DATABASE_PREFIX}${E2E_RUN_ID}${DATABASE_SUFFIX}`;

  for (const entry of readdirSync(tmpdir())) {
    if (
      entry.startsWith(E2E_DATABASE_PREFIX) &&
      entry.endsWith(DATABASE_SUFFIX) &&
      entry !== currentDatabaseFile
    ) {
      try {
        rmSync(join(tmpdir(), entry), { force: true });
      } catch {
        // Файл может быть занят другим запуском — уберём при следующем запуске.
      }
    }
  }
};

export default function globalSetup(): void {
  removeOldDatabases();

  // Playwright останавливает webServer после teardown globalSetup, поэтому базу
  // удаляем при выходе процесса, когда сервер уже завершён.
  process.once('exit', () => {
    try {
      rmSync(E2E_DATABASE_PATH, { force: true });
    } catch {
      // На Windows файл может быть ещё занят — его уберёт следующий запуск.
    }
  });
}
