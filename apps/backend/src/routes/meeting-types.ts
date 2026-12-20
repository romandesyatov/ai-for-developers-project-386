import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';

interface MeetingTypeRow {
  id: number;
  name: string;
  duration_minutes: number;
}

interface MeetingTypeResponse {
  id: number;
  name: string;
  durationMinutes: number;
}

interface MeetingTypeInput {
  name: string;
  durationMinutes: number;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

type ParseResult = { ok: true; value: MeetingTypeInput } | { ok: false; error: ErrorBody['error'] };

const toResponse = (row: MeetingTypeRow): MeetingTypeResponse => ({
  id: row.id,
  name: row.name,
  durationMinutes: row.duration_minutes,
});

const invalid = (code: string, message: string): ParseResult => ({
  ok: false,
  error: { code, message },
});

const parseInput = (body: unknown): ParseResult => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return invalid('INVALID_BODY', 'Тело запроса должно быть объектом');
  }

  const { name, durationMinutes } = body as Record<string, unknown>;

  if (typeof name !== 'string' || name.trim() === '') {
    return invalid('INVALID_NAME', 'Название типа встречи не может быть пустым');
  }

  if (
    typeof durationMinutes !== 'number' ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return invalid('INVALID_DURATION', 'Длительность должна быть положительным целым числом минут');
  }

  return { ok: true, value: { name: name.trim(), durationMinutes } };
};

export const registerMeetingTypesRoutes = (app: FastifyInstance, db: DatabaseSync): void => {
  app.get('/api/meeting-types', async () => {
    const rows = db
      .prepare(
        'SELECT id, name, duration_minutes FROM meeting_types WHERE archived = 0 ORDER BY id',
      )
      .all() as unknown as MeetingTypeRow[];

    return rows.map(toResponse);
  });

  app.post('/api/meeting-types', async (request, reply) => {
    const parsed = parseInput(request.body);

    if (!parsed.ok) {
      return reply.code(400).send({ error: parsed.error });
    }

    const { name, durationMinutes } = parsed.value;
    const result = db
      .prepare('INSERT INTO meeting_types (name, duration_minutes) VALUES (?, ?)')
      .run(name, durationMinutes);

    const created: MeetingTypeResponse = {
      id: Number(result.lastInsertRowid),
      name,
      durationMinutes,
    };

    return reply.code(201).send(created);
  });
};
