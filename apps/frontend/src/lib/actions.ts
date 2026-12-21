'use server';

import { revalidatePath } from 'next/cache';
import type {
  AdminActionState,
  BookingActionState,
  CreateSlotActionState,
} from '@/lib/action-state';
import {
  ApiError,
  createBooking,
  createMeetingType,
  createSlot,
  deleteMeetingType,
  deleteSlot,
} from '@/lib/api';

const revalidateSchedule = (): void => {
  revalidatePath('/book');
  revalidatePath('/admin');
};

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message !== '' ? error.message : fallback;

export const createMeetingTypeAction = async (
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> => {
  const name = String(formData.get('name') ?? '');
  const description = String(formData.get('description') ?? '');
  const durationMinutes = Number(formData.get('durationMinutes') ?? '');

  try {
    await createMeetingType({ name, description, durationMinutes });
    revalidateSchedule();
    return { status: 'success' };
  } catch (error) {
    return { status: 'error', message: errorMessage(error, 'Не удалось создать тип встречи') };
  }
};

export const deleteMeetingTypeAction = async (
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> => {
  const id = Number(formData.get('id') ?? '');

  try {
    await deleteMeetingType(id);
    revalidateSchedule();
    return { status: 'success' };
  } catch (error) {
    return { status: 'error', message: errorMessage(error, 'Не удалось удалить тип встречи') };
  }
};

export const createSlotAction = async (
  _previousState: CreateSlotActionState,
  formData: FormData,
): Promise<CreateSlotActionState> => {
  const meetingTypeId = Number(formData.get('meetingTypeId') ?? '');
  const date = String(formData.get('date') ?? '');
  const time = String(formData.get('time') ?? '');

  try {
    const slot = await createSlot({ meetingTypeId, start: `${date}T${time}` });
    revalidateSchedule();
    return { status: 'success', slot };
  } catch (error) {
    return { status: 'error', message: errorMessage(error, 'Не удалось создать слот') };
  }
};

export const deleteSlotAction = async (
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> => {
  const slotId = Number(formData.get('slotId') ?? '');

  try {
    await deleteSlot(slotId);
    revalidateSchedule();
    return { status: 'success' };
  } catch (error) {
    return { status: 'error', message: errorMessage(error, 'Не удалось удалить слот') };
  }
};

export const createBookingAction = async (
  _previousState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> => {
  const slotId = Number(formData.get('slotId') ?? '');
  const guestName = String(formData.get('guestName') ?? '');
  const slotStartUtc = String(formData.get('slotStartUtc') ?? '');
  const meetingTypeName = String(formData.get('meetingTypeName') ?? '');

  try {
    const booking = await createBooking({ slotId, guestName });
    revalidateSchedule();
    return { status: 'success', booking, slotStartUtc, meetingTypeName };
  } catch (error) {
    return {
      status: 'error',
      message: errorMessage(error, 'Не удалось записаться'),
      code: error instanceof ApiError ? error.code : null,
      slotId,
    };
  }
};
