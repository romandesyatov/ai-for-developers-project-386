import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

export const createDatabase = (path: string): Database => {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
  }

  return new DatabaseSync(path);
};

export const checkDatabase = (db: Database): boolean => {
  const result = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
  return result?.ok === 1;
};
