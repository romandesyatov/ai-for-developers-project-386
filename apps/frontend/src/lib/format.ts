import { DateTime } from 'luxon';

export type SlotState = 'past' | 'current' | 'upcoming';

const parseInstant = (startUtc: string): DateTime => DateTime.fromISO(startUtc, { zone: 'utc' });

export const getBrowserTimeZone = (): string => DateTime.local().zoneName;

export const formatBrowserTime = (startUtc: string, timeZone: string): string =>
  parseInstant(startUtc).setZone(timeZone).toFormat('HH:mm');

export const formatBrowserDateTime = (startUtc: string, timeZone: string): string =>
  parseInstant(startUtc).setZone(timeZone).setLocale('ru').toFormat('d MMMM yyyy, HH:mm');

export const formatOwnerTime = (startUtc: string, timeZone: string): string =>
  parseInstant(startUtc).setZone(timeZone).toFormat('HH:mm');

export const formatOwnerDateTime = (startUtc: string, timeZone: string): string =>
  parseInstant(startUtc).setZone(timeZone).toFormat('dd.MM.yyyy, HH:mm');

export const formatDayLabel = (date: string): string =>
  DateTime.fromISO(date, { zone: 'utc' }).setLocale('ru').toFormat('d MMMM, ccc');

export const getSlotState = (
  startUtc: string,
  durationMinutes: number,
  nowMs: number,
): SlotState => {
  const startMs = parseInstant(startUtc).toMillis();
  const endMs = startMs + durationMinutes * 60_000;

  if (endMs <= nowMs) {
    return 'past';
  }

  if (startMs <= nowMs) {
    return 'current';
  }

  return 'upcoming';
};
