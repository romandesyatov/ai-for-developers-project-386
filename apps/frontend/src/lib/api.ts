import 'server-only';
import { getApiUrl } from './api-url';

const FALLBACK_ERROR_MESSAGE = 'Не удалось выполнить запрос';

export interface MeetingType {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
}

export interface CreateMeetingTypeInput {
  name: string;
  description: string;
  durationMinutes: number;
}

export interface SlotListItem {
  id: number;
  meetingTypeId: number;
  meetingTypeName: string;
  durationMinutes: number;
  startUtc: string;
  booked: boolean;
  guestName: string | null;
}

export interface CreatedSlot {
  id: number;
  meetingTypeId: number;
  startUtc: string;
}

export interface CreateSlotInput {
  meetingTypeId: number;
  start: string;
}

export interface FetchSlotsOptions {
  meetingTypeId?: number;
  availableOnly?: boolean;
}

export interface Booking {
  id: number;
  slotId: number;
  guestName: string;
}

export interface CreateBookingInput {
  slotId: number;
  guestName: string;
}

export interface BookingOverview extends Booking {
  meetingTypeId: number;
  meetingTypeName: string;
  startUtc: string;
}

export class ApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

const toApiError = async (response: Response): Promise<ApiError> => {
  try {
    const payload = (await response.json()) as {
      error?: { code?: unknown; message?: unknown };
    };
    const code = typeof payload.error?.code === 'string' ? payload.error.code : 'UNKNOWN_ERROR';
    const message =
      typeof payload.error?.message === 'string' && payload.error.message !== ''
        ? payload.error.message
        : FALLBACK_ERROR_MESSAGE;

    return new ApiError(code, message);
  } catch {
    return new ApiError('UNKNOWN_ERROR', FALLBACK_ERROR_MESSAGE);
  }
};

const request = async (path: string, init?: RequestInit): Promise<Response> => {
  try {
    return await fetch(getApiUrl(path), { ...init, cache: 'no-store' });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Не удалось связаться с сервером');
  }
};

const expectOk = async (response: Response): Promise<Response> => {
  if (!response.ok) {
    throw await toApiError(response);
  }

  return response;
};

export const fetchMeetingTypes = async (): Promise<MeetingType[]> => {
  const response = await expectOk(await request('/api/meeting-types'));

  return (await response.json()) as MeetingType[];
};

export const createMeetingType = async (input: CreateMeetingTypeInput): Promise<MeetingType> => {
  const response = await expectOk(
    await request('/api/meeting-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  );

  return (await response.json()) as MeetingType;
};

export const deleteMeetingType = async (id: number): Promise<void> => {
  await expectOk(await request(`/api/meeting-types/${id}`, { method: 'DELETE' }));
};

export const createSlot = async (input: CreateSlotInput): Promise<CreatedSlot> => {
  const response = await expectOk(
    await request('/api/slots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  );

  return (await response.json()) as CreatedSlot;
};

export const deleteSlot = async (slotId: number): Promise<void> => {
  await expectOk(await request(`/api/slots/${slotId}`, { method: 'DELETE' }));
};

export const fetchAvailableMeetingTypes = async (): Promise<MeetingType[]> => {
  const response = await expectOk(await request('/api/meeting-types?available=true'));

  return (await response.json()) as MeetingType[];
};

export const fetchSlots = async (
  date: string,
  options: FetchSlotsOptions = {},
): Promise<SlotListItem[]> => {
  const params = new URLSearchParams({ date });

  if (options.meetingTypeId !== undefined) {
    params.set('meetingTypeId', String(options.meetingTypeId));
  }

  if (options.availableOnly) {
    params.set('available', 'true');
  }

  const response = await expectOk(await request(`/api/slots?${params.toString()}`));

  return (await response.json()) as SlotListItem[];
};

export const fetchBookings = async (): Promise<BookingOverview[]> => {
  const response = await expectOk(await request('/api/bookings'));

  return (await response.json()) as BookingOverview[];
};

export const createBooking = async (input: CreateBookingInput): Promise<Booking> => {
  const response = await expectOk(
    await request('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  );

  return (await response.json()) as Booking;
};
