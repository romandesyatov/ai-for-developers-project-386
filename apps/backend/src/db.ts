import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

const initializeSchema = (db: Database): void => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meeting_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
      archived INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type_id INTEGER NOT NULL REFERENCES meeting_types(id),
      start_utc TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_id INTEGER NOT NULL UNIQUE REFERENCES slots(id),
      guest_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const meetingTypeColumns = db.prepare('PRAGMA table_info(meeting_types)').all() as unknown as {
    name: string;
  }[];

  if (!meetingTypeColumns.some((column) => column.name === 'description')) {
    db.exec("ALTER TABLE meeting_types ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  }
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
