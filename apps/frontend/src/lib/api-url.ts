export const DEFAULT_API_URL = 'http://localhost:3001';

export const normalizeApiUrl = (value: string | undefined): string | undefined => {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed === '' ? undefined : trimmed.replace(/\/+$/, '');
};

export const resolveApiUrl = (path = '', configured?: string): string => {
  const baseUrl = (configured ?? DEFAULT_API_URL).replace(/\/+$/, '');
  const suffix = path.replace(/^\/+/, '');

  return suffix === '' ? baseUrl : `${baseUrl}/${suffix}`;
};

const readEnvVariable = (name: string): string | undefined => {
  const value: unknown = Reflect.get(process.env, name);

  return typeof value === 'string' ? value : undefined;
};

const buildTimeApiUrl = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL);

export const getApiUrl = (path = ''): string => {
  const runtimeApiUrl = normalizeApiUrl(readEnvVariable('NEXT_PUBLIC_API_URL'));

  return resolveApiUrl(path, runtimeApiUrl ?? buildTimeApiUrl);
};
