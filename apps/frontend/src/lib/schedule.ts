import 'server-only';
import { IANAZone } from 'luxon';
import { buildOwnerHorizonDays } from './horizon';

const DEFAULT_OWNER_TIMEZONE = 'America/New_York';

const readEnvVariable = (name: string): string | undefined => {
  const value: unknown = Reflect.get(process.env, name);

  return typeof value === 'string' ? value : undefined;
};

export const getOwnerTimezone = (): string => {
  const value = readEnvVariable('OWNER_TIMEZONE')?.trim();

  if (value !== undefined && value !== '' && IANAZone.isValidZone(value)) {
    return value;
  }

  return DEFAULT_OWNER_TIMEZONE;
};

export const getOwnerHorizonDays = (): string[] => buildOwnerHorizonDays(getOwnerTimezone());

export const getNowMs = (): number => Date.now();
