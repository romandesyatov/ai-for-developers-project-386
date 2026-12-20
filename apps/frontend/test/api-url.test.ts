import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeApiUrl, resolveApiUrl } from '../src/lib/api-url';

describe('API URL configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('normalizes configured URLs', () => {
    expect(normalizeApiUrl(undefined)).toBeUndefined();
    expect(normalizeApiUrl('   ')).toBeUndefined();
    expect(normalizeApiUrl('https://api.example.com/')).toBe('https://api.example.com');
  });

  it('uses the local backend by default and normalizes slashes', () => {
    expect(resolveApiUrl()).toBe('http://localhost:3001');
    expect(resolveApiUrl('/api/health')).toBe('http://localhost:3001/api/health');
    expect(resolveApiUrl('api/health', 'https://api.example.com/')).toBe(
      'https://api.example.com/api/health',
    );
  });

  it('reads the runtime API URL from the server environment', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    vi.resetModules();
    const { getApiUrl } = await import('../src/lib/api-url');

    expect(getApiUrl('/api/health')).toBe('http://localhost:3001/api/health');

    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://runtime.example.com/');

    expect(getApiUrl('/api/health')).toBe('https://runtime.example.com/api/health');
  });
});
