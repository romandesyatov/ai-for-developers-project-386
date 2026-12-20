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

describe('owner bookings overview API', () => {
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

  it('lists all bookings with guest name, meeting type and slot time', async () => {
    const consultation = await createMeetingType(app, 'Консультация', 30);
    const teamCall = await createMeetingType(app, 'Созвон с командой', 60);
    const laterSlot = await createSlot(app, teamCall.id, '2027-01-05T11:00');
    const earlierSlot = await createSlot(app, consultation.id, '2027-01-05T10:00');
    const laterBooking = await bookSlot(app, laterSlot.id, 'Пётр');
    const earlierBooking = await bookSlot(app, earlierSlot.id, 'Иван');

    const response = await app.inject({ method: 'GET', url: '/api/bookings' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: earlierBooking.id,
        slotId: earlierSlot.id,
        guestName: 'Иван',
        meetingTypeId: consultation.id,
        meetingTypeName: 'Консультация',
        startUtc: '2027-01-05T15:00:00.000Z',
      },
      {
        id: laterBooking.id,
        slotId: laterSlot.id,
        guestName: 'Пётр',
        meetingTypeId: teamCall.id,
        meetingTypeName: 'Созвон с командой',
        startUtc: '2027-01-05T16:00:00.000Z',
      },
    ]);
  });

  it('includes bookings for slots of archived meeting types', async () => {
    const archivedType = await createMeetingType(app, 'Архивный тип', 30);
    const slot = await createSlot(app, archivedType.id, '2027-01-05T10:00');
    const booking = await bookSlot(app, slot.id, 'Иван');
    // Archiving via the API arrives in #35; set up the archived state directly for now.
    db.prepare('UPDATE meeting_types SET archived = 1 WHERE id = ?').run(archivedType.id);

    const response = await app.inject({ method: 'GET', url: '/api/bookings' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: booking.id,
        slotId: slot.id,
        guestName: 'Иван',
        meetingTypeId: archivedType.id,
        meetingTypeName: 'Архивный тип',
        startUtc: '2027-01-05T15:00:00.000Z',
      },
    ]);
  });

  it('shows a new guest booking in the list after confirmation', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const before = await app.inject({ method: 'GET', url: '/api/bookings' });
    expect(before.json()).toEqual([]);

    const booking = await bookSlot(app, slot.id, 'Анна');

    const after = await app.inject({ method: 'GET', url: '/api/bookings' });
    expect(after.statusCode).toBe(200);
    expect(after.json()).toEqual([
      {
        id: booking.id,
        slotId: slot.id,
        guestName: 'Анна',
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        startUtc: '2027-01-05T15:00:00.000Z',
      },
    ]);
  });

  it('keeps past bookings in the list', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    const booking = await bookSlot(app, slot.id, 'Иван');

    vi.setSystemTime(new Date('2027-01-06T13:00:00.000Z'));

    const response = await app.inject({ method: 'GET', url: '/api/bookings' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: booking.id,
        slotId: slot.id,
        guestName: 'Иван',
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        startUtc: '2027-01-05T15:00:00.000Z',
      },
    ]);
  });

  it('returns an empty list when no bookings exist', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const response = await app.inject({ method: 'GET', url: '/api/bookings' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });
});
