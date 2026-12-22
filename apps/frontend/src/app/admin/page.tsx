import { AdminClient } from '@/components/admin-client';
import {
  fetchBookings,
  fetchMeetingTypes,
  fetchSlots,
  type BookingOverview,
  type MeetingType,
  type SlotListItem,
} from '@/lib/api';
import { isOwnerCalendarDay } from '@/lib/horizon';
import { getNowMs, getOwnerTimezone } from '@/lib/schedule';

interface AdminPageProps {
  searchParams: Promise<{ day?: string | string[] }>;
}

const singleValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const params = await searchParams;
  const rawDay = singleValue(params.day);
  const selectedDay = rawDay !== undefined && isOwnerCalendarDay(rawDay) ? rawDay : null;
  const ownerTimeZone = getOwnerTimezone();
  let meetingTypes: MeetingType[] = [];
  let bookings: BookingOverview[] = [];
  let daySlots: SlotListItem[] = [];
  let loadError: string | null = null;

  try {
    [meetingTypes, bookings] = await Promise.all([fetchMeetingTypes(), fetchBookings()]);

    if (selectedDay !== null) {
      daySlots = await fetchSlots(selectedDay);
    }
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Не удалось загрузить данные';
  }

  if (loadError !== null) {
    return (
      <section className="container page">
        <h1>Управление расписанием</h1>
        <p role="alert" className="callout callout--error">
          {loadError}
        </p>
      </section>
    );
  }

  return (
    <AdminClient
      meetingTypes={meetingTypes}
      bookings={bookings}
      ownerTimeZone={ownerTimeZone}
      selectedDay={selectedDay}
      daySlots={daySlots}
      nowMs={getNowMs()}
    />
  );
}
