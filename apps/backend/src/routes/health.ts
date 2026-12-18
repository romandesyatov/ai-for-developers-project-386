import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { checkDatabase } from '../db.js';

export const registerHealthRoutes = (app: FastifyInstance, db: DatabaseSync): void => {
  app.get('/api/health', async () => ({
    status: 'ok',
    db: checkDatabase(db) ? 'ok' : 'error',
  }));
};
