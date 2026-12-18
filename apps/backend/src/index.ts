import { buildApp } from './app.js';
import { config } from './config.js';
import { createDatabase } from './db.js';

const db = createDatabase(config.databasePath);
const app = await buildApp(db);

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}
