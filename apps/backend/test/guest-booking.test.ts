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

const bookSlot = async (app: FastifyInstance, slotId: number, guestName: string) =>
  app.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: { slotId, guestName },
  });

describe('guest booking API', () => {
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

  it('lists only meeting types with a free slot in the horizon as available', async () => {
    const available = await createMeetingType(app, 'Консультация', 30);
    const withoutSlots = await createMeetingType(app, 'Созвон без слотов', 30);
    const pastOnly = await createMeetingType(app, 'Прошедший тип', 30);

    await createSlot(app, available.id, '2027-01-05T10:00');
    await createSlot(app, pastOnly.id, '2027-01-05T09:00');
    expect(withoutSlots.id).toBeGreaterThan(0);

    vi.setSystemTime(new Date('2027-01-05T14:30:00.000Z'));

    const response = await app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([available]);
  });

  it('returns slots for an owner-timezone day with booking state', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const response = await app.inject({
      method: 'GET',
      url: '/api/slots?date=2027-01-05',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: slot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T15:00:00.000Z',
        booked: false,
        guestName: null,
      },
    ]);
  });

  it('hides booked and past slots when only available slots are requested for a meeting type', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const pastSlot = await createSlot(app, meetingType.id, '2027-01-05T09:00');
    const freeSlot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    const bookedSlot = await createSlot(app, meetingType.id, '2027-01-05T11:00');
    const booking = await bookSlot(app, bookedSlot.id, 'Иван');
    expect(booking.statusCode).toBe(201);

    vi.setSystemTime(new Date('2027-01-05T14:30:00.000Z'));

    const response = await app.inject({
      method: 'GET',
      url: `/api/slots?date=2027-01-05&meetingTypeId=${meetingType.id}&available=true`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: freeSlot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T15:00:00.000Z',
        booked: false,
        guestName: null,
      },
    ]);
    expect(pastSlot.id).not.toBe(freeSlot.id);
  });

  it('rejects a missing or invalid date when listing slots', async () => {
    const missing = await app.inject({ method: 'GET', url: '/api/slots' });
    const invalid = await app.inject({ method: 'GET', url: '/api/slots?date=2027-02-30' });

    expect(missing.statusCode).toBe(400);
    expect(missing.json()).toEqual({
      error: { code: 'INVALID_DATE', message: 'Дата должна быть в формате ГГГГ-ММ-ДД' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toEqual({
      error: { code: 'INVALID_DATE', message: 'Дата должна быть в формате ГГГГ-ММ-ДД' },
    });
  });

  it('books a free slot, trims the guest name and hides the slot from availability', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const response = await bookSlot(app, slot.id, '  Иван  ');

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(Number),
      slotId: slot.id,
      guestName: 'Иван',
    });

    const daySlots = await app.inject({ method: 'GET', url: '/api/slots?date=2027-01-05' });
    expect(daySlots.json()).toEqual([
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

    const availableSlots = await app.inject({
      method: 'GET',
      url: '/api/slots?date=2027-01-05&available=true',
    });
    expect(availableSlots.json()).toEqual([]);

    const availableTypes = await app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });
    expect(availableTypes.json()).toEqual([]);
  });

  it('returns 409 when the slot is already booked', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const first = await bookSlot(app, slot.id, 'Иван');
    const second = await bookSlot(app, slot.id, 'Пётр');

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(409);
    expect(second.json()).toEqual({
      error: { code: 'SLOT_ALREADY_BOOKED', message: 'Слот уже занят' },
    });
  });

  it('keeps a meeting type available while it still has a free slot', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const firstSlot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    await createSlot(app, meetingType.id, '2027-01-05T11:00');

    const booking = await bookSlot(app, firstSlot.id, 'Иван');
    expect(booking.statusCode).toBe(201);

    const availableTypes = await app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });

    expect(availableTypes.statusCode).toBe(200);
    expect(availableTypes.json()).toEqual([meetingType]);
  });

  it.each([
    ['an empty name', '', 'Имя гостя не может быть пустым'],
    ['a whitespace-only name', '   ', 'Имя гостя не может быть пустым'],
    [
      'a name longer than 100 characters',
      'а'.repeat(101),
      'Имя гостя не должно превышать 100 символов',
    ],
    ['a name with a newline', 'Иван\nПетров', 'Имя гостя не должно содержать управляющих символов'],
    ['a name with a tab', 'Иван\tПетров', 'Имя гостя не должно содержать управляющих символов'],
  ])('rejects %s with 400 and does not book the slot', async (_label, guestName, message) => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const response = await bookSlot(app, slot.id, guestName);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: { code: 'INVALID_GUEST_NAME', message },
    });

    const daySlots = await app.inject({ method: 'GET', url: '/api/slots?date=2027-01-05' });
    expect(daySlots.json()).toEqual([
      expect.objectContaining({ id: slot.id, booked: false, guestName: null }),
    ]);
  });

  it('accepts a guest name of exactly 100 characters', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    const guestName = 'а'.repeat(100);

    const response = await bookSlot(app, slot.id, guestName);

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(Number),
      slotId: slot.id,
      guestName,
    });
  });

  it('rejects a missing or unknown slot and a past slot', async () => {
    const missing = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: { guestName: 'Иван' },
    });
    const unknown = await bookSlot(app, 999, 'Иван');
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');
    vi.setSystemTime(new Date('2027-01-05T15:30:00.000Z'));
    const past = await bookSlot(app, slot.id, 'Иван');

    expect(missing.statusCode).toBe(400);
    expect(missing.json()).toEqual({
      error: { code: 'INVALID_SLOT_ID', message: 'Слот должен быть указан' },
    });
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toEqual({
      error: { code: 'SLOT_NOT_FOUND', message: 'Слот не найден' },
    });
    expect(past.statusCode).toBe(400);
    expect(past.json()).toEqual({
      error: { code: 'SLOT_IN_PAST', message: 'Нельзя записаться на прошедший слот' },
    });
  });

  it('rejects a non-object booking body with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      payload: [],
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: { code: 'INVALID_BODY', message: 'Тело запроса должно быть объектом' },
    });
  });

  it('allows exactly one booking when parallel requests try to book the same slot', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T10:00');

    const responses = await Promise.all(
      Array.from({ length: 5 }, (_, index) => bookSlot(app, slot.id, `Гость ${index + 1}`)),
    );
    const statuses = responses.map((response) => response.statusCode).sort((a, b) => a - b);

    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(
      responses
        .filter((response) => response.statusCode === 409)
        .every(
          (response) =>
            response.json().error.code === 'SLOT_ALREADY_BOOKED' &&
            response.json().error.message === 'Слот уже занят',
        ),
    ).toBe(true);
  });

  it('finds slots by calendar day in the owner timezone', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);
    const slot = await createSlot(app, meetingType.id, '2027-01-05T09:00');

    const sameDay = await app.inject({ method: 'GET', url: '/api/slots?date=2027-01-05' });
    const previousDay = await app.inject({ method: 'GET', url: '/api/slots?date=2027-01-04' });

    expect(sameDay.json()).toEqual([
      {
        id: slot.id,
        meetingTypeId: meetingType.id,
        meetingTypeName: 'Консультация',
        durationMinutes: 30,
        startUtc: '2027-01-05T14:00:00.000Z',
        booked: false,
        guestName: null,
      },
    ]);
    expect(previousDay.json()).toEqual([]);
  });
});
