import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createBooking,
  createMeetingType,
  createSlot,
  createTestApp,
  listDay,
  useFixedTime,
  type TestContext,
} from './helpers.js';

describe('owner day schedule API', () => {
  let context: TestContext;

  beforeEach(async () => {
    useFixedTime('2027-01-05T13:00:00.000Z');
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
    vi.useRealTimers();
  });

  it('returns all slots of the day including booked ones with guest names', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const freeSlot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    const bookedSlot = await createSlot(context.app, meetingType.id, '2027-01-05T11:00');
    await createBooking(context.app, bookedSlot.id, 'Иван');

    const slots = await listDay(context.app, '2027-01-05');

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
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const deletedSlot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    const remainingSlot = await createSlot(context.app, meetingType.id, '2027-01-05T11:00');

    const response = await context.app.inject({
      method: 'DELETE',
      url: `/api/slots/${deletedSlot.id}`,
    });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect(await listDay(context.app, '2027-01-05')).toEqual([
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
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    await createBooking(context.app, slot.id, 'Иван');

    const response = await context.app.inject({
      method: 'DELETE',
      url: `/api/slots/${slot.id}`,
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      error: { code: 'SLOT_BOOKED', message: 'Нельзя удалить занятый слот' },
    });
    expect(await listDay(context.app, '2027-01-05')).toEqual([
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
    const response = await context.app.inject({
      method: 'DELETE',
      url: '/api/slots/999',
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: 'SLOT_NOT_FOUND', message: 'Слот не найден' },
    });
  });

  it('rejects a malformed slot id with 400', async () => {
    const response = await context.app.inject({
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
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');

    const responses = await Promise.all(
      Array.from({ length: 3 }, () =>
        context.app.inject({ method: 'DELETE', url: `/api/slots/${slot.id}` }),
      ),
    );
    const statuses = responses.map((response) => response.statusCode).sort((a, b) => a - b);

    expect(statuses).toEqual([204, 404, 404]);
  });
});
