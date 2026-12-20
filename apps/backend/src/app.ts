import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { config, type ScheduleConfig } from './config.js';
import { errorBody } from './http.js';
import { registerBookingsRoutes } from './routes/bookings.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerMeetingTypesRoutes } from './routes/meeting-types.js';
import { registerSlotsRoutes } from './routes/slots.js';

interface NormalizedError {
  statusCode: number;
  code: string;
  message: string;
}

const normalizeError = (error: unknown): NormalizedError => {
  const candidate = error as { statusCode?: unknown; code?: unknown; message?: unknown };
  const code = typeof candidate.code === 'string' ? candidate.code : undefined;
  const statusCode =
    typeof candidate.statusCode === 'number' &&
    candidate.statusCode >= 400 &&
    candidate.statusCode <= 599
      ? candidate.statusCode
      : 500;

  if (code === 'FST_ERR_CTP_INVALID_JSON_BODY' || code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
    return {
      statusCode: 400,
      code: 'INVALID_BODY',
      message: 'Тело запроса должно быть корректным JSON',
    };
  }

  if (code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE') {
    return {
      statusCode: 415,
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Неподдерживаемый тип содержимого',
    };
  }

  if (statusCode >= 500) {
    return {
      statusCode,
      code: 'INTERNAL_ERROR',
      message: 'Внутренняя ошибка сервера',
    };
  }

  if (statusCode === 404) {
    return { statusCode, code: 'NOT_FOUND', message: 'Маршрут не найден' };
  }

  return {
    statusCode,
    code: code ?? 'BAD_REQUEST',
    message:
      typeof candidate.message === 'string' && candidate.message !== ''
        ? candidate.message
        : 'Некорректный запрос',
  };
};

export const buildApp = async (
  db: DatabaseSync,
  schedule: ScheduleConfig = config.schedule,
): Promise<FastifyInstance> => {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.setErrorHandler((error, request, reply) => {
    const normalized = normalizeError(error);

    if (normalized.statusCode >= 500) {
      request.log.error({ err: error }, 'Unhandled request error');
    }

    return reply.code(normalized.statusCode).send(errorBody(normalized.code, normalized.message));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorBody('NOT_FOUND', 'Маршрут не найден')),
  );

  await app.register(cors, { origin: true });
  registerHealthRoutes(app, db);
  registerMeetingTypesRoutes(app, db, schedule);
  registerSlotsRoutes(app, db, schedule);
  registerBookingsRoutes(app, db);

  return app;
};
