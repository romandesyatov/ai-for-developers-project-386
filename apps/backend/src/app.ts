import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { registerHealthRoutes } from './routes/health.js';
import { registerMeetingTypesRoutes } from './routes/meeting-types.js';

export const buildApp = async (db: DatabaseSync): Promise<FastifyInstance> => {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  registerHealthRoutes(app, db);
  registerMeetingTypesRoutes(app, db);

  return app;
};
