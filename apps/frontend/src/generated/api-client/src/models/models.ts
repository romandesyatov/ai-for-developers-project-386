/**
 * A sequence of textual characters.
 */
export type String = string;
/**
 * Result of the health check.
 */
export interface Health {
  status: "ok";
  db: "ok" | "error";
}
/**
 * Boolean with `true` and `false` values.
 */
export type Boolean = boolean;
/**
 * Meeting type configured by the owner.
 */
export interface MeetingType {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
}
/**
 * A 32-bit integer. (`-2,147,483,648` to `2,147,483,647`)
 */
export type Int32 = number;
/**
 * A 64-bit integer. (`-9,223,372,036,854,775,808` to `9,223,372,036,854,775,807`)
 */
export type Int64 = bigint;
/**
 * A whole number. This represent any `integer` value possible.
 * It is commonly represented as `BigInteger` in some languages.
 */
export type Integer = number;
/**
 * A numeric type
 */
export type Numeric = number;
export interface CreateMeetingTypeInput {
  name: string;
  description?: string;
  durationMinutes: number;
}
/**
 * Standard error envelope shared by every failing response.
 */
export interface ErrorResponse {
  error: ApiError;
}
/**
 * Error details returned by the API.
 */
export interface ApiError {
  /**
   * Stable machine-readable error code.
   */
  code: string;
  /**
   * Human-readable error message (Russian).
   */
  message: string;
}
/**
 * Slot as displayed to the owner and guests.
 */
export interface SlotListItem {
  id: number;
  meetingTypeId: number;
  meetingTypeName: string;
  durationMinutes: number;
  startUtc: string;
  booked: boolean;
  guestName: string | null;
}
export interface CreateSlotInput {
  meetingTypeId: number;
  /**
   * Owner-local start in `YYYY-MM-DDTHH:mm` format.
   */
  start: string;
}
export interface CreatedSlot {
  id: number;
  meetingTypeId: number;
  startUtc: string;
}
/**
 * Booking with the data needed by the owner overview.
 */
export interface BookingOverview {
  id: number;
  slotId: number;
  guestName: string;
  meetingTypeId: number;
  meetingTypeName: string;
  startUtc: string;
}
export interface CreateBookingInput {
  slotId: number;
  guestName: string;
}
export interface Booking {
  id: number;
  slotId: number;
  guestName: string;
}
