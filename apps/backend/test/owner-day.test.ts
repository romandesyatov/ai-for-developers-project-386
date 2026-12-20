import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';

interface MeetingType {
  id: number;
  name: string;
  durationMinutes: number;
}

interface Slot {
  id: number;
  meetingTypeId: number;
  startUtc: string;
  booked: boolean;
  guestName: string | null;
}

const createMeetingType = async (
  app: FastifyInstance,
  name: string,
  durationMinutes: number,
): Promise<MeetingType> => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/meeting-types',
    payload: { name, durationMinutes },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as MeetingType;
};

const createSlot = async (app: FastifyInstance, meetingTypeId: number, start: string) => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/slots',
    payload: { meetingTypeId, start },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as { id: number; meetingTypeId: number; startUtc: string };
};

const bookSlot = async (app: FastifyInstance, slotId: number, guestName: string) => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: { slotId, guestName },
  });
  expect(response.statusCode).toBe(201);
};

const listDay = async (app: FastifyInstance, date: string): Promise<Slot[]> => {
  const response = await app.inject({ method: 'GET', url: `/api/slots?date=${date}` });
  expect(response.statusCode).toBe(200);
  return response.json() as Slot[];
};

describe('owner day schedule API', () => {
  let app: FastifyInstance;
  let db: DatabaseSync;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-05T13:00:00.000Z'));
    db = createDatabase(':memory:');
    app = await buildApp(db);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    db.close();
    vi.useRealTimers();
  });

  it('returns all slots of the day including booked ones with guest names', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const freeSlot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    const bookedSlot = await createSlot(app, meetingType.id, '2027-01-05T11:00');
    await bookSlot(app, bookedSlot.id, 'Иван');

    const slots = await listDay(app, '2027-01-05');

    expect(slots).toEqual([
      {
        id: freeSlot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T15:00:00.000Z',
        booked: false,
        guestName: null,
      },
      {
        id: bookedSlot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T16:00:00.000Z',
        booked: true,
        guestName: 'Иван',
      },
    ]);
  });

  it('deletes a free slot and removes it from the day schedule', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const deletedSlot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    const remainingSlot = await createSlot(app, meetingType.id, '2027-01-05T11:00');

    const response = await app.inject({
      method: 'DELETE',
      url: `/api/slots/${deletedSlot.id}`,
    });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect(await listDay(app, '2027-01-05')).toEqual([
      {
        id: remainingSlot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T16:00:00.000Z',
        booked: false,
        guestName: null,
      },
    ]);
  });

  it('rejects deleting a booked slot with 409 and keeps the booking intact', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    await bookSlot(app, slot.id, 'Иван');

    const response = await app.inject({
      method: 'DELETE',
      url: `/api/slots/${slot.id}`,
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      error: { code: 'SLOT_BOOKED', message: 'Нельзя удалить занятый слот' },
    });
    expect(await listDay(app, '2027-01-05')).toEqual([
      {
        id: slot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T15:00:00.000Z',
        booked: true,
        guestName: 'Иван',
      },
    ]);
  });

  it('returns 404 when deleting a slot that does not exist', async () => {
    const response = await app.inject({
      method: 'DELETE',
      url: '/api/slots/999',
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: 'SLOT_NOT_FOUND', message: 'Слот не найден' },
    });
  });

  it('rejects a malformed slot id with 400', async () => {
    const response = await app.inject({
      method: 'DELETE',
      url: '/api/slots/abc',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_SLOT_ID',
        message: 'Идентификатор слота должен быть положительным числом',
      },
    });
  });

  it('allows only one of several parallel deletes of the same free slot to succeed', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const responses = await Promise.all(
      Array.from({ length: 3 }, () =>
        app.inject({ method: 'DELETE', url: `/api/slots/${slot.id}` }),
      ),
    );
    const statuses = responses.map((response) => response.statusCode).sort((a, b) => a - b);

    expect(statuses).toEqual([204, 404, 404]);
  });
});
