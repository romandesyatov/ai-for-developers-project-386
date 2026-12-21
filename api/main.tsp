import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Call Calendar API" })
@info(#{ title: "Call Calendar API", version: "1.0.0" })
@server("http://localhost:3001", "Call Calendar API")
namespace CallCalendar;

/** Error details returned by the API. */
model ApiError {
  /** Stable machine-readable error code. */
  code: string;
  /** Human-readable error message (Russian). */
  message: string;
}

/** Standard error envelope shared by every failing response. */
model ErrorResponse {
  error: ApiError;
}

model BadRequest {
  @statusCode _: 400;
  @body body: ErrorResponse;
}

model NotFound {
  @statusCode _: 404;
  @body body: ErrorResponse;
}

model Conflict {
  @statusCode _: 409;
  @body body: ErrorResponse;
}

model Created<T> {
  @statusCode _: 201;
  @body body: T;
}

/** Result of the health check. */
model Health {
  status: "ok";
  db: "ok" | "error";
}

/** Meeting type configured by the owner. */
model MeetingType {
  id: int32;
  name: string;
  description: string;
  durationMinutes: int32;
}

model CreateMeetingTypeInput {
  name: string;
  description?: string;
  durationMinutes: int32;
}

/** Slot as displayed to the owner and guests. */
model SlotListItem {
  id: int32;
  meetingTypeId: int32;
  meetingTypeName: string;
  durationMinutes: int32;
  @format("date-time")
  startUtc: string;
  booked: boolean;
  guestName: string | null;
}

model CreatedSlot {
  id: int32;
  meetingTypeId: int32;
  @format("date-time")
  startUtc: string;
}

model CreateSlotInput {
  meetingTypeId: int32;
  /** Owner-local start in `YYYY-MM-DDTHH:mm` format. */
  @pattern("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$")
  start: string;
}

model Booking {
  id: int32;
  slotId: int32;
  guestName: string;
}

model CreateBookingInput {
  slotId: int32;
  guestName: string;
}

/** Booking with the data needed by the owner overview. */
model BookingOverview {
  id: int32;
  slotId: int32;
  guestName: string;
  meetingTypeId: int32;
  meetingTypeName: string;
  @format("date-time")
  startUtc: string;
}

@route("/api")
namespace Api {
  /** Check that the API and the database are reachable. */
  @get
  @route("/health")
  op getHealth(): Health;

  /** List active meeting types, optionally only those with free future slots. */
  @get
  @route("/meeting-types")
  op listMeetingTypes(@query available?: boolean): MeetingType[];

  /** Create a meeting type. */
  @post
  @route("/meeting-types")
  op createMeetingType(@body input: CreateMeetingTypeInput): Created<MeetingType> | BadRequest;

  /** Archive a meeting type and drop its free slots. */
  @delete
  @route("/meeting-types/{id}")
  op deleteMeetingType(@path id: int32): void | BadRequest | NotFound;

  /** List slots for an owner-local calendar day. */
  @get
  @route("/slots")
  op listSlots(
    @query @pattern("^\\d{4}-\\d{2}-\\d{2}$") date: string,
    @query meetingTypeId?: int32,
    @query available?: boolean,
  ): SlotListItem[] | BadRequest;

  /** Create a slot inside the owner working hours and booking horizon. */
  @post
  @route("/slots")
  op createSlot(@body input: CreateSlotInput): Created<CreatedSlot> | BadRequest | NotFound;

  /** Delete a free slot. */
  @delete
  @route("/slots/{id}")
  op deleteSlot(@path id: int32): void | BadRequest | NotFound | Conflict;

  /** List every booking for the owner overview. */
  @get
  @route("/bookings")
  op listBookings(): BookingOverview[];

  /** Book a free future slot. */
  @post
  @route("/bookings")
  op createBooking(
    @body input: CreateBookingInput,
  ): Created<Booking> | BadRequest | NotFound | Conflict;
}
