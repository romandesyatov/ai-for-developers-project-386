'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createMeetingType,
  createSlot,
  deleteMeetingType,
  deleteSlot,
  fetchBookings,
  fetchMeetingTypes,
  fetchSlots,
  type BookingOverview,
  type MeetingType,
  type Slot,
} from '../../lib/api';

type SlotState = 'past' | 'current' | 'upcoming';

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

const formatTime = (iso: string): string => {
  const date = new Date(iso);

  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const getSlotState = (startUtc: string, durationMinutes: number, nowMs: number): SlotState => {
  const startMs = Date.parse(startUtc);
  const endMs = startMs + durationMinutes * 60_000;

  if (endMs <= nowMs) {
    return 'past';
  }

  if (startMs <= nowMs) {
    return 'current';
  }

  return 'upcoming';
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
  const [selectedDay, setSelectedDay] = useState('');
  const [daySlots, setDaySlots] = useState<Slot[]>([]);
  const [daySlotsLoading, setDaySlotsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dayRequestRef = useRef(0);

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

  const handleDelete = async (id: number) => {
    setError(null);
    setSlotConfirmation(null);

    try {
      await deleteMeetingType(id);
      setMeetingTypes((current) => current.filter((meetingType) => meetingType.id !== id));
      setSlotMeetingTypeId((current) => (current === String(id) ? '' : current));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить тип встречи');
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

  const handleDayChange = async (value: string) => {
    setSelectedDay(value);
    setDaySlots([]);
    setError(null);
    const requestId = dayRequestRef.current + 1;
    dayRequestRef.current = requestId;

    if (value === '') {
      setDaySlotsLoading(false);
      return;
    }

    setDaySlotsLoading(true);

    try {
      const loaded = await fetchSlots(value);

      if (dayRequestRef.current === requestId) {
        setDaySlots(loaded);
      }
    } catch (err) {
      if (dayRequestRef.current === requestId) {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить слоты');
      }
    } finally {
      if (dayRequestRef.current === requestId) {
        setDaySlotsLoading(false);
      }
    }
  };

  const handleDeleteSlot = async (slot: Slot) => {
    setError(null);

    try {
      await deleteSlot(slot.id);
      setDaySlots((current) => current.filter((item) => item.id !== slot.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить слот');
    }
  };

  const typeNames = new Map(meetingTypes.map((meetingType) => [meetingType.id, meetingType.name]));
  const typeDurations = new Map(
    meetingTypes.map((meetingType) => [meetingType.id, meetingType.durationMinutes]),
  );
  // Slot states are derived from the clock on each render without background polling.
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();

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
              {meetingType.name} — {meetingType.durationMinutes} мин{' '}
              <button type="button" onClick={() => void handleDelete(meetingType.id)}>
                Удалить
              </button>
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
      <section aria-labelledby="owner-day-heading">
        <h2 id="owner-day-heading">Расписание на день</h2>
        <div>
          <label htmlFor="schedule-day">День</label>
          <input
            id="schedule-day"
            name="scheduleDay"
            type="date"
            value={selectedDay}
            onChange={(event) => void handleDayChange(event.target.value)}
          />
        </div>
        {daySlotsLoading ? (
          <p>Загрузка слотов…</p>
        ) : selectedDay === '' ? (
          <p>Выберите день, чтобы посмотреть расписание.</p>
        ) : daySlots.length === 0 ? (
          <p>На этот день слотов нет.</p>
        ) : (
          <ul className="slots" aria-label="Слоты дня">
            {daySlots.map((slot) => {
              const durationMinutes =
                slot.durationMinutes ?? typeDurations.get(slot.meetingTypeId) ?? 0;
              const typeName =
                slot.meetingTypeName ??
                typeNames.get(slot.meetingTypeId) ??
                'Тип встречи недоступен';
              const slotState = getSlotState(slot.startUtc, durationMinutes, nowMs);
              const classNames = ['slot'];

              if (slotState === 'past') {
                classNames.push('slot--past');
              }

              if (slotState === 'current') {
                classNames.push('slot--current');
              }

              if (slot.booked) {
                classNames.push('slot--booked');
              }

              return (
                <li
                  key={slot.id}
                  className={classNames.join(' ')}
                  data-slot-state={slotState}
                  data-booked={slot.booked ? 'true' : 'false'}
                >
                  <time dateTime={slot.startUtc}>{formatTime(slot.startUtc)}</time>
                  <span>{typeName}</span>
                  {slotState === 'past' ? (
                    <span className="slot__state">Прошедший</span>
                  ) : slotState === 'current' ? (
                    <span className="slot__state">Текущий</span>
                  ) : !slot.booked ? (
                    <span className="slot__state">Свободный</span>
                  ) : null}
                  {slot.booked ? (
                    <span className="slot__booking">
                      Занят{slot.guestName ? `: ${slot.guestName}` : ''}
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Удалить слот в ${formatTime(slot.startUtc)}`}
                      onClick={() => void handleDeleteSlot(slot)}
                    >
                      Удалить
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section aria-labelledby="bookings-heading">
        <h2 id="bookings-heading">Записи гостей</h2>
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
    </section>
  );
}
