import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { buildOwnerHorizonDays, HORIZON_DAYS } from '../src/lib/horizon';

describe('owner horizon days', () => {
  it('builds 14 calendar days in the owner timezone', () => {
    const now = DateTime.fromISO('2027-01-06T02:00:00.000Z');

    expect(buildOwnerHorizonDays('America/New_York', now)).toEqual([
      '2027-01-05',
      '2027-01-06',
      '2027-01-07',
      '2027-01-08',
      '2027-01-09',
      '2027-01-10',
      '2027-01-11',
      '2027-01-12',
      '2027-01-13',
      '2027-01-14',
      '2027-01-15',
      '2027-01-16',
      '2027-01-17',
      '2027-01-18',
    ]);
    expect(buildOwnerHorizonDays('America/New_York', now)).toHaveLength(HORIZON_DAYS);
  });

  it('starts on the next day in a timezone where the instant is already tomorrow', () => {
    const now = DateTime.fromISO('2027-01-06T02:00:00.000Z');
    const days = buildOwnerHorizonDays('UTC', now);

    expect(days[0]).toBe('2027-01-06');
    expect(days[13]).toBe('2027-01-19');
  });
});
