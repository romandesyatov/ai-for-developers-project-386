import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  archiveMeetingType,
  createBooking,
  createMeetingType,
  createSlot,
  createTestApp,
  useFixedTime,
  type MeetingType,
  type TestContext,
} from './helpers.js';

describe('meeting type archiving API', () => {
  let context: TestContext;

  beforeEach(async () => {
    useFixedTime('2027-01-05T13:00:00.000Z');
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
    vi.useRealTimers();
  });

  const deleteMeetingType = (meetingType: MeetingType) =>
    context.app.inject({
      method: 'DELETE',
      url: `/api/meeting-types/${meetingType.id}`,
    });

  it('archives a meeting type so it disappears from owner and guest lists', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-05T10:00');

    const deleteResponse = await deleteMeetingType(meetingType);

    expect(deleteResponse.statusCode).toBe(204);

    const ownerList = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });
    expect(ownerList.statusCode).toBe(200);
    expect(ownerList.json()).toEqual([]);

    const guestList = await context.app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });
    expect(guestList.statusCode).toBe(200);
    expect(guestList.json()).toEqual([]);
  });

  it('deletes free slots of an archived type and keeps booked slots with the archived type details', async () => {
    const archivedType = await createMeetingType(context.app, 'Консультация', 45);
    const otherType = await createMeetingType(context.app, 'Созвон', 30);
    const freeSlot = await createSlot(context.app, archivedType.id, '2027-01-05T09:00');
    const bookedSlot = await createSlot(context.app, archivedType.id, '2027-01-05T10:00');
    const otherSlot = await createSlot(context.app, otherType.id, '2027-01-05T11:00');
    await createBooking(context.app, bookedSlot.id, 'Иван');

    const deleteResponse = await deleteMeetingType(archivedType);

    expect(deleteResponse.statusCode).toBe(204);

    const daySlots = await context.app.inject({ method: 'GET', url: '/api/slots?date=2027-01-05' });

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

    const availableSlots = await context.app.inject({
      method: 'GET',
      url: `/api/slots?date=2027-01-05&meetingTypeId=${archivedType.id}&available=true`,
    });
    expect(availableSlots.json()).toEqual([]);
  });

  it('rejects choosing an archived meeting type for a new slot', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await archiveMeetingType(context.app, meetingType.id);

    const response = await context.app.inject({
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
    const archivedType = await createMeetingType(context.app, 'Консультация', 60);
    const otherType = await createMeetingType(context.app, 'Созвон', 30);
    await createSlot(context.app, archivedType.id, '2027-01-05T10:00');

    const deleteResponse = await deleteMeetingType(archivedType);
    expect(deleteResponse.statusCode).toBe(204);

    const response = await context.app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: otherType.id, start: '2027-01-05T10:00' },
    });

    expect(response.statusCode).toBe(201);
  });

  it('returns 404 for an unknown meeting type and 400 for an invalid identifier', async () => {
    const unknown = await context.app.inject({ method: 'DELETE', url: '/api/meeting-types/999' });
    const invalid = await context.app.inject({ method: 'DELETE', url: '/api/meeting-types/abc' });
    const zero = await context.app.inject({ method: 'DELETE', url: '/api/meeting-types/0' });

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
