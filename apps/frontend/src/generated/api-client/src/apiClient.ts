import {
  type ApiClientContext,
  type ApiClientOptions,
  createApiClientContext,
} from "./api/apiClientContext";
import {
  createBooking,
  CreateBookingOptions,
  createMeetingType,
  CreateMeetingTypeOptions,
  createSlot,
  CreateSlotOptions,
  deleteMeetingType,
  DeleteMeetingTypeOptions,
  deleteSlot,
  DeleteSlotOptions,
  getHealth,
  GetHealthOptions,
  listBookings,
  ListBookingsOptions,
  listMeetingTypes,
  ListMeetingTypesOptions,
  listSlots,
  ListSlotsOptions,
} from "./api/apiClientOperations";
import {
  CreateBookingInput,
  CreateMeetingTypeInput,
  CreateSlotInput,
} from "./models/models";

export class ApiClient {
  #context: ApiClientContext
  constructor(options?: ApiClientOptions) {
    this.#context = createApiClientContext(options);

  }
  /**
   * Check that the API and the database are reachable.
   *
   * @param {GetHealthOptions} [options]
   */
  async getHealth(options?: GetHealthOptions) {
    return getHealth(this.#context, options);
  };
  /**
   * List active meeting types, optionally only those with free future slots.
   *
   * @param {ListMeetingTypesOptions} [options]
   */
  async listMeetingTypes(options?: ListMeetingTypesOptions) {
    return listMeetingTypes(this.#context, options);
  };
  /**
   * Create a meeting type.
   *
   * @param {CreateMeetingTypeInput} input
   * @param {CreateMeetingTypeOptions} [options]
   */
  async createMeetingType(
    input: CreateMeetingTypeInput,
    options?: CreateMeetingTypeOptions,
  ) {
    return createMeetingType(this.#context, input, options);
  };
  /**
   * Archive a meeting type and drop its free slots.
   *
   * @param {number} id
   * @param {DeleteMeetingTypeOptions} [options]
   */
  async deleteMeetingType(id: number, options?: DeleteMeetingTypeOptions) {
    return deleteMeetingType(this.#context, id, options);
  };
  /**
   * List slots for an owner-local calendar day.
   *
   * @param {string} date
   * @param {ListSlotsOptions} [options]
   */
  async listSlots(date: string, options?: ListSlotsOptions) {
    return listSlots(this.#context, date, options);
  };
  /**
   * Create a slot inside the owner working hours and booking horizon.
   *
   * @param {CreateSlotInput} input
   * @param {CreateSlotOptions} [options]
   */
  async createSlot(input: CreateSlotInput, options?: CreateSlotOptions) {
    return createSlot(this.#context, input, options);
  };
  /**
   * Delete a free slot.
   *
   * @param {number} id
   * @param {DeleteSlotOptions} [options]
   */
  async deleteSlot(id: number, options?: DeleteSlotOptions) {
    return deleteSlot(this.#context, id, options);
  };
  /**
   * List every booking for the owner overview.
   *
   * @param {ListBookingsOptions} [options]
   */
  async listBookings(options?: ListBookingsOptions) {
    return listBookings(this.#context, options);
  };
  /**
   * Book a free future slot.
   *
   * @param {CreateBookingInput} input
   * @param {CreateBookingOptions} [options]
   */
  async createBooking(
    input: CreateBookingInput,
    options?: CreateBookingOptions,
  ) {
    return createBooking(this.#context, input, options);
  }
}
