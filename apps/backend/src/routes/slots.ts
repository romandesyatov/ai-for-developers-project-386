import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';
import type { ScheduleConfig } from '../config.js';
import { errorBody, invalid, parseBodyObject, parseIdParam, type ParseResult } from '../http.js';
import {
  calendarDayNumber,
  HORIZON_DAYS,
  intervalsOverlap,
  slotInterval,
  toMinutesOfDay,
  toUtcIso,
} from '../time.js';

interface MeetingTypeRow {
  id: number;
  duration_minutes: number;
  archived: number;
}

interface ExistingSlotRow {
  start_utc: string;
  duration_minutes: number;
}

interface SlotStartParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

interface SlotResponse {
  id: number;
  meetingTypeId: number;
  startUtc: string;
}

interface SlotListRow {
  id: number;
  type_id: number;
  name: string;
  duration_minutes: number;
  start_utc: string;
  archived: number;
  booking_id: number | null;
  guest_name: string | null;
}

interface SlotListResponse extends SlotResponse {
  meetingTypeName: string;
  durationMinutes: number;
  booked: boolean;
  guestName: string | null;
}

interface SlotInput {
  meetingTypeId: number;
  start: string;
  parts: SlotStartParts;
}

const START_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const parseOwnerDay = (value: unknown, timezone: string): DateTime | null => {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return null;
  }

  const day = DateTime.fromISO(value, { zone: timezone });

  if (!day.isValid || day.toISODate() !== value) {
    return null;
  }

  return day.startOf('day');
};

const parseSlotStart = (value: string): SlotStartParts | null => {
  const match = START_PATTERN.exec(value);

  if (!match) {
    return null;
  }

  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
};

const parseInput = (body: unknown): ParseResult<SlotInput> => {
  const object = parseBodyObject(body);

  if (!object.ok) {
    return object;
  }

  const { meetingTypeId, start } = object.value;

  if (typeof meetingTypeId !== 'number' || !Number.isInteger(meetingTypeId) || meetingTypeId <= 0) {
    return invalid('INVALID_MEETING_TYPE', 'Тип встречи должен быть указан');
  }

  const parts = typeof start === 'string' ? parseSlotStart(start) : null;

  if (typeof start !== 'string' || parts === null) {
    return invalid('INVALID_START', 'Дата и время начала должны быть в формате ГГГГ-ММ-ДДTЧЧ:ММ');
  }

  return { ok: true, value: { meetingTypeId, start, parts } };
};

export const registerSlotsRoutes = (
  app: FastifyInstance,
  db: DatabaseSync,
  schedule: ScheduleConfig,
): void => {
  app.get('/api/slots', async (request, reply) => {
    const query = request.query as {
      date?: unknown;
      meetingTypeId?: unknown;
      available?: string;
    };
    const dayStart = parseOwnerDay(query.date, schedule.timezone);

    if (!dayStart) {
      return reply
        .code(400)
        .send(errorBody('INVALID_DATE', 'Дата должна быть в формате ГГГГ-ММ-ДД'));
    }

    let meetingTypeId: number | undefined;

    if (query.meetingTypeId !== undefined) {
      const parsedMeetingTypeId = parseIdParam(query.meetingTypeId);

      if (parsedMeetingTypeId === null) {
        return reply
          .code(400)
          .send(errorBody('INVALID_MEETING_TYPE', 'Тип встречи должен быть указан'));
      }

      meetingTypeId = parsedMeetingTypeId;
    }

    const availableOnly = query.available === 'true' || query.available === '1';
    const dayEnd = dayStart.plus({ days: 1 });
    const rows = db
      .prepare(
        `SELECT s.id, s.type_id, mt.name, mt.duration_minutes, s.start_utc, mt.archived,
                b.id AS booking_id, b.guest_name
         FROM slots s
         JOIN meeting_types mt ON mt.id = s.type_id
         LEFT JOIN bookings b ON b.slot_id = s.id
         WHERE s.start_utc >= ? AND s.start_utc < ?
         ORDER BY s.start_utc, s.id`,
      )
      .all(toUtcIso(dayStart), toUtcIso(dayEnd)) as unknown as SlotListRow[];
    const nowMs = Date.now();
    const slots: SlotListResponse[] = [];

    for (const row of rows) {
      if (meetingTypeId !== undefined && row.type_id !== meetingTypeId) {
        continue;
      }

      if (
        availableOnly &&
        (row.booking_id !== null || row.archived !== 0 || Date.parse(row.start_utc) <= nowMs)
      ) {
        continue;
      }

      slots.push({
        id: row.id,
        meetingTypeId: row.type_id,
        meetingTypeName: row.name,
        durationMinutes: row.duration_minutes,
        startUtc: row.start_utc,
        booked: row.booking_id !== null,
        guestName: row.booking_id !== null ? row.guest_name : null,
      });
    }

    return slots;
  });

  app.post('/api/slots', async (request, reply) => {
    const parsed = parseInput(request.body);

    if (!parsed.ok) {
      return reply.code(400).send(errorBody(parsed.error.code, parsed.error.message));
    }

    const { meetingTypeId, start, parts } = parsed.value;
    const meetingType = db
      .prepare('SELECT id, duration_minutes, archived FROM meeting_types WHERE id = ?')
      .get(meetingTypeId) as unknown as MeetingTypeRow | undefined;

    if (!meetingType) {
      return reply.code(404).send(errorBody('MEETING_TYPE_NOT_FOUND', 'Тип встречи не найден'));
    }

    if (meetingType.archived !== 0) {
      return reply
        .code(400)
        .send(
          errorBody(
            'MEETING_TYPE_ARCHIVED',
            'Тип встречи архивирован и недоступен для новых слотов',
          ),
        );
    }

    const localStart = DateTime.fromISO(start, { zone: schedule.timezone });

    if (!localStart.isValid) {
      return reply
        .code(400)
        .send(
          errorBody('INVALID_START', 'Дата и время начала должны быть в формате ГГГГ-ММ-ДДTЧЧ:ММ'),
        );
    }

    const localTimeExists =
      localStart.year === parts.year &&
      localStart.month === parts.month &&
      localStart.day === parts.day &&
      localStart.hour === parts.hour &&
      localStart.minute === parts.minute;

    if (!localTimeExists) {
      return reply
        .code(400)
        .send(
          errorBody(
            'SLOT_NON_EXISTENT_LOCAL_TIME',
            'Указанное местное время не существует из-за перехода на летнее время',
          ),
        );
    }

    const possibleStarts = localStart.getPossibleOffsets();
    const slotStart = possibleStarts.reduce(
      (earliest, candidate) => (candidate.toMillis() < earliest.toMillis() ? candidate : earliest),
      localStart,
    );
    const startUtc = toUtcIso(slotStart);
    const now = DateTime.now().setZone(schedule.timezone);

    if (slotStart.toMillis() <= now.toMillis()) {
      return reply.code(400).send(errorBody('SLOT_IN_PAST', 'Нельзя создать слот в прошлом'));
    }

    const dayOffset = calendarDayNumber(slotStart) - calendarDayNumber(now);

    if (dayOffset > HORIZON_DAYS - 1) {
      return reply
        .code(400)
        .send(errorBody('SLOT_OUTSIDE_HORIZON', 'Слот выходит за пределы 14-дневного горизонта'));
    }

    const endInOwner = slotStart
      .plus({ minutes: meetingType.duration_minutes })
      .setZone(schedule.timezone);
    const startsInsideWorkingHours =
      toMinutesOfDay(schedule.workingHoursStart) <= slotStart.hour * 60 + slotStart.minute;
    const endsInsideWorkingHours =
      endInOwner.hasSame(slotStart, 'day') &&
      endInOwner.hour * 60 + endInOwner.minute <= toMinutesOfDay(schedule.workingHoursEnd);

    if (!startsInsideWorkingHours || !endsInsideWorkingHours) {
      return reply
        .code(400)
        .send(
          errorBody(
            'SLOT_OUTSIDE_WORKING_HOURS',
            'Слот должен полностью укладываться в рабочие часы владельца',
          ),
        );
    }

    const requestedInterval = slotInterval(startUtc, meetingType.duration_minutes);
    const existingSlots = db
      .prepare(
        `SELECT s.start_utc AS start_utc, mt.duration_minutes AS duration_minutes
         FROM slots s
         JOIN meeting_types mt ON mt.id = s.type_id`,
      )
      .all() as unknown as ExistingSlotRow[];
    const hasOverlap = existingSlots.some((slot) =>
      intervalsOverlap(requestedInterval, slotInterval(slot.start_utc, slot.duration_minutes)),
    );

    if (hasOverlap) {
      return reply
        .code(400)
        .send(errorBody('SLOT_OVERLAP', 'Слот пересекается с существующим слотом'));
    }

    const result = db
      .prepare('INSERT INTO slots (type_id, start_utc) VALUES (?, ?)')
      .run(meetingTypeId, startUtc);

    const created: SlotResponse = {
      id: Number(result.lastInsertRowid),
      meetingTypeId,
      startUtc,
    };

    return reply.code(201).send(created);
  });

  app.delete<{ Params: { id: string } }>('/api/slots/:id', async (request, reply) => {
    const slotId = parseIdParam(request.params.id);

    if (slotId === null) {
      return reply
        .code(400)
        .send(errorBody('INVALID_SLOT_ID', 'Идентификатор слота должен быть положительным числом'));
    }

    db.exec('BEGIN IMMEDIATE');

    try {
      const slot = db.prepare('SELECT id FROM slots WHERE id = ?').get(slotId);

      if (!slot) {
        db.exec('ROLLBACK');
        return reply.code(404).send(errorBody('SLOT_NOT_FOUND', 'Слот не найден'));
      }

      const booking = db.prepare('SELECT id FROM bookings WHERE slot_id = ?').get(slotId);

      if (booking) {
        db.exec('ROLLBACK');
        return reply.code(409).send(errorBody('SLOT_BOOKED', 'Нельзя удалить занятый слот'));
      }

      db.prepare('DELETE FROM slots WHERE id = ?').run(slotId);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }

    return reply.code(204).send();
  });
};
