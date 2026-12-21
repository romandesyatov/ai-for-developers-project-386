import type {
  ApiError,
  Booking,
  BookingOverview,
  CreateBookingInput,
  CreatedSlot,
  CreateMeetingTypeInput,
  CreateSlotInput,
  ErrorResponse,
  Health,
  MeetingType,
  SlotListItem,
} from "../models";

export function decodeBase64(value: string): Uint8Array | undefined {
  if(!value) {
    return value as any;
  }
  // Normalize Base64URL to Base64
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    .padEnd(value.length + (4 - (value.length % 4)) % 4, '=');

  return new Uint8Array(Buffer.from(base64, 'base64'));
}export function encodeUint8Array(
  value: Uint8Array | undefined | null,
  encoding: BufferEncoding,
): string | undefined {
  if (!value) {
    return value as any;
  }
  return Buffer.from(value).toString(encoding);
}export function dateDeserializer(date?: string | null): Date {
  if (!date) {
    return date as any;
  }

  return new Date(date);
}export function dateRfc7231Deserializer(date?: string | null): Date {
  if (!date) {
    return date as any;
  }

  return new Date(date);
}export function dateRfc3339Serializer(date?: Date | null): string {
  if (!date) {
    return date as any
  }

  return date.toISOString();
}export function dateRfc7231Serializer(date?: Date | null): string {
  if (!date) {
    return date as any;
  }

  return date.toUTCString();
}export function dateUnixTimestampSerializer(date?: Date | null): number {
  if (!date) {
    return date as any;
  }

  return Math.floor(date.getTime() / 1000);
}export function dateUnixTimestampDeserializer(date?: number | null): Date {
  if (!date) {
    return date as any;
  }

  return new Date(date * 1000);
}export function createMeetingTypePayloadToTransport(
  payload: CreateMeetingTypeInput,
) {
  return jsonCreateMeetingTypeInputToTransportTransform(payload)!;
}export function createSlotPayloadToTransport(payload: CreateSlotInput) {
  return jsonCreateSlotInputToTransportTransform(payload)!;
}export function createBookingPayloadToTransport(payload: CreateBookingInput) {
  return jsonCreateBookingInputToTransportTransform(payload)!;
}export function jsonHealthToTransportTransform(input_?: Health | null): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    status: input_.status,db: input_.db
  }!;
}export function jsonHealthToApplicationTransform(input_?: any): Health {
  if(!input_) {
    return input_ as any;
  }
    return {
    status: input_.status,db: input_.db
  }!;
}export function jsonArrayMeetingTypeToTransportTransform(
  items_?: Array<MeetingType> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonMeetingTypeToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArrayMeetingTypeToApplicationTransform(
  items_?: any,
): Array<MeetingType> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonMeetingTypeToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonMeetingTypeToTransportTransform(
  input_?: MeetingType | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonMeetingTypeToApplicationTransform(
  input_?: any,
): MeetingType {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonCreateMeetingTypeInputToTransportTransform(
  input_?: CreateMeetingTypeInput | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonCreateMeetingTypeInputToApplicationTransform(
  input_?: any,
): CreateMeetingTypeInput {
  if(!input_) {
    return input_ as any;
  }
    return {
    name: input_.name,description: input_.description,durationMinutes: input_.durationMinutes
  }!;
}export function jsonErrorResponseToTransportTransform(
  input_?: ErrorResponse | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    error: jsonApiErrorToTransportTransform(input_.error)
  }!;
}export function jsonErrorResponseToApplicationTransform(
  input_?: any,
): ErrorResponse {
  if(!input_) {
    return input_ as any;
  }
    return {
    error: jsonApiErrorToApplicationTransform(input_.error)
  }!;
}export function jsonApiErrorToTransportTransform(
  input_?: ApiError | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    code: input_.code,message: input_.message
  }!;
}export function jsonApiErrorToApplicationTransform(input_?: any): ApiError {
  if(!input_) {
    return input_ as any;
  }
    return {
    code: input_.code,message: input_.message
  }!;
}export function jsonArraySlotListItemToTransportTransform(
  items_?: Array<SlotListItem> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonSlotListItemToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArraySlotListItemToApplicationTransform(
  items_?: any,
): Array<SlotListItem> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonSlotListItemToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonSlotListItemToTransportTransform(
  input_?: SlotListItem | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,meetingTypeName: input_.meetingTypeName,durationMinutes: input_.durationMinutes,startUtc: input_.startUtc,booked: input_.booked,guestName: input_.guestName
  }!;
}export function jsonSlotListItemToApplicationTransform(
  input_?: any,
): SlotListItem {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,meetingTypeName: input_.meetingTypeName,durationMinutes: input_.durationMinutes,startUtc: input_.startUtc,booked: input_.booked,guestName: input_.guestName
  }!;
}export function jsonCreateSlotInputToTransportTransform(
  input_?: CreateSlotInput | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    meetingTypeId: input_.meetingTypeId,start: input_.start
  }!;
}export function jsonCreateSlotInputToApplicationTransform(
  input_?: any,
): CreateSlotInput {
  if(!input_) {
    return input_ as any;
  }
    return {
    meetingTypeId: input_.meetingTypeId,start: input_.start
  }!;
}export function jsonCreatedSlotToTransportTransform(
  input_?: CreatedSlot | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,startUtc: input_.startUtc
  }!;
}export function jsonCreatedSlotToApplicationTransform(
  input_?: any,
): CreatedSlot {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,meetingTypeId: input_.meetingTypeId,startUtc: input_.startUtc
  }!;
}export function jsonArrayBookingOverviewToTransportTransform(
  items_?: Array<BookingOverview> | null,
): any {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonBookingOverviewToTransportTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonArrayBookingOverviewToApplicationTransform(
  items_?: any,
): Array<BookingOverview> {
  if(!items_) {
    return items_ as any;
  }
  const _transformedArray = [];

  for (const item of items_ ?? []) {
    const transformedItem = jsonBookingOverviewToApplicationTransform(item as any);
    _transformedArray.push(transformedItem);
  }

  return _transformedArray as any;
}export function jsonBookingOverviewToTransportTransform(
  input_?: BookingOverview | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,slotId: input_.slotId,guestName: input_.guestName,meetingTypeId: input_.meetingTypeId,meetingTypeName: input_.meetingTypeName,startUtc: input_.startUtc
  }!;
}export function jsonBookingOverviewToApplicationTransform(
  input_?: any,
): BookingOverview {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,slotId: input_.slotId,guestName: input_.guestName,meetingTypeId: input_.meetingTypeId,meetingTypeName: input_.meetingTypeName,startUtc: input_.startUtc
  }!;
}export function jsonCreateBookingInputToTransportTransform(
  input_?: CreateBookingInput | null,
): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    slotId: input_.slotId,guestName: input_.guestName
  }!;
}export function jsonCreateBookingInputToApplicationTransform(
  input_?: any,
): CreateBookingInput {
  if(!input_) {
    return input_ as any;
  }
    return {
    slotId: input_.slotId,guestName: input_.guestName
  }!;
}export function jsonBookingToTransportTransform(input_?: Booking | null): any {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,slotId: input_.slotId,guestName: input_.guestName
  }!;
}export function jsonBookingToApplicationTransform(input_?: any): Booking {
  if(!input_) {
    return input_ as any;
  }
    return {
    id: input_.id,slotId: input_.slotId,guestName: input_.guestName
  }!;
}
