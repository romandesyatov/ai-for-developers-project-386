const DEFAULT_API_URL = 'http://localhost:3001';

export const getApiUrl = (path = ''): string => {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, '');
  const suffix = path.replace(/^\/+/, '');

  return suffix === '' ? baseUrl : `${baseUrl}/${suffix}`;
};
