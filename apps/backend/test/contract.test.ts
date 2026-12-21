import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bookSlot,
  createMeetingType,
  createSlot,
  createTestApp,
  useFixedTime,
  type TestContext,
} from './helpers.js';

interface OpenApiSchema {
  $ref?: string;
  [key: string]: unknown;
}

interface OpenApiResponse {
  content?: {
    'application/json'?: {
      schema?: OpenApiSchema;
    };
  };
}

interface OpenApiOperation {
  requestBody?: {
    content?: {
      'application/json'?: {
        schema?: OpenApiSchema;
      };
    };
  };
  responses: Record<string, OpenApiResponse>;
}

interface OpenApiDocument {
  paths: Record<string, Record<string, OpenApiOperation>>;
  components: {
    schemas: Record<string, OpenApiSchema>;
  };
}

const openApi = JSON.parse(
  readFileSync(new URL('../../../api/openapi.json', import.meta.url), 'utf8'),
) as OpenApiDocument;

const ajv = new Ajv2020({ strict: false, allErrors: true });
ajv.addSchema({ $id: 'openapi', components: openApi.components });

const resolveRefs = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(resolveRefs);
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        key === '$ref' && typeof entry === 'string' && entry.startsWith('#/')
          ? `openapi${entry}`
          : resolveRefs(entry),
      ]),
    );
  }

  return value;
};

const compileSchema = (schema: OpenApiSchema): ((data: unknown) => boolean) => {
  const validate = ajv.compile(resolveRefs(schema) as object);

  return (data: unknown): boolean => {
    const valid = validate(data);

    if (!valid) {
      throw new Error(JSON.stringify(validate.errors, null, 2));
    }

    return true;
  };
};

const operationFor = (method: string, path: string): OpenApiOperation => {
  const operation = openApi.paths[path]?.[method.toLowerCase()];

  expect(operation, `${method} ${path} must be described in OpenAPI`).toBeDefined();

  return operation!;
};

const expectRequestMatchesContract = (method: string, path: string, payload: unknown): void => {
  const schema = operationFor(method, path).requestBody?.content?.['application/json']?.schema;

  expect(schema, `${method} ${path} request schema`).toBeDefined();
  expect(compileSchema(schema!)(payload)).toBe(true);
};

const expectResponseMatchesContract = (
  method: string,
  path: string,
  statusCode: number,
  body: unknown,
): void => {
  const response = operationFor(method, path).responses[String(statusCode)];

  expect(response, `${statusCode} response for ${method} ${path}`).toBeDefined();

  if (statusCode === 204) {
    expect(body).toBeUndefined();
    return;
  }

  const schema = response?.content?.['application/json']?.schema;

  expect(schema, `${statusCode} response schema for ${method} ${path}`).toBeDefined();
  expect(compileSchema(schema!)(body)).toBe(true);
};

describe('booking API contract', () => {
  let context: TestContext;

  beforeEach(async () => {
    useFixedTime('2027-01-05T13:00:00.000Z');
    context = await createTestApp();
  });

  afterEach(async () => {
    await context.close();
    vi.useRealTimers();
  });

  it('matches OpenAPI for a successful booking', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    const payload = { slotId: slot.id, guestName: 'Иван' };

    expectRequestMatchesContract('POST', '/api/bookings', payload);

    const response = await bookSlot(context.app, payload.slotId, payload.guestName);
    const body = response.json();

    expect(response.statusCode).toBe(201);
    expectResponseMatchesContract('POST', '/api/bookings', response.statusCode, body);
    expect(Object.keys(body).sort()).toEqual(['guestName', 'id', 'slotId']);
    expect(body).toEqual({
      id: expect.any(Number),
      slotId: slot.id,
      guestName: 'Иван',
    });
  });

  it('matches OpenAPI for invalid booking data', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    const payload = { slotId: slot.id, guestName: '   ' };

    expectRequestMatchesContract('POST', '/api/bookings', payload);

    const response = await bookSlot(context.app, payload.slotId, payload.guestName);
    const body = response.json();

    expect(response.statusCode).toBe(400);
    expectResponseMatchesContract('POST', '/api/bookings', response.statusCode, body);
    expect(body).toEqual({
      error: {
        code: 'INVALID_GUEST_NAME',
        message: 'Имя гостя не может быть пустым',
      },
    });
  });

  it('matches OpenAPI when the slot is already booked', async () => {
    const meetingType = await createMeetingType(context.app, 'Консультация', 30);
    const slot = await createSlot(context.app, meetingType.id, '2027-01-05T10:00');
    const first = await bookSlot(context.app, slot.id, 'Иван');

    expect(first.statusCode).toBe(201);
    expectResponseMatchesContract('POST', '/api/bookings', first.statusCode, first.json());

    const payload = { slotId: slot.id, guestName: 'Пётр' };
    expectRequestMatchesContract('POST', '/api/bookings', payload);

    const second = await bookSlot(context.app, payload.slotId, payload.guestName);
    const body = second.json();

    expect(second.statusCode).toBe(409);
    expectResponseMatchesContract('POST', '/api/bookings', second.statusCode, body);
    expect(body).toEqual({
      error: {
        code: 'SLOT_ALREADY_BOOKED',
        message: 'Слот уже занят',
      },
    });
  });
});
