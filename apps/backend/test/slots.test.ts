import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import type { ScheduleConfig } from '../src/config.js';
import { createDatabase } from '../src/db.js';

const createMeetingType = async (app: FastifyInstance, name: string, durationMinutes: number) => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/meeting-types',
    payload: { name, durationMinutes },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as { id: number };
};

describe('slots API', () => {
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

  const restartWithSchedule = async (schedule: ScheduleConfig) => {
    await app.close();
    db.close();
    db = createDatabase(':memory:');
    app = await buildApp(db, schedule);
    await app.ready();
  };

  it('creates a slot at an arbitrary minute within working hours', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 45);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T10:17' },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(Number),
      meetingTypeId: meetingType.id,
      startUtc: '2027-01-05T15:17:00.000Z',
    });
  });

  it.each([
    ['before the working day starts', '08:59', 'SLOT_OUTSIDE_WORKING_HOURS'],
    ['ending after the working day ends', '17:16', 'SLOT_OUTSIDE_WORKING_HOURS'],
  ])('rejects a slot %s with 400', async (_label, start, code) => {
    const meetingType = await createMeetingType(app, 'Консультация', 45);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: `2027-01-05T${start}` },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code,
        message: 'Слот должен полностью укладываться в рабочие часы владельца',
      },
    });
  });

  it('accepts slots starting at 09:00 and ending exactly at 18:00', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 45);

    const first = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T09:00' },
    });
    const last = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T17:15' },
    });

    expect(first.statusCode).toBe(201);
    expect(last.statusCode).toBe(201);
  });

  it('rejects a slot in the past with 400', async () => {
    vi.setSystemTime(new Date('2027-01-05T16:00:00.000Z'));
    const meetingType = await createMeetingType(app, 'Консультация', 45);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T10:30' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: { code: 'SLOT_IN_PAST', message: 'Нельзя создать слот в прошлом' },
    });
  });

  it('accepts a slot on the 14th day and rejects a slot beyond the horizon', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 45);

    const lastDay = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-18T09:00' },
    });
    const beyond = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-19T09:00' },
    });

    expect(lastDay.statusCode).toBe(201);
    expect(beyond.statusCode).toBe(400);
    expect(beyond.json()).toEqual({
      error: {
        code: 'SLOT_OUTSIDE_HORIZON',
        message: 'Слот выходит за пределы 14-дневного горизонта',
      },
    });
  });

  it('calculates calendar day boundaries in the owner timezone', async () => {
    vi.setSystemTime(new Date('2027-01-05T03:00:00.000Z'));
    const meetingType = await createMeetingType(app, 'Консультация', 45);

    const ownerLastDay = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-17T09:00' },
    });
    const nextDay = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-18T09:00' },
    });

    expect(ownerLastDay.statusCode).toBe(201);
    expect(nextDay.statusCode).toBe(400);
    expect(nextDay.json()).toEqual({
      error: {
        code: 'SLOT_OUTSIDE_HORIZON',
        message: 'Слот выходит за пределы 14-дневного горизонта',
      },
    });
  });

  it('rejects a slot overlapping an existing slot of another meeting type', async () => {
    const firstType = await createMeetingType(app, 'Консультация', 60);
    const secondType = await createMeetingType(app, 'Короткий звонок', 30);
    const existing = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: firstType.id, start: '2027-01-05T10:00' },
    });
    expect(existing.statusCode).toBe(201);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: secondType.id, start: '2027-01-05T10:45' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'SLOT_OVERLAP',
        message: 'Слот пересекается с существующим слотом',
      },
    });
  });

  it('accepts slots that touch an existing slot without overlapping', async () => {
    const meetingType = await createMeetingType(app, 'Консультация', 45);
    const existing = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T10:00' },
    });
    expect(existing.statusCode).toBe(201);

    const before = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T09:15' },
    });
    const after = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T10:45' },
    });

    expect(before.statusCode).toBe(201);
    expect(after.statusCode).toBe(201);
  });

  it('rejects a non-existent local time during the spring DST transition', async () => {
    vi.setSystemTime(new Date('2027-03-13T12:00:00.000Z'));
    await restartWithSchedule({
      timezone: 'America/New_York',
      workdayStart: '01:00',
      workdayEnd: '04:00',
    });
    const meetingType = await createMeetingType(app, 'Консультация', 30);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-03-14T02:30' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'SLOT_NON_EXISTENT_LOCAL_TIME',
        message: 'Указанное местное время не существует из-за перехода на летнее время',
      },
    });
  });

  it('resolves an ambiguous local time during the autumn DST transition to the earlier instant', async () => {
    vi.setSystemTime(new Date('2027-11-06T12:00:00.000Z'));
    await restartWithSchedule({
      timezone: 'America/New_York',
      workdayStart: '01:00',
      workdayEnd: '03:00',
    });
    const meetingType = await createMeetingType(app, 'Консультация', 30);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-11-07T01:30' },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(Number),
      meetingTypeId: meetingType.id,
      startUtc: '2027-11-07T05:30:00.000Z',
    });
  });

  it('treats the earlier instant of an ambiguous local time as the slot start', async () => {
    vi.setSystemTime(new Date('2027-11-07T06:15:00.000Z'));
    await restartWithSchedule({
      timezone: 'America/New_York',
      workdayStart: '01:00',
      workdayEnd: '03:00',
    });
    const meetingType = await createMeetingType(app, 'Консультация', 30);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-11-07T01:30' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: { code: 'SLOT_IN_PAST', message: 'Нельзя создать слот в прошлом' },
    });
  });

  it('uses the configured owner timezone and working hours', async () => {
    vi.setSystemTime(new Date('2027-01-05T06:00:00.000Z'));
    await restartWithSchedule({
      timezone: 'Europe/Berlin',
      workdayStart: '08:00',
      workdayEnd: '12:00',
    });
    const meetingType = await createMeetingType(app, 'Консультация', 60);

    const accepted = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T08:15' },
    });
    const tooEarly = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T07:59' },
    });
    const tooLate = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T11:15' },
    });
    const exactEnd = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start: '2027-01-05T11:00' },
    });

    expect(accepted.statusCode).toBe(201);
    expect(accepted.json()).toEqual({
      id: expect.any(Number),
      meetingTypeId: meetingType.id,
      startUtc: '2027-01-05T07:15:00.000Z',
    });
    expect(tooEarly.statusCode).toBe(400);
    expect(tooEarly.json()).toEqual({
      error: {
        code: 'SLOT_OUTSIDE_WORKING_HOURS',
        message: 'Слот должен полностью укладываться в рабочие часы владельца',
      },
    });
    expect(tooLate.statusCode).toBe(400);
    expect(tooLate.json()).toEqual({
      error: {
        code: 'SLOT_OUTSIDE_WORKING_HOURS',
        message: 'Слот должен полностью укладываться в рабочие часы владельца',
      },
    });
    expect(exactEnd.statusCode).toBe(201);
  });

  it.each([
    ['2027-01-05 10:00', 'INVALID_START'],
    ['2027-02-30T10:00', 'INVALID_START'],
    ['2027-01-05T24:00', 'INVALID_START'],
  ])('rejects malformed start %s with 400', async (start, code) => {
    const meetingType = await createMeetingType(app, 'Консультация', 30);

    const response = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: meetingType.id, start },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code,
        message: 'Дата и время начала должны быть в формате ГГГГ-ММ-ДДTЧЧ:ММ',
      },
    });
  });

  it('rejects a missing meeting type with 400 and an unknown one with 404', async () => {
    const missing = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { start: '2027-01-05T10:00' },
    });
    const unknown = await app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: 999, start: '2027-01-05T10:00' },
    });

    expect(missing.statusCode).toBe(400);
    expect(missing.json()).toEqual({
      error: { code: 'INVALID_MEETING_TYPE', message: 'Тип встречи должен быть указан' },
    });
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toEqual({
      error: { code: 'MEETING_TYPE_NOT_FOUND', message: 'Тип встречи не найден' },
    });
  });
});
