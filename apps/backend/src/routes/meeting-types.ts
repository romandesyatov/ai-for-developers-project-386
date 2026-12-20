import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';
import type { ScheduleConfig } from '../config.js';

interface MeetingTypeRow {
  id: number;
  name: string;
  duration_minutes: number;
  start_utc: string;
}

interface MeetingTypeResponse {
  id: number;
  name: string;
  durationMinutes: number;
}

interface MeetingTypeInput {
  name: string;
  durationMinutes: number;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

type ParseResult = { ok: true; value: MeetingTypeInput } | { ok: false; error: ErrorBody['error'] };

const toResponse = (row: MeetingTypeRow): MeetingTypeResponse => ({
  id: row.id,
  name: row.name,
  durationMinutes: row.duration_minutes,
});

const invalid = (code: string, message: string): ParseResult => ({
  ok: false,
  error: { code, message },
});

const parseInput = (body: unknown): ParseResult => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return invalid('INVALID_BODY', 'Тело запроса должно быть объектом');
  }

  const { name, durationMinutes } = body as Record<string, unknown>;

  if (typeof name !== 'string' || name.trim() === '') {
    return invalid('INVALID_NAME', 'Название типа встречи не может быть пустым');
  }

  if (
    typeof durationMinutes !== 'number' ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return invalid('INVALID_DURATION', 'Длительность должна быть положительным целым числом минут');
  }

  return { ok: true, value: { name: name.trim(), durationMinutes } };
};

const calendarDayNumber = (date: DateTime): number =>
  Date.UTC(date.year, date.month - 1, date.day) / 86_400_000;

export const registerMeetingTypesRoutes = (
  app: FastifyInstance,
  db: DatabaseSync,
  schedule: ScheduleConfig,
): void => {
  app.get('/api/meeting-types', async (request) => {
    const query = request.query as { available?: string } | undefined;
    const availableOnly = query?.available === 'true' || query?.available === '1';

    if (availableOnly) {
      const rows = db
        .prepare(
          `SELECT mt.id, mt.name, mt.duration_minutes, s.start_utc
           FROM meeting_types mt
           JOIN slots s ON s.type_id = mt.id
           LEFT JOIN bookings b ON b.slot_id = s.id
           WHERE mt.archived = 0 AND b.id IS NULL
           ORDER BY mt.id, s.start_utc`,
        )
        .all() as unknown as MeetingTypeRow[];
      const now = DateTime.now().setZone(schedule.timezone);
      const lastDay = calendarDayNumber(now) + 13;
      const available = new Map<number, MeetingTypeResponse>();

      for (const row of rows) {
        const start = DateTime.fromISO(row.start_utc, { zone: schedule.timezone });

        if (!start.isValid || start.toMillis() <= now.toMillis()) {
          continue;
        }

        if (calendarDayNumber(start) > lastDay) {
          continue;
        }

        if (!available.has(row.id)) {
          available.set(row.id, toResponse(row));
        }
      }

      return [...available.values()];
    }

    const rows = db
      .prepare(
        'SELECT id, name, duration_minutes FROM meeting_types WHERE archived = 0 ORDER BY id',
      )
      .all() as unknown as MeetingTypeRow[];

    return rows.map(toResponse);
  });

  app.delete<{ Params: { id: string } }>('/api/meeting-types/:id', async (request, reply) => {
    const rawId = request.params.id;

    if (!/^\d+$/.test(rawId) || Number(rawId) <= 0) {
      return reply.code(400).send({
        error: {
          code: 'INVALID_MEETING_TYPE',
          message: 'Идентификатор типа встречи указан неверно',
        },
      });
    }

    const id = Number(rawId);
    const existing = db.prepare('SELECT id, archived FROM meeting_types WHERE id = ?').get(id) as
      { id: number; archived: number } | undefined;

    if (!existing) {
      return reply.code(404).send({
        error: { code: 'MEETING_TYPE_NOT_FOUND', message: 'Тип встречи не найден' },
      });
    }

    if (existing.archived === 0) {
      db.exec('BEGIN IMMEDIATE');

      try {
        db.prepare('UPDATE meeting_types SET archived = 1 WHERE id = ?').run(id);
        db.prepare(
          `DELETE FROM slots
           WHERE type_id = ?
             AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = slots.id)`,
        ).run(id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }

    return reply.code(204).send();
  });

  app.post('/api/meeting-types', async (request, reply) => {
    const parsed = parseInput(request.body);

    if (!parsed.ok) {
      return reply.code(400).send({ error: parsed.error });
    }

    const { name, durationMinutes } = parsed.value;
    const result = db
      .prepare('INSERT INTO meeting_types (name, duration_minutes) VALUES (?, ?)')
      .run(name, durationMinutes);

    const created: MeetingTypeResponse = {
      id: Number(result.lastInsertRowid),
      name,
      durationMinutes,
    };

    return reply.code(201).send(created);
  });
};
