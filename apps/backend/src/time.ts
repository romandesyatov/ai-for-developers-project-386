import { DateTime } from 'luxon';

export const HORIZON_DAYS = 14;
export const MILLISECONDS_PER_MINUTE = 60_000;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface Interval {
  startMs: number;
  endMs: number;
}

export const calendarDayNumber = (date: DateTime): number =>
  Date.UTC(date.year, date.month - 1, date.day) / 86_400_000;

export const toUtcIso = (date: DateTime): string => {
  const iso = date.toUTC().toISO();

  if (iso === null) {
    throw new Error('Invalid DateTime');
  }

  return iso;
};

export const slotInterval = (startUtc: string, durationMinutes: number): Interval => {
  const startMs = Date.parse(startUtc);

  return { startMs, endMs: startMs + durationMinutes * MILLISECONDS_PER_MINUTE };
};

export const intervalsOverlap = (first: Interval, second: Interval): boolean =>
  first.startMs < second.endMs && first.endMs > second.startMs;

export const toMinutesOfDay = (value: string): number => {
  const match = TIME_PATTERN.exec(value);

  if (!match) {
    throw new Error(`Invalid time: ${value}`);
  }

  return Number(match[1]) * 60 + Number(match[2]);
};
