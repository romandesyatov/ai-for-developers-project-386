import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestContext } from './helpers.js';

describe('meeting types API', () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
  });

  it('returns an empty list when no meeting types exist', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  it('creates a meeting type and lists it with name and duration', async () => {
    const createResponse = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: { name: 'Консультация', durationMinutes: 45 },
    });

    expect(createResponse.statusCode).toBe(201);
    const created = createResponse.json();
    expect(created).toEqual({
      id: expect.any(Number),
      name: 'Консультация',
      durationMinutes: 45,
    });

    const listResponse = await context.app.inject({ method: 'GET', url: '/api/meeting-types' });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual([created]);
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
});
