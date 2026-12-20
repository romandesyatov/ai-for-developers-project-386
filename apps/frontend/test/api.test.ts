import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createBooking,
  createMeetingType,
  createSlot,
  deleteMeetingType,
  deleteSlot,
  fetchAvailableMeetingTypes,
  fetchBookings,
  fetchMeetingTypes,
  fetchSlots,
  getApiUrl,
} from '../src/lib/api';
import { buildRuntimeConfigScript } from '../src/lib/runtime-config';

const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
const runtimeGlobal = globalThis as typeof globalThis & {
  __CALL_CALENDAR_CONFIG__?: { apiUrl: string };
};

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_API_URL;
  delete runtimeGlobal.__CALL_CALENDAR_CONFIG__;
});

afterEach(() => {
  delete runtimeGlobal.__CALL_CALENDAR_CONFIG__;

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

  it('prefers the runtime API url over the build-time value', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://build.example.com/';
    runtimeGlobal.__CALL_CALENDAR_CONFIG__ = { apiUrl: 'https://runtime.example.com/' };

    expect(getApiUrl('/api/health')).toBe('https://runtime.example.com/api/health');
  });

  it('applies the API url from the rendered runtime config script', () => {
    const script = buildRuntimeConfigScript('https://runtime.example.com/');

    new Function(script)();

    expect(getApiUrl('/api/health')).toBe('https://runtime.example.com/api/health');
  });

  it('escapes script-closing sequences in the runtime config script', () => {
    const apiUrl = 'https://example.com/</script><script>alert(1)</script>';
    const script = buildRuntimeConfigScript(apiUrl);

    expect(script.toLowerCase()).not.toContain('</script');

    new Function(script)();

    expect(getApiUrl()).toBe(apiUrl);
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

  it('deletes a meeting type through the API', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteMeetingType(7)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/meeting-types/7', {
      method: 'DELETE',
    });
  });

  it('surfaces the API message when deleting a meeting type fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({
        error: { code: 'MEETING_TYPE_NOT_FOUND', message: 'Тип встречи не найден' },
      }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteMeetingType(7)).rejects.toMatchObject({
      code: 'MEETING_TYPE_NOT_FOUND',
      message: 'Тип встречи не найден',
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

describe('slots API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts a new slot and returns the created one', async () => {
    const created = { id: 3, meetingTypeId: 1, startUtc: '2027-01-05T15:17:00.000Z' };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => created,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(createSlot({ meetingTypeId: 1, start: '2027-01-05T10:17' })).resolves.toEqual(
      created,
    );
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/slots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meetingTypeId: 1, start: '2027-01-05T10:17' }),
    });
  });

  it('surfaces code and message from a slot validation error', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        error: {
          code: 'SLOT_OUTSIDE_WORKING_HOURS',
          message: 'Слот должен полностью укладываться в рабочие часы владельца',
        },
      }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(createSlot({ meetingTypeId: 1, start: '2027-01-05T17:50' })).rejects.toMatchObject(
      {
        code: 'SLOT_OUTSIDE_WORKING_HOURS',
        message: 'Слот должен полностью укладываться в рабочие часы владельца',
      },
    );
  });

  it('deletes a free slot', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error('No content');
      },
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteSlot(3)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/slots/3', {
      method: 'DELETE',
    });
  });

  it('surfaces the API message when deleting a booked slot fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: { code: 'SLOT_BOOKED', message: 'Нельзя удалить занятый слот' },
      }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteSlot(3)).rejects.toMatchObject({
      code: 'SLOT_BOOKED',
      message: 'Нельзя удалить занятый слот',
    });
  });
});

describe('guest booking API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads only available meeting types', async () => {
    const meetingTypes = [{ id: 1, name: 'Консультация', durationMinutes: 30 }];
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => meetingTypes,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchAvailableMeetingTypes()).resolves.toEqual(meetingTypes);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/meeting-types?available=true',
    );
  });

  it('loads available slots for a day and meeting type', async () => {
    const slots = [
      {
        id: 5,
        meetingTypeId: 1,
        startUtc: '2027-01-05T15:00:00.000Z',
        booked: false,
        guestName: null,
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => slots,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchSlots('2027-01-05', { meetingTypeId: 1, availableOnly: true }),
    ).resolves.toEqual(slots);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/slots?date=2027-01-05&meetingTypeId=1&available=true',
    );
  });

  it('creates a booking and returns the confirmation payload', async () => {
    const created = { id: 9, slotId: 5, guestName: 'Иван' };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => created,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(createBooking({ slotId: 5, guestName: 'Иван' })).resolves.toEqual(created);
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slotId: 5, guestName: 'Иван' }),
    });
  });

  it('loads all bookings for the owner overview', async () => {
    const bookings = [
      {
        id: 9,
        slotId: 5,
        guestName: 'Иван',
        meetingTypeId: 1,
        meetingTypeName: 'Консультация',
        startUtc: '2027-01-05T15:00:00.000Z',
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => bookings,
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchBookings()).resolves.toEqual(bookings);
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/bookings');
  });

  it('surfaces the API message when the slot is already booked', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: { code: 'SLOT_ALREADY_BOOKED', message: 'Слот уже занят' },
      }),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(createBooking({ slotId: 5, guestName: 'Иван' })).rejects.toMatchObject({
      code: 'SLOT_ALREADY_BOOKED',
      message: 'Слот уже занят',
    });
  });
});
