import { IANAZone } from 'luxon';

export interface ScheduleConfig {
  timezone: string;
  workdayStart: string;
  workdayEnd: string;
}

export interface AppConfig {
  host: string;
  port: number;
  databasePath: string;
  schedule: ScheduleConfig;
}

const DEFAULT_TIMEZONE = 'America/New_York';
const DEFAULT_WORKDAY_START = '09:00';
const DEFAULT_WORKDAY_END = '18:00';
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const parsePort = (value: string | undefined): number => {
  const port = Number.parseInt(value ?? '3001', 10);
  return Number.isInteger(port) && port > 0 ? port : 3001;
};

const parseTimezone = (value: string | undefined): string => {
  if (value !== undefined && value.trim() !== '' && IANAZone.isValidZone(value.trim())) {
    return value.trim();
  }
  return DEFAULT_TIMEZONE;
};

const parseTime = (value: string | undefined, fallback: string): string => {
  if (value !== undefined && TIME_PATTERN.test(value.trim())) {
    return value.trim();
  }
  return fallback;
};

export const config: AppConfig = {
  host: process.env.HOST ?? '127.0.0.1',
  port: parsePort(process.env.PORT),
  databasePath: process.env.DATABASE_PATH ?? 'data/calendar.sqlite',
  schedule: {
    timezone: parseTimezone(process.env.OWNER_TIMEZONE),
    workdayStart: parseTime(process.env.WORKING_HOURS_START, DEFAULT_WORKDAY_START),
    workdayEnd: parseTime(process.env.WORKING_HOURS_END, DEFAULT_WORKDAY_END),
  },
};
