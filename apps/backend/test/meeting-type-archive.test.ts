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
  return response.json() as { id: number; slotId: number; guestName: string };
};

describe('meeting type archiving API', () => {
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

  it('archives a meeting type so it disappears from owner and guest lists', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const deleteResponse = await app.inject({
      method: 'DELETE',
      url: `/api/meeting-types/${meetingType.id}`,
    });

    expect(deleteResponse.statusCode).toBe(204);

    const ownerList = await app.inject({ method: 'GET', url: '/api/meeting-types' });
    expect(ownerList.statusCode).toBe(200);
    expect(ownerList.json()).toEqual([]);

    const guestList = await app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });
    expect(guestList.statusCode).toBe(200);
    expect(guestList.json()).toEqual([]);
  });

  it('deletes free slots of an archived type and keeps booked slots with the archived type details', async () => {
    const archivedType = await createMeetingType(app, 'Консультация', 45);
    const otherType = await createMeetingType(app, 'Созвон', 30);
    const freeSlot = await createSlot(app, archivedType.id, '2027-01-05T09:00');
    const bookedSlot = await createSlot(app, archivedType.id, '2027-01-05T10:00');
    const otherSlot = await createSlot(app, otherType.id, '2027-01-05T11:00');
    await bookSlot(app, bookedSlot.id, 'Иван');

    const deleteResponse = await app.inject({
      method: 'DELETE',
      url: `/api/meeting-types/${archivedType.id}`,
    });

    expect(deleteResponse.statusCode).toBe(204);

    const daySlots = await app.inject({ method: 'GET', url: '/api/slots?date=2027-01-05' });

    expect(daySlots.statusCode).toBe(200);
    expect(daySlots.json()).toEqual([
      {
        id: bookedSlot.id,
        meetingTypeId: archivedType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 45,
        startUtc: '2027-01-05T15:00:00.000Z',
        booked: true,
        guestName: 'Иван',
      },
      {
        id: otherSlot.id,
        meetingTypeId: otherType.id,
        meetingTypeName: 'Созвон',
        durationMinutes: 30,
        startUtc: '2027-01-05T16:00:00.000Z',
        booked: false,
        guestName: null,
      },
    ]);
    expect(daySlots.json()).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: freeSlot.id })]),
    );

    const availableSlots = await app.inject({
      method: 'GET',
      url: `/api/slots?date=2027-01-05&meetingTypeId=${archivedType.id}&available=true`,
    });
    expect(availableSlots.json()).toEqual([]);
  });

  it('rejects choosing an archived meeting type for a new slot', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    await app.inject({ method: 'DELETE', url: `/api/meeting-types/${meetingType.id}` });

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T10:00' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'MEETING_TYPE_ARCHIVED',
        message: 'Тип встречи архивирован и недоступен для новых слотов',
      },
    });
  });

  it('frees the time of deleted free slots for new slots of other types', async () => {
    const archivedType = await createMeetingType(app, 'Консультация', 60);
    const otherType = await createMeetingType(app, 'Созвон', 30);
    await createSlot(app, archivedType.id, '2027-01-05T10:00');

    const deleteResponse = await app.inject({
      method: 'DELETE',
      url: `/api/meeting-types/${archivedType.id}`,
    });
    expect(deleteResponse.statusCode).toBe(204);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: otherType.id, start: '2027-01-05T10:00' },
    });

    expect(response.statusCode).toBe(201);
  });

  it('returns 404 for an unknown meeting type and 400 for an invalid identifier', async () => {
    const unknown = await app.inject({ method: 'DELETE', url: '/api/meeting-types/999' });
    const invalid = await app.inject({ method: 'DELETE', url: '/api/meeting-types/abc' });
    const zero = await app.inject({ method: 'DELETE', url: '/api/meeting-types/0' });

    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toEqual({
      error: { code: 'MEETING_TYPE_NOT_FOUND', message: 'Тип встречи не найден' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toEqual({
      error: {
        code: 'INVALID_MEETING_TYPE',
        message: 'Идентификатор типа встречи указан неверно',
      },
    });
    expect(zero.statusCode).toBe(400);
    expect(zero.json()).toEqual({
      error: {
        code: 'INVALID_MEETING_TYPE',
        message: 'Идентификатор типа встречи указан неверно',
      },
    });
  });
});
