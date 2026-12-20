import type { Booking } from './api';

export type AdminActionState =
  { status: 'idle' } | { status: 'success' } | { status: 'error'; message: string };

export const initialAdminActionState: AdminActionState = { status: 'idle' };

export type BookingActionState =
  | { status: 'idle' }
  | {
      status: 'success';
      booking: Booking;
      slotStartUtc: string;
      meetingTypeName: string;
    }
  | { status: 'error'; message: string; code: string | null; slotId: number | null };

export const initialBookingActionState: BookingActionState = { status: 'idle' };
