import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getApiUrl } from '../src/lib/api';

const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_API_URL;
});

afterEach(() => {
  if (originalApiUrl === undefined) {
    delete process.env.NEXT_PUBLIC_API_URL;
  } else {
    process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

describe('getApiUrl', () => {
  it('uses the local backend by default', () => {
    expect(getApiUrl()).toBe('http://localhost:3001');
    expect(getApiUrl('/api/health')).toBe('http://localhost:3001/api/health');
  });

  it('uses the configured base url and normalizes slashes', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.example.com/';

    expect(getApiUrl('/api/health')).toBe('https://api.example.com/api/health');
  });
});
