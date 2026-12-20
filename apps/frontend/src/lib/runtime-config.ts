export const DEFAULT_API_URL = 'http://localhost:3001';
export const RUNTIME_CONFIG_GLOBAL = '__CALL_CALENDAR_CONFIG__';

export interface RuntimeConfig {
  apiUrl: string;
}

type GlobalWithRuntimeConfig = typeof globalThis & {
  __CALL_CALENDAR_CONFIG__?: RuntimeConfig;
};

export const normalizeApiUrl = (value: string | undefined): string | undefined => {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed === '' ? undefined : trimmed.replace(/\/+$/, '');
};

export const getRuntimeApiUrl = (): string | undefined => {
  const config = (globalThis as GlobalWithRuntimeConfig).__CALL_CALENDAR_CONFIG__;

  return typeof config?.apiUrl === 'string' ? normalizeApiUrl(config.apiUrl) : undefined;
};

const readEnvVariable = (name: string): string | undefined => {
  const value: unknown = Reflect.get(process.env, name);

  return typeof value === 'string' ? value : undefined;
};

export const readEnvApiUrl = (): string | undefined =>
  normalizeApiUrl(readEnvVariable('NEXT_PUBLIC_API_URL'));

export const buildRuntimeConfigScript = (apiUrl: string): string => {
  const config: RuntimeConfig = { apiUrl: normalizeApiUrl(apiUrl) ?? DEFAULT_API_URL };
  const payload = JSON.stringify(config)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  return `window.${RUNTIME_CONFIG_GLOBAL}=${payload};`;
};
