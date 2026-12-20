import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestContext } from './helpers.js';

describe('global HTTP errors', () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
  });

  it('returns the unified error envelope for malformed JSON', async () => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      headers: { 'content-type': 'application/json' },
      payload: '{"name": "Консультация",',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: {
        code: 'INVALID_BODY',
        message: 'Тело запроса должно быть корректным JSON',
      },
    });
  });

  it('returns the unified error envelope for an unknown route', async () => {
    const response = await context.app.inject({
      method: 'GET',
      url: '/api/does-not-exist',
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден' },
    });
  });

  it('returns the unified error envelope for an unsupported media type', async () => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      headers: { 'content-type': 'application/xml' },
      payload: '<meetingType />',
    });

    expect(response.statusCode).toBe(415);
    expect(response.json()).toEqual({
      error: {
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Неподдерживаемый тип содержимого',
      },
    });
  });
});
