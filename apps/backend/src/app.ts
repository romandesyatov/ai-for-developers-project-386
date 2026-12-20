import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { config, type ScheduleConfig } from './config.js';
import { registerBookingsRoutes } from './routes/bookings.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerMeetingTypesRoutes } from './routes/meeting-types.js';
import { registerSlotsRoutes } from './routes/slots.js';

export const buildApp = async (
  db: DatabaseSync,
  schedule: ScheduleConfig = config.schedule,
): Promise<FastifyInstance> => {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  registerHealthRoutes(app, db);
  registerMeetingTypesRoutes(app, db, schedule);
  registerSlotsRoutes(app, db, schedule);
  registerBookingsRoutes(app, db);

  return app;
};
