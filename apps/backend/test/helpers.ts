import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { expect, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import type { ScheduleConfig } from '../src/config.js';
import { createDatabase } from '../src/db.js';

export interface MeetingType {
  id: number;
  name: string;
  description: string;
  durationMinutes: number;
}

export interface CreatedSlot {
  id: number;
  meetingTypeId: number;
  startUtc: string;
}

export interface Booking {
  id: number;
  slotId: number;
  guestName: string;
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

export interface TestContext {
  app: FastifyInstance;
  db: DatabaseSync;
  close: () => Promise<void>;
}

export const createTestApp = async (schedule?: ScheduleConfig): Promise<TestContext> => {
  const db = createDatabase(':memory:');
  const app = await buildApp(db, schedule);
  await app.ready();

  return {
    app,
    db,
    close: async () => {
      await app.close();
      db.close();
    },
  };
};

export const useFixedTime = (iso: string): void => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
};

export const createMeetingType = async (
  app: FastifyInstance,
  name: string,
  durationMinutes: number,
  description = '',
): Promise<MeetingType> => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/meeting-types',
    payload: { name, description, durationMinutes },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as MeetingType;
};

export const createSlot = async (
  app: FastifyInstance,
  meetingTypeId: number,
  start: string,
): Promise<CreatedSlot> => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/slots',
    payload: { meetingTypeId, start },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as CreatedSlot;
};

export const bookSlot = async (app: FastifyInstance, slotId: number, guestName: string) =>
  app.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: { slotId, guestName },
  });

export const createBooking = async (
  app: FastifyInstance,
  slotId: number,
  guestName: string,
): Promise<Booking> => {
  const response = await bookSlot(app, slotId, guestName);
  expect(response.statusCode).toBe(201);
  return response.json() as Booking;
};

export const archiveMeetingType = async (app: FastifyInstance, id: number): Promise<void> => {
  const response = await app.inject({
    method: 'DELETE',
    url: `/api/meeting-types/${id}`,
  });
  expect(response.statusCode).toBe(204);
};

export const listDay = async (app: FastifyInstance, date: string): Promise<SlotListItem[]> => {
  const response = await app.inject({ method: 'GET', url: `/api/slots?date=${date}` });
  expect(response.statusCode).toBe(200);
  return response.json() as SlotListItem[];
};
