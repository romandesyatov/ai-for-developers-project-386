import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, useFixedTime, type TestContext } from './helpers.js';

describe('meeting types API', () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
    vi.useRealTimers();
  });

  it('returns an empty list when no meeting types exist', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  it('creates a meeting type with description and lists it', async () => {
    const createResponse = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: {
        name: 'Консультация',
        description: '  Разберём задачу и наметим план  ',
        durationMinutes: 45,
      },
    });

    expect(createResponse.statusCode).toBe(201);
    const created = createResponse.json();
    expect(created).toEqual({
      id: expect.any(Number),
      name: 'Консультация',
      description: 'Разберём задачу и наметим план',
      durationMinutes: 45,
    });

    const listResponse = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual([created]);
  });

  it('stores an empty description when it is omitted or blank', async () => {
    const withoutDescription = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Созвон', durationMinutes: 30 },
    });
    const blankDescription = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Разбор', description: '   ', durationMinutes: 60 },
    });

    expect(withoutDescription.statusCode).toBe(201);
    expect(withoutDescription.json()).toEqual({
      id: expect.any(Number),
      name: 'Созвон',
      description: '',
      durationMinutes: 30,
    });
    expect(blankDescription.statusCode).toBe(201);
    expect(blankDescription.json()).toEqual({
      id: expect.any(Number),
      name: 'Разбор',
      description: '',
      durationMinutes: 60,
    });
  });

  it('returns description in available meeting types', async () => {
    useFixedTime('2027-01-05T13:00:00.000Z');
    const createResponse = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Консультация', description: 'Короткий разбор', durationMinutes: 30 },
    });
    const created = createResponse.json();
    const slotResponse = await context.app.inject({
      method: 'POST',
      url: '/api/slots',
      payload: { meetingTypeId: created.id, start: '2027-01-05T10:00' },
    });

    expect(slotResponse.statusCode).toBe(201);

    const availableResponse = await context.app.inject({
      method: 'GET',
      url: '/api/meeting-types?available=true',
    });

    expect(availableResponse.statusCode).toBe(200);
    expect(availableResponse.json()).toEqual([created]);
  });

  it.each([
    ['an empty name', { name: '', durationMinutes: 30 }],
    ['a whitespace-only name', { name: '   ', durationMinutes: 30 }],
  ])('rejects %s with 400 and does not add the type', async (_label, payload) => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_NAME',
        message: 'Название типа встречи не может быть пустым',
      },
    });

    const listResponse = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });
    expect(listResponse.json()).toEqual([]);
  });

  it.each([
    ['zero', 0],
    ['a negative value', -15],
    ['a fractional value', 15.5],
  ])('rejects %s duration with 400 and does not add the type', async (_label, durationMinutes) => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Созвон', durationMinutes },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_DURATION',
        message: 'Длительность должна быть положительным целым числом минут',
      },
    });

    const listResponse = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });
    expect(listResponse.json()).toEqual([]);
  });

  it('rejects a non-string description with 400', async () => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Созвон', description: 42, durationMinutes: 30 },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_DESCRIPTION',
        message: 'Описание должно быть строкой',
      },
    });

    const listResponse = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });
    expect(listResponse.json()).toEqual([]);
  });

  it('rejects a description longer than 500 characters with 400', async () => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Созвон', description: 'а'.repeat(501), durationMinutes: 30 },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_DESCRIPTION',
        message: 'Описание не должно превышать 500 символов',
      },
    });

    const listResponse = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });
    expect(listResponse.json()).toEqual([]);
  });
});
