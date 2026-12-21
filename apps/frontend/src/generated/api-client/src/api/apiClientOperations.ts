import { parse } from "uri-template";
import { ApiClientContext } from "./apiClientContext";
import { createRestError } from "../helpers/error";
import type { OperationOptions } from "../helpers/interfaces";
import {
  jsonArrayBookingOverviewToApplicationTransform,
  jsonArrayMeetingTypeToApplicationTransform,
  jsonArraySlotListItemToApplicationTransform,
  jsonBookingToApplicationTransform,
  jsonCreateBookingInputToTransportTransform,
  jsonCreatedSlotToApplicationTransform,
  jsonCreateMeetingTypeInputToTransportTransform,
  jsonCreateSlotInputToTransportTransform,
  jsonErrorResponseToApplicationTransform,
  jsonHealthToApplicationTransform,
  jsonMeetingTypeToApplicationTransform,
} from "../models/internal/serializers";
import {
  type Booking,
  type BookingOverview,
  CreateBookingInput,
  type CreatedSlot,
  CreateMeetingTypeInput,
  CreateSlotInput,
  type ErrorResponse,
  type Health,
  type MeetingType,
  type SlotListItem,
} from "../models/models";

export interface GetHealthOptions extends OperationOptions {}
/**
 * Check that the API and the database are reachable.
 *
 * @param {ApiClientContext} client
 * @param {GetHealthOptions} [options]
 */
export async function getHealth(
  client: ApiClientContext,
  options?: GetHealthOptions,
): Promise<Health> {
  const path = parse("/api/health").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonHealthToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface ListMeetingTypesOptions extends OperationOptions {
  available?: boolean
}
/**
 * List active meeting types, optionally only those with free future slots.
 *
 * @param {ApiClientContext} client
 * @param {ListMeetingTypesOptions} [options]
 */
export async function listMeetingTypes(
  client: ApiClientContext,
  options?: ListMeetingTypesOptions,
): Promise<Array<MeetingType>> {
  const path = parse("/api/meeting-types{?available}").expand({
    ...(options?.available && {available: options.available})
  });
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonArrayMeetingTypeToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface CreateMeetingTypeOptions extends OperationOptions {}
/**
 * Create a meeting type.
 *
 * @param {ApiClientContext} client
 * @param {CreateMeetingTypeInput} input
 * @param {CreateMeetingTypeOptions} [options]
 */
export async function createMeetingType(
  client: ApiClientContext,
  input: CreateMeetingTypeInput,
  options?: CreateMeetingTypeOptions,
): Promise<MeetingType | ErrorResponse> {
  const path = parse("/api/meeting-types").expand({});
  const httpRequestOptions = {
    headers: {},body: jsonCreateMeetingTypeInputToTransportTransform(input),
  };
  const response = await client.pathUnchecked(path).post(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 201 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonMeetingTypeToApplicationTransform(response.body)!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface DeleteMeetingTypeOptions extends OperationOptions {}
/**
 * Archive a meeting type and drop its free slots.
 *
 * @param {ApiClientContext} client
 * @param {number} id
 * @param {DeleteMeetingTypeOptions} [options]
 */
export async function deleteMeetingType(
  client: ApiClientContext,
  id: number,
  options?: DeleteMeetingTypeOptions,
): Promise<void | ErrorResponse> {
  const path = parse("/api/meeting-types/{id}").expand({
    id: id
  });
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).delete(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 204 && !response.body) {
    return;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 404 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface ListSlotsOptions extends OperationOptions {
  meetingTypeId?: number
  available?: boolean
}
/**
 * List slots for an owner-local calendar day.
 *
 * @param {ApiClientContext} client
 * @param {string} date
 * @param {ListSlotsOptions} [options]
 */
export async function listSlots(
  client: ApiClientContext,
  date: string,
  options?: ListSlotsOptions,
): Promise<Array<SlotListItem> | ErrorResponse> {
  const path = parse("/api/slots{?date,meetingTypeId,available}").expand({
    date: date,
    ...(options?.meetingTypeId && {meetingTypeId: options.meetingTypeId}),
    ...(options?.available && {available: options.available})
  });
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonArraySlotListItemToApplicationTransform(response.body)!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface CreateSlotOptions extends OperationOptions {}
/**
 * Create a slot inside the owner working hours and booking horizon.
 *
 * @param {ApiClientContext} client
 * @param {CreateSlotInput} input
 * @param {CreateSlotOptions} [options]
 */
export async function createSlot(
  client: ApiClientContext,
  input: CreateSlotInput,
  options?: CreateSlotOptions,
): Promise<CreatedSlot | ErrorResponse> {
  const path = parse("/api/slots").expand({});
  const httpRequestOptions = {
    headers: {},body: jsonCreateSlotInputToTransportTransform(input),
  };
  const response = await client.pathUnchecked(path).post(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 201 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonCreatedSlotToApplicationTransform(response.body)!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 404 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface DeleteSlotOptions extends OperationOptions {}
/**
 * Delete a free slot.
 *
 * @param {ApiClientContext} client
 * @param {number} id
 * @param {DeleteSlotOptions} [options]
 */
export async function deleteSlot(
  client: ApiClientContext,
  id: number,
  options?: DeleteSlotOptions,
): Promise<void | ErrorResponse> {
  const path = parse("/api/slots/{id}").expand({
    id: id
  });
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).delete(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 204 && !response.body) {
    return;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 404 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 409 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface ListBookingsOptions extends OperationOptions {}
/**
 * List every booking for the owner overview.
 *
 * @param {ApiClientContext} client
 * @param {ListBookingsOptions} [options]
 */
export async function listBookings(
  client: ApiClientContext,
  options?: ListBookingsOptions,
): Promise<Array<BookingOverview>> {
  const path = parse("/api/bookings").expand({});
  const httpRequestOptions = {
    headers: {},
  };
  const response = await client.pathUnchecked(path).get(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 200 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonArrayBookingOverviewToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
export interface CreateBookingOptions extends OperationOptions {}
/**
 * Book a free future slot.
 *
 * @param {ApiClientContext} client
 * @param {CreateBookingInput} input
 * @param {CreateBookingOptions} [options]
 */
export async function createBooking(
  client: ApiClientContext,
  input: CreateBookingInput,
  options?: CreateBookingOptions,
): Promise<Booking | ErrorResponse> {
  const path = parse("/api/bookings").expand({});
  const httpRequestOptions = {
    headers: {},body: jsonCreateBookingInputToTransportTransform(input),
  };
  const response = await client.pathUnchecked(path).post(httpRequestOptions);


  if (typeof options?.operationOptions?.onResponse === "function") {
    options?.operationOptions?.onResponse(response);
  }
  if (+response.status === 201 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonBookingToApplicationTransform(response.body)!;
  }
  if (+response.status === 400 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 404 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  if (+response.status === 409 && response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() === "application/json") {
    return jsonErrorResponseToApplicationTransform(response.body)!;
  }
  throw createRestError(response);
}
;
