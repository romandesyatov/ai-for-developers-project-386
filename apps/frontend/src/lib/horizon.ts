import { DateTime } from 'luxon';

export const HORIZON_DAYS = 14;

const toIsoDate = (date: DateTime): string => {
  const isoDate = date.toISODate();

  if (isoDate === null) {
    throw new Error('Invalid date');
  }

  return isoDate;
};

export const buildOwnerHorizonDays = (
  timezone: string,
  now: DateTime = DateTime.now(),
): string[] => {
  const today = now.setZone(timezone).startOf('day');

  return Array.from({ length: HORIZON_DAYS }, (_, offset) =>
    toIsoDate(today.plus({ days: offset })),
  );
};

export const isOwnerCalendarDay = (value: string): boolean => {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = DateTime.fromISO(value, { zone: 'utc' });

  return parsed.isValid && parsed.toISODate() === value;
};
