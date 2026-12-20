'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createMeetingType,
  createSlot,
  fetchBookings,
  fetchMeetingTypes,
  type BookingOverview,
  type MeetingType,
} from '../../lib/api';

const formatDateTime = (iso: string): string => {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${day}.${month}.${year}, ${hours}:${minutes}`;
};

export default function AdminPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [bookings, setBookings] = useState<BookingOverview[]>([]);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('');
  const [slotMeetingTypeId, setSlotMeetingTypeId] = useState('');
  const [slotDate, setSlotDate] = useState('');
  const [slotTime, setSlotTime] = useState('');
  const [slotConfirmation, setSlotConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [types, bookingList] = await Promise.all([fetchMeetingTypes(), fetchBookings()]);
        if (active) {
          setMeetingTypes(types);
          setBookings(bookingList);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить типы встреч');
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    try {
      const created = await createMeetingType({
        name,
        durationMinutes: Number(duration),
      });
      setMeetingTypes((current) => [...current, created]);
      setName('');
      setDuration('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать тип встречи');
    }
  };

  const handleSlotSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSlotConfirmation(null);

    try {
      await createSlot({
        meetingTypeId: Number(slotMeetingTypeId),
        start: `${slotDate}T${slotTime}`,
      });
      setSlotConfirmation('Слот создан.');
      setSlotDate('');
      setSlotTime('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать слот');
    }
  };

  return (
    <section>
      <h1>Управление расписанием</h1>
      <form onSubmit={handleSubmit} noValidate>
        <h2>Новый тип встречи</h2>
        <div>
          <label htmlFor="meeting-type-name">Название</label>
          <input
            id="meeting-type-name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="meeting-type-duration">Длительность, минут</label>
          <input
            id="meeting-type-duration"
            name="durationMinutes"
            type="number"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </div>
        <button type="submit">Создать тип встречи</button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
      <h2>Типы встреч</h2>
      {meetingTypes.length === 0 ? (
        <p>Типы встреч ещё не созданы.</p>
      ) : (
        <ul>
          {meetingTypes.map((meetingType) => (
            <li key={meetingType.id}>
              {meetingType.name} — {meetingType.durationMinutes} мин
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleSlotSubmit} noValidate>
        <h2>Новый слот</h2>
        <div>
          <label htmlFor="slot-meeting-type">Тип встречи</label>
          <select
            id="slot-meeting-type"
            name="meetingTypeId"
            value={slotMeetingTypeId}
            onChange={(event) => setSlotMeetingTypeId(event.target.value)}
          >
            <option value="">Выберите тип встречи</option>
            {meetingTypes.map((meetingType) => (
              <option key={meetingType.id} value={meetingType.id}>
                {meetingType.name} — {meetingType.durationMinutes} мин
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="slot-date">Дата</label>
          <input
            id="slot-date"
            name="date"
            type="date"
            value={slotDate}
            onChange={(event) => setSlotDate(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="slot-time">Время</label>
          <input
            id="slot-time"
            name="time"
            type="time"
            value={slotTime}
            onChange={(event) => setSlotTime(event.target.value)}
          />
        </div>
        <button type="submit">Создать слот</button>
      </form>
      {slotConfirmation ? <p>{slotConfirmation}</p> : null}
      <h2>Записи гостей</h2>
      {bookings.length === 0 ? (
        <p>Записей пока нет.</p>
      ) : (
        <ul aria-label="Все записи">
          {bookings.map((booking) => (
            <li key={booking.id}>
              {booking.guestName} — {booking.meetingTypeName} —{' '}
              <time dateTime={booking.startUtc}>{formatDateTime(booking.startUtc)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
