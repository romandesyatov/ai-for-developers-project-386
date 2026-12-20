import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';
import type { ScheduleConfig } from '../config.js';

interface MeetingTypeRow {
  id: number;
  duration_minutes: number;
  archived: number;
}

interface ExistingSlotRow {
  start_utc: string;
  duration_minutes: number;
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
}

interface ApiError {
  code: string;
  message: string;
}

type ParseResult = { ok: true; value: SlotInput } | { ok: false; error: ApiError };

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

const toMinutesOfDay = (value: string): number => {
  const [hours = 0, minutes = 0] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

const calendarDayNumber = (date: DateTime): number =>
  Date.UTC(date.year, date.month - 1, date.day) / 86_400_000;

const invalid = (code: string, message: string): ParseResult => ({
  ok: false,
  error: { code, message },
});

const parseInput = (body: unknown): ParseResult => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return invalid('INVALID_BODY', 'Тело запроса должно быть объектом');
  }

  const { meetingTypeId, start } = body as Record<string, unknown>;

  if (typeof meetingTypeId !== 'number' || !Number.isInteger(meetingTypeId) || meetingTypeId <= 0) {
    return invalid('INVALID_MEETING_TYPE', 'Тип встречи должен быть указан');
  }

  if (typeof start !== 'string' || !START_PATTERN.test(start)) {
    return invalid('INVALID_START', 'Дата и время начала должны быть в формате ГГГГ-ММ-ДДTЧЧ:ММ');
  }

  return { ok: true, value: { meetingTypeId, start } };
};

export const registerSlotsRoutes = (
  app: FastifyInstance,
  db: DatabaseSync,
  schedule: ScheduleConfig,
): void => {
  app.get('/api/slots', async (request, reply) => {
    const query = request.query as Record<string, unknown> | undefined;
    const dayStart = parseOwnerDay(query?.date, schedule.timezone);

    if (!dayStart) {
      return reply.code(400).send({
        error: {
          code: 'INVALID_DATE',
          message: 'Дата должна быть в формате ГГГГ-ММ-ДД',
        },
      });
    }

    let meetingTypeId: number | undefined;
    const rawMeetingTypeId = query?.meetingTypeId;

    if (rawMeetingTypeId !== undefined) {
      if (
        typeof rawMeetingTypeId !== 'string' ||
        !/^\d+$/.test(rawMeetingTypeId) ||
        Number(rawMeetingTypeId) <= 0
      ) {
        return reply.code(400).send({
          error: { code: 'INVALID_MEETING_TYPE', message: 'Тип встречи должен быть указан' },
        });
      }

      meetingTypeId = Number(rawMeetingTypeId);
    }

    const availableOnly = query?.available === 'true' || query?.available === '1';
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
      .all(
        dayStart.toUTC().toISO() ?? '',
        dayEnd.toUTC().toISO() ?? '',
      ) as unknown as SlotListRow[];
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
      return reply.code(400).send({ error: parsed.error });
    }

    const { meetingTypeId, start } = parsed.value;
    const requestedStart = START_PATTERN.exec(start);
    const meetingType = db
      .prepare('SELECT id, duration_minutes, archived FROM meeting_types WHERE id = ?')
      .get(meetingTypeId) as unknown as MeetingTypeRow | undefined;

    if (!meetingType) {
      return reply.code(404).send({
        error: { code: 'MEETING_TYPE_NOT_FOUND', message: 'Тип встречи не найден' },
      });
    }

    if (meetingType.archived !== 0) {
      return reply.code(400).send({
        error: {
          code: 'MEETING_TYPE_ARCHIVED',
          message: 'Тип встречи архивирован и недоступен для новых слотов',
        },
      });
    }

    const localStart = DateTime.fromISO(start, { zone: schedule.timezone });

    if (!localStart.isValid || requestedStart === null) {
      return reply.code(400).send({
        error: {
          code: 'INVALID_START',
          message: 'Дата и время начала должны быть в формате ГГГГ-ММ-ДДTЧЧ:ММ',
        },
      });
    }

    const [requestedYear, requestedMonth, requestedDay, requestedHour, requestedMinute] =
      requestedStart.slice(1).map(Number);
    const localTimeExists =
      localStart.year === requestedYear &&
      localStart.month === requestedMonth &&
      localStart.day === requestedDay &&
      localStart.hour === requestedHour &&
      localStart.minute === requestedMinute;

    if (!localTimeExists) {
      return reply.code(400).send({
        error: {
          code: 'SLOT_NON_EXISTENT_LOCAL_TIME',
          message: 'Указанное местное время не существует из-за перехода на летнее время',
        },
      });
    }

    const possibleStarts = localStart.getPossibleOffsets();
    const slotStart = possibleStarts.reduce(
      (earliest, candidate) => (candidate.toMillis() < earliest.toMillis() ? candidate : earliest),
      localStart,
    );
    const startUtc = slotStart.toUTC().toISO();

    if (startUtc === null) {
      return reply.code(400).send({
        error: {
          code: 'INVALID_START',
          message: 'Дата и время начала должны быть в формате ГГГГ-ММ-ДДTЧЧ:ММ',
        },
      });
    }

    const now = DateTime.now().setZone(schedule.timezone);

    if (slotStart.toMillis() <= now.toMillis()) {
      return reply.code(400).send({
        error: { code: 'SLOT_IN_PAST', message: 'Нельзя создать слот в прошлом' },
      });
    }

    const dayOffset = calendarDayNumber(slotStart) - calendarDayNumber(now);

    if (dayOffset > 13) {
      return reply.code(400).send({
        error: {
          code: 'SLOT_OUTSIDE_HORIZON',
          message: 'Слот выходит за пределы 14-дневного горизонта',
        },
      });
    }

    const endInOwner = slotStart
      .plus({ minutes: meetingType.duration_minutes })
      .setZone(schedule.timezone);
    const startsInsideWorkday =
      toMinutesOfDay(schedule.workdayStart) <= slotStart.hour * 60 + slotStart.minute;
    const endsInsideWorkday =
      endInOwner.hasSame(slotStart, 'day') &&
      endInOwner.hour * 60 + endInOwner.minute <= toMinutesOfDay(schedule.workdayEnd);

    if (!startsInsideWorkday || !endsInsideWorkday) {
      return reply.code(400).send({
        error: {
          code: 'SLOT_OUTSIDE_WORKING_HOURS',
          message: 'Слот должен полностью укладываться в рабочие часы владельца',
        },
      });
    }

    const startMs = slotStart.toMillis();
    const endMs = startMs + meetingType.duration_minutes * 60_000;
    const existingSlots = db
      .prepare(
        `SELECT s.start_utc AS start_utc, mt.duration_minutes AS duration_minutes
         FROM slots s
         JOIN meeting_types mt ON mt.id = s.type_id`,
      )
      .all() as unknown as ExistingSlotRow[];
    const hasOverlap = existingSlots.some((slot) => {
      const existingStartMs = Date.parse(slot.start_utc);
      const existingEndMs = existingStartMs + slot.duration_minutes * 60_000;
      return startMs < existingEndMs && endMs > existingStartMs;
    });

    if (hasOverlap) {
      return reply.code(400).send({
        error: {
          code: 'SLOT_OVERLAP',
          message: 'Слот пересекается с существующим слотом',
        },
      });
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

  app.delete('/api/slots/:id', async (request, reply) => {
    const params = request.params as Record<string, unknown> | undefined;
    const rawId = params?.id;

    if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
      return reply.code(400).send({
        error: {
          code: 'INVALID_SLOT_ID',
          message: 'Идентификатор слота должен быть положительным числом',
        },
      });
    }

    const slotId = Number(rawId);

    db.exec('BEGIN IMMEDIATE');

    try {
      const slot = db.prepare('SELECT id FROM slots WHERE id = ?').get(slotId);

      if (!slot) {
        db.exec('ROLLBACK');
        return reply.code(404).send({
          error: { code: 'SLOT_NOT_FOUND', message: 'Слот не найден' },
        });
      }

      const booking = db.prepare('SELECT id FROM bookings WHERE slot_id = ?').get(slotId);

      if (booking) {
        db.exec('ROLLBACK');
        return reply.code(409).send({
          error: { code: 'SLOT_BOOKED', message: 'Нельзя удалить занятый слот' },
        });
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
