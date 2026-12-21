import 'server-only';
import {
  ApiClient,
  type Booking,
  type BookingOverview,
  type CreateBookingInput,
  type CreateMeetingTypeInput,
  type CreateSlotInput,
  type CreatedSlot,
  type ErrorResponse,
  type MeetingType,
  type SlotListItem,
} from '@/generated/api-client/src/index';
import { getApiUrl } from './api-url';

export type {
  Booking,
  BookingOverview,
  CreateBookingInput,
  CreateMeetingTypeInput,
  CreateSlotInput,
  CreatedSlot,
  MeetingType,
  SlotListItem,
};

export interface FetchSlotsOptions {
  meetingTypeId?: number;
  availableOnly?: boolean;
}

const FALLBACK_ERROR_MESSAGE = 'Не удалось выполнить запрос';

export class ApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

const isErrorResponse = (value: unknown): value is ErrorResponse =>
  typeof value === 'object' && value !== null && 'error' in value;

const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }

  const candidate = error as { response?: unknown; body?: unknown };
  if (candidate !== null && typeof candidate === 'object' && candidate.response !== undefined) {
    const payload = candidate.body as { error?: { code?: unknown; message?: unknown } } | undefined;
    const code = typeof payload?.error?.code === 'string' ? payload.error.code : 'UNKNOWN_ERROR';
    const message =
      typeof payload?.error?.message === 'string' && payload.error.message !== ''
        ? payload.error.message
        : FALLBACK_ERROR_MESSAGE;

    return new ApiError(code, message);
  }

  return new ApiError('NETWORK_ERROR', 'Не удалось связаться с сервером');
};

const unwrap = <T>(result: T | ErrorResponse): T => {
  if (isErrorResponse(result)) {
    throw new ApiError(result.error.code, result.error.message);
  }

  return result;
};

const withClient = async <T>(operation: (client: ApiClient) => Promise<T>): Promise<T> => {
  const client = new ApiClient({
    endpoint: getApiUrl(),
    allowInsecureConnection: true,
  });

  try {
    return await operation(client);
  } catch (error) {
    throw toApiError(error);
  }
};

export const fetchMeetingTypes = (): Promise<MeetingType[]> =>
  withClient(async (client) => unwrap(await client.listMeetingTypes()));

export const createMeetingType = (input: CreateMeetingTypeInput): Promise<MeetingType> =>
  withClient(async (client) => unwrap(await client.createMeetingType(input)));

export const deleteMeetingType = (id: number): Promise<void> =>
  withClient(async (client) => unwrap(await client.deleteMeetingType(id)));

export const createSlot = (input: CreateSlotInput): Promise<CreatedSlot> =>
  withClient(async (client) => unwrap(await client.createSlot(input)));

export const deleteSlot = (slotId: number): Promise<void> =>
  withClient(async (client) => unwrap(await client.deleteSlot(slotId)));

export const fetchAvailableMeetingTypes = (): Promise<MeetingType[]> =>
  withClient(async (client) => unwrap(await client.listMeetingTypes({ available: true })));

export const fetchSlots = (
  date: string,
  options: FetchSlotsOptions = {},
): Promise<SlotListItem[]> =>
  withClient(async (client) =>
    unwrap(
      await client.listSlots(date, {
        meetingTypeId: options.meetingTypeId,
        available: options.availableOnly === true ? true : undefined,
      }),
    ),
  );

export const fetchBookings = (): Promise<BookingOverview[]> =>
  withClient(async (client) => unwrap(await client.listBookings()));

export const createBooking = (input: CreateBookingInput): Promise<Booking> =>
  withClient(async (client) => unwrap(await client.createBooking(input)));
