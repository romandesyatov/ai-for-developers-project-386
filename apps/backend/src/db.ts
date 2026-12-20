import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

const initializeSchema = (db: Database): void => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meeting_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
      archived INTEGER NOT NULL DEFAULT 0
    );
  `);
};

export const createDatabase = (path: string): Database => {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
  }

  const db = new DatabaseSync(path);
  initializeSchema(db);

  return db;
};

export const checkDatabase = (db: Database): boolean => {
  const result = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
  return result?.ok === 1;
};
