import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';

interface SlotRow {
  id: number;
  start_utc: string;
}

interface BookingListRow {
  id: number;
  slot_id: number;
  guest_name: string;
  meeting_type_id: number;
  meeting_type_name: string;
  start_utc: string;
}

interface BookingOverviewResponse {
  id: number;
  slotId: number;
  guestName: string;
  meetingTypeId: number;
  meetingTypeName: string;
  startUtc: string;
}

interface BookingResponse {
  id: number;
  slotId: number;
  guestName: string;
}

interface BookingInput {
  slotId: number;
  guestName: string;
}

interface ApiError {
  code: string;
  message: string;
}

type ParseResult = { ok: true; value: BookingInput } | { ok: false; error: ApiError };

const invalid = (code: string, message: string): ParseResult => ({
  ok: false,
  error: { code, message },
});

const parseInput = (body: unknown): ParseResult => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return invalid('INVALID_BODY', 'Тело запроса должно быть объектом');
  }

  const { slotId, guestName } = body as Record<string, unknown>;

  if (typeof slotId !== 'number' || !Number.isInteger(slotId) || slotId <= 0) {
    return invalid('INVALID_SLOT_ID', 'Слот должен быть указан');
  }

  if (typeof guestName !== 'string' || guestName.trim() === '') {
    return invalid('INVALID_GUEST_NAME', 'Имя гостя не может быть пустым');
  }

  const trimmedName = guestName.trim();

  if (/\p{Cc}/u.test(trimmedName)) {
    return invalid('INVALID_GUEST_NAME', 'Имя гостя не должно содержать управляющих символов');
  }

  if (trimmedName.length > 100) {
    return invalid('INVALID_GUEST_NAME', 'Имя гостя не должно превышать 100 символов');
  }

  return { ok: true, value: { slotId, guestName: trimmedName } };
};

const isUniqueSlotError = (error: unknown): boolean =>
  error instanceof Error && /UNIQUE constraint failed: bookings\.slot_id/i.test(error.message);

export const registerBookingsRoutes = (app: FastifyInstance, db: DatabaseSync): void => {
  app.get('/api/bookings', async () => {
    const rows = db
      .prepare(
        `SELECT b.id, b.slot_id, b.guest_name, mt.id AS meeting_type_id,
                mt.name AS meeting_type_name, s.start_utc
         FROM bookings b
         JOIN slots s ON s.id = b.slot_id
         JOIN meeting_types mt ON mt.id = s.type_id
         ORDER BY s.start_utc, b.id`,
      )
      .all() as unknown as BookingListRow[];

    const bookings: BookingOverviewResponse[] = rows.map((row) => ({
      id: row.id,
      slotId: row.slot_id,
      guestName: row.guest_name,
      meetingTypeId: row.meeting_type_id,
      meetingTypeName: row.meeting_type_name,
      startUtc: row.start_utc,
    }));

    return bookings;
  });

  app.post('/api/bookings', async (request, reply) => {
    const parsed = parseInput(request.body);

    if (!parsed.ok) {
      return reply.code(400).send({ error: parsed.error });
    }

    const { slotId, guestName } = parsed.value;
    const slot = db
      .prepare('SELECT id, start_utc FROM slots WHERE id = ?')
      .get(slotId) as unknown as SlotRow | undefined;

    if (!slot) {
      return reply.code(404).send({
        error: { code: 'SLOT_NOT_FOUND', message: 'Слот не найден' },
      });
    }

    if (Date.parse(slot.start_utc) <= Date.now()) {
      return reply.code(400).send({
        error: { code: 'SLOT_IN_PAST', message: 'Нельзя записаться на прошедший слот' },
      });
    }

    const createdAt = DateTime.utc().toISO() ?? new Date().toISOString();
    let bookingId: number;

    db.exec('BEGIN IMMEDIATE');

    try {
      const result = db
        .prepare('INSERT INTO bookings (slot_id, guest_name, created_at) VALUES (?, ?, ?)')
        .run(slotId, guestName, createdAt);
      db.exec('COMMIT');
      bookingId = Number(result.lastInsertRowid);
    } catch (error) {
      db.exec('ROLLBACK');

      if (isUniqueSlotError(error)) {
        return reply.code(409).send({
          error: { code: 'SLOT_ALREADY_BOOKED', message: 'Слот уже занят' },
        });
      }

      throw error;
    }

    const created: BookingResponse = { id: bookingId, slotId, guestName };
    return reply.code(201).send(created);
  });
};
