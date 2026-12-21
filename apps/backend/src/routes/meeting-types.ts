import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';
import type { ScheduleConfig } from '../config.js';
import { errorBody, invalid, parseBodyObject, parseIdParam, type ParseResult } from '../http.js';
import { calendarDayNumber, HORIZON_DAYS } from '../time.js';

interface MeetingTypeRow {
  id: number;
  name: string;
  description: string;
  duration_minutes: number;
}

interface AvailableMeetingTypeRow extends MeetingTypeRow {
  start_utc: string;
}

interface MeetingTypeResponse {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
}

interface MeetingTypeInput {
  name: string;
  description: string;
  durationMinutes: number;
}

const DESCRIPTION_MAX_LENGTH = 500;

const toResponse = (row: MeetingTypeRow): MeetingTypeResponse => ({
  id: row.id,
  name: row.name,
  description: row.description,
  durationMinutes: row.duration_minutes,
});

const parseInput = (body: unknown): ParseResult<MeetingTypeInput> => {
  const object = parseBodyObject(body);

  if (!object.ok) {
    return object;
  }

  const { name, durationMinutes, description } = object.value;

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

  if (description !== undefined && typeof description !== 'string') {
    return invalid('INVALID_DESCRIPTION', 'Описание должно быть строкой');
  }

  const trimmedDescription = (description ?? '').trim();

  if (trimmedDescription.length > DESCRIPTION_MAX_LENGTH) {
    return invalid(
      'INVALID_DESCRIPTION',
      `Описание не должно превышать ${DESCRIPTION_MAX_LENGTH} символов`,
    );
  }

  return {
    ok: true,
    value: { name: name.trim(), description: trimmedDescription, durationMinutes },
  };
};

export const registerMeetingTypesRoutes = (
  app: FastifyInstance,
  db: DatabaseSync,
  schedule: ScheduleConfig,
): void => {
  app.get('/api/meeting-types', async (request) => {
    const query = request.query as { available?: string };
    const availableOnly = query.available === 'true' || query.available === '1';

    if (availableOnly) {
      const rows = db
        .prepare(
          `SELECT mt.id, mt.name, mt.description, mt.duration_minutes, s.start_utc
           FROM meeting_types mt
           JOIN slots s ON s.type_id = mt.id
           LEFT JOIN bookings b ON b.slot_id = s.id
           WHERE mt.archived = 0 AND b.id IS NULL
           ORDER BY mt.id, s.start_utc`,
        )
        .all() as unknown as AvailableMeetingTypeRow[];
      const now = DateTime.now().setZone(schedule.timezone);
      const lastDay = calendarDayNumber(now) + HORIZON_DAYS - 1;
      const available = new Map<number, MeetingTypeResponse>();

      for (const row of rows) {
        const start = DateTime.fromISO(row.start_utc, { zone: 'utc' }).setZone(schedule.timezone);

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
        'SELECT id, name, description, duration_minutes FROM meeting_types WHERE archived = 0 ORDER BY id',
      )
      .all() as unknown as MeetingTypeRow[];

    return rows.map(toResponse);
  });

  app.delete<{ Params: { id: string } }>('/api/meeting-types/:id', async (request, reply) => {
    const id = parseIdParam(request.params.id);

    if (id === null) {
      return reply
        .code(400)
        .send(errorBody('INVALID_MEETING_TYPE', 'Идентификатор типа встречи указан неверно'));
    }

    const existing = db.prepare('SELECT id, archived FROM meeting_types WHERE id = ?').get(id) as
      { id: number; archived: number } | undefined;

    if (!existing) {
      return reply.code(404).send(errorBody('MEETING_TYPE_NOT_FOUND', 'Тип встречи не найден'));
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
      return reply.code(400).send(errorBody(parsed.error.code, parsed.error.message));
    }

    const { name, description, durationMinutes } = parsed.value;
    const result = db
      .prepare('INSERT INTO meeting_types (name, description, duration_minutes) VALUES (?, ?, ?)')
      .run(name, description, durationMinutes);

    const created: MeetingTypeResponse = {
      id: Number(result.lastInsertRowid),
      name,
      description,
      durationMinutes,
    };

    return reply.code(201).send(created);
  });
};
