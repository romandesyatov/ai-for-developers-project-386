import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMeetingType, fetchMeetingTypes, getApiUrl } from '../src/lib/api';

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

describe('meeting types API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads meeting types from the API', async () => {
    const meetingTypes = [{ id: 1, name: 'Консультация', durationMinutes: 30 }];
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => meetingTypes,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchMeetingTypes()).resolves.toEqual(meetingTypes);
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/meeting-types');
  });

  it('posts a new meeting type and returns the created one', async () => {
    const created = { id: 7, name: 'Разбор задачи', durationMinutes: 45 };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => created,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      createMeetingType({ name: 'Разбор задачи', durationMinutes: 45 }),
    ).resolves.toEqual(created);
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/meeting-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Разбор задачи', durationMinutes: 45 }),
    });
  });

  it('surfaces code and message from a validation error response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        error: {
          code: 'INVALID_NAME',
          message: 'Название типа встречи не может быть пустым',
        },
      }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(createMeetingType({ name: '', durationMinutes: 30 })).rejects.toMatchObject({
      code: 'INVALID_NAME',
      message: 'Название типа встречи не может быть пустым',
    });
  });
});
