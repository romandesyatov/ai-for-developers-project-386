const parsePort = (value: string | undefined): number => {
  const port = Number.parseInt(value ?? '3001', 10);
  return Number.isInteger(port) && port > 0 ? port : 3001;
};

export const config = {
  host: process.env.HOST ?? '127.0.0.1',
  port: parsePort(process.env.PORT),
  databasePath: process.env.DATABASE_PATH ?? 'data/calendar.sqlite',
};
