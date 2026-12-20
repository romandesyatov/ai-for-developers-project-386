import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  archiveMeetingType,
  createBooking,
  createMeetingType,
  createSlot,
  createTestApp,
  useFixedTime,
  type TestContext,
} from './helpers.js';

describe('owner bookings overview API', () => {
  let context: TestContext;

  beforeEach(async () => {
    useFixedTime('2027-01-05T13:00:00.000Z');
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
    vi.useRealTimers();
  });

  it('lists all bookings with guest name, meeting type and slot time', async () => {
    const consultation = await createMeetingType(context.app, 'Консультация', 30);
    const teamCall = await createMeetingType(context.app, 'Созвон с командой', 60);
    const laterSlot = await createSlot(context.app, teamCall.id, '2027-01-05T11:00');
    const earlierSlot = await createSlot(context.app, consultation.id, '2027-01-05T10:00');
    const laterBooking = await createBooking(context.app, laterSlot.id, 'Пётр');
    const earlierBooking = await createBooking(context.app, earlierSlot.id, 'Иван');

    const response = await context.app.inject({ method: 'GET', url: '/api/bookings' });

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
    const archivedType = await createMeetingType(context.app, 'Архивный тип', 30);
    const slot = await createSlot(context.app, archivedType.id, '2027-01-05T10:00');
    const booking = await createBooking(context.app, slot.id, 'Иван');
    await archiveMeetingType(context.app, archivedType.id);

    const response = await context.app.inject({ method: 'GET', url: '/api/bookings' });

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
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');

    const before = await context.app.inject({ method: 'GET', url: '/api/bookings' });
    expect(before.json()).toEqual([]);

    const booking = await createBooking(context.app, slot.id, 'Анна');

    const after = await context.app.inject({ method: 'GET', url: '/api/bookings' });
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
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    const booking = await createBooking(context.app, slot.id, 'Иван');

    vi.setSystemTime(new Date('2027-01-06T13:00:00.000Z'));

    const response = await context.app.inject({ method: 'GET', url: '/api/bookings' });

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
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    await createSlot(context.app, meetingType.id, '2027-01-05T10:00');

    const response = await context.app.inject({ method: 'GET', url: '/api/bookings' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });
});
